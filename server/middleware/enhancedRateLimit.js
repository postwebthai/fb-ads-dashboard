/**
 * Enhanced Rate Limiting Middleware
 * Supports per-user and per-IP rate limiting with dynamic adjustment
 */

const rateLimitService = require('../utils/rateLimitService');
const logger = require('../utils/logger');

/**
 * Enhanced rate limiting middleware
 * @param {Object} options - Rate limit options
 * @param {String} options.type - 'ip', 'user', or 'dataHeavy'
 * @param {Function} options.getIdentifier - Custom function to get identifier (optional)
 */
function enhancedRateLimit(options = {}) {
  const type = options.type || 'ip';
  
  return (req, res, next) => {
    // Get identifier (IP or API key)
    let identifier;
    
    if (options.getIdentifier) {
      identifier = options.getIdentifier(req);
    } else if (type === 'user' && req.apiKey) {
      // Use API key as identifier for user-based rate limiting
      const apiKey = req.headers['x-api-key'] || 
                     req.headers['authorization']?.replace('Bearer ', '') ||
                     req.query.apiKey;
      identifier = apiKey;
    } else {
      // Default to IP address
      identifier = req.ip || req.connection.remoteAddress || 'unknown';
    }
    
    if (!identifier || identifier === 'unknown') {
      // If we can't identify, allow the request but log it
      logger.warn('Unable to identify request for rate limiting', {
        ip: req.ip,
        url: req.url
      });
      return next();
    }
    
    // Check rate limit
    const limitResult = rateLimitService.checkLimit(identifier, type);
    
    // Set rate limit headers
    res.set({
      'X-RateLimit-Limit': limitResult.limit,
      'X-RateLimit-Remaining': limitResult.remaining,
      'X-RateLimit-Reset': limitResult.resetTime.getTime()
    });
    
    if (!limitResult.allowed) {
      logger.warn('Rate limit exceeded', {
        identifier: identifier.substring(0, 8) + '...',
        type,
        limit: limitResult.limit,
        ip: req.ip,
        url: req.url
      });
      
      return res.status(429).json({
        error: {
          message: `Rate limit exceeded. Maximum ${limitResult.limit} requests per ${Math.round((limitResult.resetTime.getTime() - Date.now()) / 1000 / 60)} minutes.`,
          status: 429,
          retryAfter: Math.ceil((limitResult.resetTime.getTime() - Date.now()) / 1000),
          resetTime: limitResult.resetTime.toISOString()
        }
      });
    }
    
    next();
  };
}

module.exports = enhancedRateLimit;

