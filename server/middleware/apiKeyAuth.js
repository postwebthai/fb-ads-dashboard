/**
 * API Key Authentication Middleware
 * Validates API keys for protected endpoints
 */

const apiKeyManager = require('../utils/apiKeyManager');
const logger = require('../utils/logger');
const config = require('../config/config');

/**
 * API Key authentication middleware
 * Checks for API key in headers or query parameters
 */
function requireAPIKey(req, res, next) {
  // Skip API key validation if not configured
  if (!process.env.API_KEY && apiKeyManager.keys.size === 0) {
    return next();
  }

  // Get API key from header or query parameter
  const apiKey = req.headers['x-api-key'] || 
                 req.headers['authorization']?.replace('Bearer ', '') ||
                 req.query.apiKey;

  if (!apiKey) {
    logger.warn('API key missing', {
      ip: req.ip,
      url: req.url,
      method: req.method
    });
    return res.status(401).json({
      error: {
        message: 'API key required',
        status: 401,
        hint: 'Provide API key in X-API-Key header, Authorization header (Bearer token), or apiKey query parameter'
      }
    });
  }

  // Validate API key
  const keyData = apiKeyManager.validateKey(apiKey);
  if (!keyData) {
    logger.warn('Invalid API key', {
      ip: req.ip,
      url: req.url,
      method: req.method,
      keyPrefix: apiKey.substring(0, 8) + '...'
    });
    return res.status(403).json({
      error: {
        message: 'Invalid API key',
        status: 403
      }
    });
  }

  // Attach key data to request for use in routes
  req.apiKey = keyData;
  
  next();
}

/**
 * Optional API key authentication
 * Validates API key if provided, but doesn't require it
 */
function optionalAPIKey(req, res, next) {
  const apiKey = req.headers['x-api-key'] || 
                 req.headers['authorization']?.replace('Bearer ', '') ||
                 req.query.apiKey;

  if (apiKey) {
    const keyData = apiKeyManager.validateKey(apiKey);
    if (keyData) {
      req.apiKey = keyData;
    }
  }

  next();
}

module.exports = {
  requireAPIKey,
  optionalAPIKey
};

