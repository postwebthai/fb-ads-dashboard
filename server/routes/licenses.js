/**
 * License Management API Routes
 * Handles license generation, validation, activation, and management
 */

const express = require('express');
const router = express.Router();
const licenseManager = require('../utils/licenseManager');
const { requireAPIKey } = require('../middleware/apiKeyAuth');
const logger = require('../utils/logger');

// All routes require API key authentication
router.use(requireAPIKey);

/**
 * GET /api/licenses
 * List all licenses (without exposing full keys)
 */
router.get('/', (req, res) => {
  try {
    const licenses = licenseManager.listLicenses();
    
    logger.info('Licenses listed via API');
    
    res.json({
      status: 'success',
      message: 'Licenses retrieved',
      count: licenses.length,
      licenses
    });
  } catch (error) {
    logger.error('Error listing licenses', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/licenses/generate
 * Generate a new license key
 * Body: { userId, plan, expiresAt, maxUsage, metadata }
 */
router.post('/generate', (req, res) => {
  try {
    const { userId, plan, expiresAt, maxUsage, metadata } = req.body;
    
    // Validate plan
    const validPlans = ['free', 'basic', 'pro', 'enterprise'];
    if (plan && !validPlans.includes(plan)) {
      return res.status(400).json({
        error: {
          message: 'Invalid plan. Must be one of: ' + validPlans.join(', '),
          status: 400
        }
      });
    }

    // Validate expiration date
    let expiresAtDate = null;
    if (expiresAt) {
      expiresAtDate = new Date(expiresAt);
      if (isNaN(expiresAtDate.getTime())) {
        return res.status(400).json({
          error: {
            message: 'Invalid expiration date format',
            status: 400
          }
        });
      }
    }

    const licenseKey = licenseManager.generateLicenseKey({
      userId: userId || null,
      plan: plan || 'free',
      expiresAt: expiresAtDate,
      maxUsage: maxUsage || null,
      metadata: metadata || {}
    });
    
    const licenseData = licenseManager.getLicense(licenseKey);
    
    logger.info('License generated via API', {
      licenseKey: licenseKey.substring(0, 12) + '...',
      plan: plan || 'free',
      userId: userId
    });
    
    res.json({
      status: 'success',
      message: 'License key generated',
      licenseKey,
      licenseKeyPrefix: licenseKey.substring(0, 12) + '...',
      license: licenseData
    });
  } catch (error) {
    logger.error('Error generating license', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/licenses/validate
 * Validate a license key
 * Body: { licenseKey }
 */
router.post('/validate', (req, res) => {
  try {
    const { licenseKey } = req.body;
    
    if (!licenseKey) {
      return res.status(400).json({
        error: {
          message: 'License key is required',
          status: 400
        }
      });
    }

    const licenseData = licenseManager.validateLicense(licenseKey);
    
    if (!licenseData) {
      return res.status(403).json({
        status: 'error',
        message: 'Invalid or expired license key',
        valid: false
      });
    }
    
    logger.info('License validated via API', {
      licenseKey: licenseKey.substring(0, 12) + '...'
    });
    
    res.json({
      status: 'success',
      message: 'License key is valid',
      valid: true,
      license: {
        plan: licenseData.plan,
        status: licenseData.status,
        userId: licenseData.userId,
        expiresAt: licenseData.expiresAt,
        usageCount: licenseData.usageCount,
        maxUsage: licenseData.maxUsage
      }
    });
  } catch (error) {
    logger.error('Error validating license', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/licenses/activate
 * Activate a license key
 * Body: { licenseKey, userId }
 */
router.post('/activate', (req, res) => {
  try {
    const { licenseKey, userId } = req.body;
    
    if (!licenseKey) {
      return res.status(400).json({
        error: {
          message: 'License key is required',
          status: 400
        }
      });
    }

    const licenseData = licenseManager.activateLicense(licenseKey, userId || null);
    
    if (!licenseData) {
      return res.status(404).json({
        error: {
          message: 'License key not found or cannot be activated',
          status: 404
        }
      });
    }
    
    logger.info('License activated via API', {
      licenseKey: licenseKey.substring(0, 12) + '...',
      userId: userId
    });
    
    res.json({
      status: 'success',
      message: 'License activated',
      license: licenseData
    });
  } catch (error) {
    logger.error('Error activating license', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/licenses/deactivate
 * Deactivate a license key
 * Body: { licenseKey }
 */
router.post('/deactivate', (req, res) => {
  try {
    const { licenseKey } = req.body;
    
    if (!licenseKey) {
      return res.status(400).json({
        error: {
          message: 'License key is required',
          status: 400
        }
      });
    }

    const success = licenseManager.deactivateLicense(licenseKey);
    
    if (!success) {
      return res.status(404).json({
        error: {
          message: 'License key not found',
          status: 404
        }
      });
    }
    
    logger.info('License deactivated via API', {
      licenseKey: licenseKey.substring(0, 12) + '...'
    });
    
    res.json({
      status: 'success',
      message: 'License deactivated'
    });
  } catch (error) {
    logger.error('Error deactivating license', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * DELETE /api/licenses/:licenseKeyPrefix
 * Revoke a license key (permanent deactivation)
 */
router.delete('/:licenseKeyPrefix', (req, res) => {
  try {
    const { licenseKeyPrefix } = req.params;
    
    // Find full license key by prefix
    let fullLicenseKey = null;
    for (const licenseKey of licenseManager.licenses.keys()) {
      if (licenseKey.startsWith(licenseKeyPrefix)) {
        fullLicenseKey = licenseKey;
        break;
      }
    }
    
    if (!fullLicenseKey) {
      return res.status(404).json({
        error: {
          message: 'License key not found',
          status: 404
        }
      });
    }

    const success = licenseManager.revokeLicense(fullLicenseKey);
    
    if (!success) {
      return res.status(404).json({
        error: {
          message: 'License key not found',
          status: 404
        }
      });
    }
    
    logger.info('License revoked via API', {
      licenseKey: fullLicenseKey.substring(0, 12) + '...'
    });
    
    res.json({
      status: 'success',
      message: 'License revoked'
    });
  } catch (error) {
    logger.error('Error revoking license', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * PUT /api/licenses/:licenseKeyPrefix/extend
 * Extend license expiration
 * Body: { expiresAt }
 */
router.put('/:licenseKeyPrefix/extend', (req, res) => {
  try {
    const { licenseKeyPrefix } = req.params;
    const { expiresAt } = req.body;
    
    if (!expiresAt) {
      return res.status(400).json({
        error: {
          message: 'Expiration date is required',
          status: 400
        }
      });
    }

    const expiresAtDate = new Date(expiresAt);
    if (isNaN(expiresAtDate.getTime())) {
      return res.status(400).json({
        error: {
          message: 'Invalid expiration date format',
          status: 400
        }
      });
    }

    // Find full license key by prefix
    let fullLicenseKey = null;
    for (const licenseKey of licenseManager.licenses.keys()) {
      if (licenseKey.startsWith(licenseKeyPrefix)) {
        fullLicenseKey = licenseKey;
        break;
      }
    }
    
    if (!fullLicenseKey) {
      return res.status(404).json({
        error: {
          message: 'License key not found',
          status: 404
        }
      });
    }

    const licenseData = licenseManager.extendLicense(fullLicenseKey, expiresAtDate);
    
    if (!licenseData) {
      return res.status(404).json({
        error: {
          message: 'License key not found',
          status: 404
        }
      });
    }
    
    logger.info('License extended via API', {
      licenseKey: fullLicenseKey.substring(0, 12) + '...',
      expiresAt: expiresAtDate
    });
    
    res.json({
      status: 'success',
      message: 'License extended',
      license: licenseData
    });
  } catch (error) {
    logger.error('Error extending license', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/licenses/stats
 * Get license statistics
 */
router.get('/stats', (req, res) => {
  try {
    const stats = licenseManager.getStats();
    
    logger.info('License stats retrieved via API');
    
    res.json({
      status: 'success',
      message: 'License statistics',
      stats
    });
  } catch (error) {
    logger.error('Error getting license stats', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/licenses/user/:userId
 * Get all licenses for a user
 */
router.get('/user/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    
    const licenses = licenseManager.getUserLicenses(userId);
    
    logger.info('User licenses retrieved via API', { userId });
    
    res.json({
      status: 'success',
      message: 'User licenses retrieved',
      userId,
      count: licenses.length,
      licenses
    });
  } catch (error) {
    logger.error('Error getting user licenses', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

module.exports = router;

