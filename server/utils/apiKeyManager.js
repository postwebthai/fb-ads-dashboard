/**
 * API Key Manager
 * Manages and validates API keys for enhanced security
 */

const crypto = require('crypto');
const logger = require('./logger');

class APIKeyManager {
  constructor() {
    // In-memory storage for API keys (in production, use database)
    // Store hashed keys for security
    this.keys = new Map();
    this.keyHashes = new Map(); // Map of hash to key metadata
    
    // Generate default API key if not provided in environment
    if (process.env.API_KEY) {
      this.addKey(process.env.API_KEY, {
        name: 'Default API Key',
        permissions: ['read'],
        createdAt: new Date()
      });
      logger.info('API key manager initialized with environment key');
    } else {
      logger.warn('No API key configured. API key validation will be disabled.');
    }
  }

  /**
   * Hash API key for secure storage
   * @param {String} key - API key
   * @returns {String} Hashed key
   */
  hashKey(key) {
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  /**
   * Generate a new API key
   * @param {String} name - Key name/identifier
   * @param {Array} permissions - Key permissions
   * @param {Object} options - Additional options (expiresAt, maxUsage)
   * @returns {String} Generated API key
   */
  generateKey(name = 'Generated Key', permissions = ['read'], options = {}) {
    const key = crypto.randomBytes(32).toString('hex');
    this.addKey(key, {
      name,
      permissions,
      createdAt: new Date(),
      expiresAt: options.expiresAt || null,
      maxUsage: options.maxUsage || null
    });
    return key;
  }

  /**
   * Add an API key
   * @param {String} key - API key
   * @param {Object} metadata - Key metadata
   * @param {Date} metadata.expiresAt - Expiration date (optional)
   * @param {Number} metadata.maxUsage - Maximum usage count (optional)
   */
  addKey(key, metadata = {}) {
    const keyHash = this.hashKey(key);
    const keyData = {
      ...metadata,
      lastUsed: null,
      usageCount: 0,
      expiresAt: metadata.expiresAt || null,
      maxUsage: metadata.maxUsage || null,
      isActive: true,
      createdAt: metadata.createdAt || new Date()
    };
    
    // Store both original key (for validation) and hash (for secure storage)
    this.keys.set(key, keyData);
    this.keyHashes.set(keyHash, keyData);
    
    logger.info('API key added', { 
      name: metadata.name,
      expiresAt: keyData.expiresAt,
      maxUsage: keyData.maxUsage
    });
    
    return keyData;
  }

  /**
   * Validate an API key
   * @param {String} key - API key to validate
   * @returns {Object|null} Key metadata or null if invalid
   */
  validateKey(key) {
    if (!key) return null;
    
    const keyData = this.keys.get(key);
    if (!keyData) return null;

    // Check if key is active
    if (!keyData.isActive) {
      logger.warn('Inactive API key used', { keyPrefix: key.substring(0, 8) + '...' });
      return null;
    }

    // Check expiration
    if (keyData.expiresAt && new Date() > new Date(keyData.expiresAt)) {
      logger.warn('Expired API key used', { 
        keyPrefix: key.substring(0, 8) + '...',
        expiresAt: keyData.expiresAt
      });
      // Auto-deactivate expired key
      keyData.isActive = false;
      return null;
    }

    // Check usage limit
    if (keyData.maxUsage && keyData.usageCount >= keyData.maxUsage) {
      logger.warn('API key usage limit exceeded', { 
        keyPrefix: key.substring(0, 8) + '...',
        maxUsage: keyData.maxUsage
      });
      // Auto-deactivate key that exceeded usage limit
      keyData.isActive = false;
      return null;
    }

    // Update usage stats
    keyData.lastUsed = new Date();
    keyData.usageCount = (keyData.usageCount || 0) + 1;

    return keyData;
  }

  /**
   * Check if key has required permission
   * @param {String} key - API key
   * @param {String} permission - Required permission
   * @returns {Boolean} Has permission or not
   */
  hasPermission(key, permission) {
    const keyData = this.validateKey(key);
    if (!keyData) return false;
    
    return keyData.permissions && keyData.permissions.includes(permission);
  }

  /**
   * Revoke an API key
   * @param {String} key - API key to revoke
   * @returns {Boolean} Success
   */
  revokeKey(key) {
    const keyData = this.keys.get(key);
    if (!keyData) return false;
    
    // Deactivate instead of deleting (for audit trail)
    keyData.isActive = false;
    keyData.revokedAt = new Date();
    
    const keyHash = this.hashKey(key);
    const hashData = this.keyHashes.get(keyHash);
    if (hashData) {
      hashData.isActive = false;
      hashData.revokedAt = new Date();
    }
    
    logger.info('API key revoked', { key: key.substring(0, 8) + '...' });
    return true;
  }

  /**
   * Rotate an API key (generate new key and revoke old one)
   * @param {String} oldKey - Old API key to rotate
   * @param {Object} options - Rotation options
   * @returns {Object} { newKey, oldKeyData }
   */
  rotateKey(oldKey, options = {}) {
    const oldKeyData = this.keys.get(oldKey);
    if (!oldKeyData) {
      throw new Error('Key not found');
    }

    // Generate new key with same permissions
    const newKey = this.generateKey(
      options.name || `${oldKeyData.name} (Rotated)`,
      oldKeyData.permissions || ['read'],
      {
        expiresAt: options.expiresAt || oldKeyData.expiresAt,
        maxUsage: options.maxUsage || oldKeyData.maxUsage
      }
    );

    // Revoke old key
    this.revokeKey(oldKey);

    logger.info('API key rotated', {
      oldKeyPrefix: oldKey.substring(0, 8) + '...',
      newKeyPrefix: newKey.substring(0, 8) + '...'
    });

    return {
      newKey,
      oldKeyData
    };
  }

  /**
   * Update key metadata
   * @param {String} key - API key
   * @param {Object} updates - Updates to apply
   * @returns {Boolean} Success
   */
  updateKey(key, updates = {}) {
    const keyData = this.keys.get(key);
    if (!keyData) return false;

    // Update allowed fields
    if (updates.name !== undefined) keyData.name = updates.name;
    if (updates.permissions !== undefined) keyData.permissions = updates.permissions;
    if (updates.expiresAt !== undefined) keyData.expiresAt = updates.expiresAt;
    if (updates.maxUsage !== undefined) keyData.maxUsage = updates.maxUsage;
    if (updates.isActive !== undefined) keyData.isActive = updates.isActive;

    // Update hash map as well
    const keyHash = this.hashKey(key);
    const hashData = this.keyHashes.get(keyHash);
    if (hashData) {
      Object.assign(hashData, keyData);
    }

    logger.info('API key updated', { keyPrefix: key.substring(0, 8) + '...' });
    return true;
  }

  /**
   * List all API keys (without exposing full keys)
   * @returns {Array} List of key metadata
   */
  listKeys() {
    const keyList = [];
    for (const [key, metadata] of this.keys.entries()) {
      keyList.push({
        keyPrefix: key.substring(0, 8) + '...',
        name: metadata.name,
        permissions: metadata.permissions,
        createdAt: metadata.createdAt,
        lastUsed: metadata.lastUsed,
        usageCount: metadata.usageCount
      });
    }
    return keyList;
  }

  /**
   * Get API key statistics
   * @returns {Object} Statistics
   */
  getStats() {
    return {
      totalKeys: this.keys.size,
      keys: this.listKeys()
    };
  }
}

// Export singleton instance
module.exports = new APIKeyManager();

