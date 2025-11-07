/**
 * API Key Management API Routes
 * Handles API key generation, rotation, and management
 */

const express = require('express');
const router = express.Router();
const apiKeyManager = require('../utils/apiKeyManager');
const { requireAPIKey } = require('../middleware/apiKeyAuth');
const logger = require('../utils/logger');

// All routes require API key authentication
router.use(requireAPIKey);

/**
 * GET /api/api-keys
 * List all API keys (without exposing full keys)
 */
router.get('/', (req, res) => {
  try {
    const stats = apiKeyManager.getStats();
    res.json(stats);
  } catch (error) {
    logger.error('Error listing API keys', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/api-keys/generate
 * Generate a new API key
 * Body: { name, permissions, expiresAt, maxUsage }
 */
router.post('/generate', (req, res) => {
  try {
    const { name, permissions, expiresAt, maxUsage } = req.body;
    
    const key = apiKeyManager.generateKey(
      name || 'Generated Key',
      permissions || ['read'],
      {
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        maxUsage: maxUsage || null
      }
    );
    
    logger.info('API key generated', { name, keyPrefix: key.substring(0, 8) + '...' });
    
    res.json({
      status: 'success',
      message: 'API key generated',
      key,
      keyPrefix: key.substring(0, 8) + '...',
      metadata: apiKeyManager.keys.get(key)
    });
  } catch (error) {
    logger.error('Error generating API key', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/api-keys/rotate
 * Rotate an API key (generate new and revoke old)
 * Body: { oldKey, name, expiresAt, maxUsage }
 */
router.post('/rotate', (req, res) => {
  try {
    const { oldKey, name, expiresAt, maxUsage } = req.body;
    
    if (!oldKey) {
      return res.status(400).json({
        error: {
          message: 'oldKey is required',
          status: 400
        }
      });
    }
    
    const result = apiKeyManager.rotateKey(oldKey, {
      name,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      maxUsage: maxUsage || null
    });
    
    logger.info('API key rotated', {
      oldKeyPrefix: oldKey.substring(0, 8) + '...',
      newKeyPrefix: result.newKey.substring(0, 8) + '...'
    });
    
    res.json({
      status: 'success',
      message: 'API key rotated',
      newKey: result.newKey,
      newKeyPrefix: result.newKey.substring(0, 8) + '...',
      oldKeyData: result.oldKeyData
    });
  } catch (error) {
    logger.error('Error rotating API key', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * DELETE /api/api-keys/:keyPrefix
 * Revoke an API key
 * Note: keyPrefix is first 8 characters of the key
 */
router.delete('/:keyPrefix', (req, res) => {
  try {
    const { keyPrefix } = req.params;
    
    // Find key by prefix
    let foundKey = null;
    for (const [key] of apiKeyManager.keys.entries()) {
      if (key.startsWith(keyPrefix)) {
        foundKey = key;
        break;
      }
    }
    
    if (!foundKey) {
      return res.status(404).json({
        error: {
          message: 'API key not found',
          status: 404
        }
      });
    }
    
    const revoked = apiKeyManager.revokeKey(foundKey);
    
    if (revoked) {
      logger.info('API key revoked via API', { keyPrefix });
      res.json({
        status: 'success',
        message: 'API key revoked',
        keyPrefix
      });
    } else {
      res.status(500).json({
        error: {
          message: 'Failed to revoke API key',
          status: 500
        }
      });
    }
  } catch (error) {
    logger.error('Error revoking API key', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * PUT /api/api-keys/:keyPrefix
 * Update API key metadata
 * Body: { name, permissions, expiresAt, maxUsage, isActive }
 */
router.put('/:keyPrefix', (req, res) => {
  try {
    const { keyPrefix } = req.params;
    const { name, permissions, expiresAt, maxUsage, isActive } = req.body;
    
    // Find key by prefix
    let foundKey = null;
    for (const [key] of apiKeyManager.keys.entries()) {
      if (key.startsWith(keyPrefix)) {
        foundKey = key;
        break;
      }
    }
    
    if (!foundKey) {
      return res.status(404).json({
        error: {
          message: 'API key not found',
          status: 404
        }
      });
    }
    
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (permissions !== undefined) updates.permissions = permissions;
    if (expiresAt !== undefined) updates.expiresAt = expiresAt ? new Date(expiresAt) : null;
    if (maxUsage !== undefined) updates.maxUsage = maxUsage;
    if (isActive !== undefined) updates.isActive = isActive;
    
    const updated = apiKeyManager.updateKey(foundKey, updates);
    
    if (updated) {
      logger.info('API key updated via API', { keyPrefix });
      res.json({
        status: 'success',
        message: 'API key updated',
        keyPrefix,
        metadata: apiKeyManager.keys.get(foundKey)
      });
    } else {
      res.status(500).json({
        error: {
          message: 'Failed to update API key',
          status: 500
        }
      });
    }
  } catch (error) {
    logger.error('Error updating API key', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

module.exports = router;

