/**
 * License Manager
 * Manages license keys for subscription-based access control
 * Uses MongoDB for persistent storage
 */

const crypto = require('crypto');
const logger = require('./logger');
const License = require('../models/License');

class LicenseManager {
  /**
   * Generate a license key
   * Format: LIC-XXXX-XXXX-XXXX-XXXX (where X is alphanumeric)
   * @param {Object} options - License options
   * @param {String} options.userId - User ID (optional)
   * @param {String} options.plan - Subscription plan (free, basic, pro, enterprise)
   * @param {Date} options.expiresAt - Expiration date (optional)
   * @param {Number} options.maxUsage - Maximum usage count (optional)
   * @param {Object} options.metadata - Additional metadata
   * @returns {String} License key
   */
  async generateLicenseKey(options = {}) {
    // Generate random license key
    const segments = [];
    for (let i = 0; i < 4; i++) {
      const segment = crypto.randomBytes(4).toString('hex').toUpperCase();
      segments.push(segment);
    }
    const licenseKey = `LIC-${segments.join('-')}`;

    // Hash license key for secure storage
    const licenseHash = this.hashLicenseKey(licenseKey);

    // Create license data
    const licenseData = {
      licenseKey,
      licenseHash,
      userId: options.userId || null,
      plan: options.plan || 'free',
      status: 'inactive', // inactive, active, expired, revoked
      createdAt: new Date(),
      activatedAt: null,
      expiresAt: options.expiresAt || null,
      maxUsage: options.maxUsage || null,
      usageCount: 0,
      lastUsed: null,
      metadata: options.metadata || {},
      isActive: false
    };

    // Save license to database
    const license = new License(licenseData);
    await license.save();

    logger.info('License key generated', {
      licenseKey: licenseKey.substring(0, 12) + '...',
      plan: options.plan,
      userId: options.userId
    });

    return licenseKey;
  }

  /**
   * Hash license key for secure storage
   * @param {String} licenseKey - License key
   * @returns {String} Hashed key
   */
  hashLicenseKey(licenseKey) {
    return crypto.createHash('sha256').update(licenseKey).digest('hex');
  }

  /**
   * Validate a license key
   * @param {String} licenseKey - License key to validate
   * @returns {Object|null} License data or null if invalid
   */
  async validateLicense(licenseKey) {
    if (!licenseKey) return null;

    const license = await License.findOne({ licenseKey });
    if (!license) {
      logger.warn('License key not found', { 
        licenseKey: licenseKey.substring(0, 12) + '...' 
      });
      return null;
    }

    // Check if license is active
    if (license.status !== 'active') {
      logger.warn('Inactive license used', { 
        licenseKey: licenseKey.substring(0, 12) + '...',
        status: license.status
      });
      return null;
    }

    // Check expiration
    if (license.expiresAt && new Date() > new Date(license.expiresAt)) {
      logger.warn('Expired license used', { 
        licenseKey: licenseKey.substring(0, 12) + '...',
        expiresAt: license.expiresAt
      });
      license.status = 'expired';
      license.isActive = false;
      await license.save();
      return null;
    }

    // Check usage limit
    if (license.maxUsage && license.usageCount >= license.maxUsage) {
      logger.warn('License usage limit exceeded', { 
        licenseKey: licenseKey.substring(0, 12) + '...',
        maxUsage: license.maxUsage
      });
      license.status = 'revoked';
      license.isActive = false;
      await license.save();
      return null;
    }

    // Update usage stats
    license.lastUsed = new Date();
    license.usageCount = (license.usageCount || 0) + 1;
    await license.save();

    return license.toObject();
  }

  /**
   * Activate a license key
   * @param {String} licenseKey - License key to activate
   * @param {String} userId - User ID (optional)
   * @returns {Object|null} License data or null if not found
   */
  async activateLicense(licenseKey, userId = null) {
    const license = await License.findOne({ licenseKey });
    if (!license) {
      logger.warn('License key not found for activation', { 
        licenseKey: licenseKey.substring(0, 12) + '...' 
      });
      return null;
    }

    // Check if already active
    if (license.status === 'active') {
      logger.warn('License already active', { 
        licenseKey: licenseKey.substring(0, 12) + '...' 
      });
      return license.toObject();
    }

    // Check if expired
    if (license.expiresAt && new Date() > new Date(license.expiresAt)) {
      logger.warn('Cannot activate expired license', { 
        licenseKey: licenseKey.substring(0, 12) + '...',
        expiresAt: license.expiresAt
      });
      return null;
    }

    // Activate license
    license.status = 'active';
    license.isActive = true;
    license.activatedAt = new Date();
    
    if (userId) {
      license.userId = userId;
    }

    await license.save();

    logger.info('License activated', {
      licenseKey: licenseKey.substring(0, 12) + '...',
      userId: userId
    });

    return license.toObject();
  }

  /**
   * Deactivate a license key
   * @param {String} licenseKey - License key to deactivate
   * @returns {Boolean} Success or not
   */
  async deactivateLicense(licenseKey) {
    const license = await License.findOne({ licenseKey });
    if (!license) {
      logger.warn('License key not found for deactivation', { 
        licenseKey: licenseKey.substring(0, 12) + '...' 
      });
      return false;
    }

    license.status = 'revoked';
    license.isActive = false;
    await license.save();

    logger.info('License deactivated', {
      licenseKey: licenseKey.substring(0, 12) + '...'
    });

    return true;
  }

  /**
   * Revoke a license key (permanent deactivation)
   * @param {String} licenseKey - License key to revoke
   * @returns {Boolean} Success or not
   */
  async revokeLicense(licenseKey) {
    const license = await License.findOne({ licenseKey });
    if (!license) {
      logger.warn('License key not found for revocation', { 
        licenseKey: licenseKey.substring(0, 12) + '...' 
      });
      return false;
    }

    license.status = 'revoked';
    license.isActive = false;
    await license.save();

    logger.info('License revoked', {
      licenseKey: licenseKey.substring(0, 12) + '...'
    });

    return true;
  }

  /**
   * Extend license expiration
   * @param {String} licenseKey - License key
   * @param {Date} newExpiresAt - New expiration date
   * @returns {Object|null} License data or null if not found
   */
  async extendLicense(licenseKey, newExpiresAt) {
    const license = await License.findOne({ licenseKey });
    if (!license) {
      logger.warn('License key not found for extension', { 
        licenseKey: licenseKey.substring(0, 12) + '...' 
      });
      return null;
    }

    license.expiresAt = newExpiresAt;
    
    // Reactivate if expired
    if (license.status === 'expired' && new Date() < newExpiresAt) {
      license.status = 'active';
      license.isActive = true;
    }

    await license.save();

    logger.info('License extended', {
      licenseKey: licenseKey.substring(0, 12) + '...',
      newExpiresAt: newExpiresAt
    });

    return license.toObject();
  }

  /**
   * Get license by key
   * @param {String} licenseKey - License key
   * @returns {Object|null} License data or null if not found
   */
  async getLicense(licenseKey) {
    const license = await License.findOne({ licenseKey });
    if (!license) {
      return null;
    }

    return license.toObject();
  }

  /**
   * Get all licenses for a user
   * @param {String} userId - User ID
   * @returns {Array} Array of license data
   */
  async getUserLicenses(userId) {
    const licenses = await License.find({ userId }).sort({ createdAt: -1 });
    return licenses.map(license => license.toObject());
  }

  /**
   * List all licenses (without exposing full keys)
   * @returns {Array} Array of license summaries
   */
  async listLicenses() {
    const licenses = await License.find({}).sort({ createdAt: -1 });
    return licenses.map(license => {
      const licenseObj = license.toObject();
      return {
        licenseKey: licenseObj.licenseKey.substring(0, 12) + '...',
        plan: licenseObj.plan,
        status: licenseObj.status,
        userId: licenseObj.userId,
        createdAt: licenseObj.createdAt,
        activatedAt: licenseObj.activatedAt,
        expiresAt: licenseObj.expiresAt,
        usageCount: licenseObj.usageCount,
        maxUsage: licenseObj.maxUsage
      };
    });
  }

  /**
   * Get license statistics
   * @returns {Object} Statistics
   */
  async getStats() {
    const total = await License.countDocuments();
    
    const byStatus = await License.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const byPlan = await License.aggregate([
      {
        $group: {
          _id: '$plan',
          count: { $sum: 1 }
        }
      }
    ]);

    const statusStats = {
      active: 0,
      inactive: 0,
      expired: 0,
      revoked: 0
    };

    const planStats = {
      free: 0,
      basic: 0,
      pro: 0,
      enterprise: 0
    };

    byStatus.forEach(item => {
      statusStats[item._id] = item.count;
    });

    byPlan.forEach(item => {
      planStats[item._id] = item.count;
    });

    return {
      total,
      byStatus: statusStats,
      byPlan: planStats
    };
  }

  /**
   * Cleanup expired licenses
   * @returns {Number} Number of licenses cleaned up
   */
  async cleanupExpiredLicenses() {
    const now = new Date();
    const result = await License.updateMany(
      { 
        expiresAt: { $lt: now },
        status: 'active'
      },
      {
        $set: {
          status: 'expired',
          isActive: false
        }
      }
    );
    
    const cleaned = result.modifiedCount || 0;

    if (cleaned > 0) {
      logger.info('Expired licenses cleaned up', { cleaned });
    }

    return cleaned;
  }
}

// Singleton instance
const licenseManager = new LicenseManager();

// Cleanup expired licenses every hour
setInterval(async () => {
  try {
    await licenseManager.cleanupExpiredLicenses();
  } catch (error) {
    logger.error('Error cleaning up expired licenses', error);
  }
}, 60 * 60 * 1000); // 1 hour

module.exports = licenseManager;
