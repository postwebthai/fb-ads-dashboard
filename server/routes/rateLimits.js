/**
 * Rate Limit Management API Routes
 * Handles rate limit configuration and monitoring
 */

const express = require('express');
const router = express.Router();
const rateLimitService = require('../utils/rateLimitService');
const { requireAPIKey } = require('../middleware/apiKeyAuth');
const logger = require('../utils/logger');

// All routes require API key authentication
router.use(requireAPIKey);

/**
 * GET /api/rate-limits/stats
 * Get rate limit statistics
 */
router.get('/stats', (req, res) => {
  try {
    const stats = rateLimitService.getStats();
    res.json(stats);
  } catch (error) {
    logger.error('Error getting rate limit stats', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/rate-limits/status/:identifier
 * Get rate limit status for identifier
 * Query params: type (ip, user, dataHeavy)
 */
router.get('/status/:identifier', (req, res) => {
  try {
    const { identifier } = req.params;
    const type = req.query.type || 'ip';
    
    const status = rateLimitService.getStatus(identifier, type);
    res.json(status);
  } catch (error) {
    logger.error('Error getting rate limit status', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/rate-limits/custom
 * Set custom rate limit for identifier
 * Body: { identifier, limit: { windowMs, max }, type }
 */
router.post('/custom', (req, res) => {
  try {
    const { identifier, limit, type } = req.body;
    
    if (!identifier || !limit) {
      return res.status(400).json({
        error: {
          message: 'identifier and limit are required',
          status: 400
        }
      });
    }
    
    if (!limit.windowMs || !limit.max) {
      return res.status(400).json({
        error: {
          message: 'limit.windowMs and limit.max are required',
          status: 400
        }
      });
    }
    
    rateLimitService.setCustomLimit(identifier, limit);
    
    logger.info('Custom rate limit set via API', {
      identifier: identifier.substring(0, 8) + '...',
      limit
    });
    
    res.json({
      status: 'success',
      message: 'Custom rate limit set',
      identifier: identifier.substring(0, 8) + '...',
      limit
    });
  } catch (error) {
    logger.error('Error setting custom rate limit', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * DELETE /api/rate-limits/custom/:identifier
 * Remove custom rate limit for identifier
 */
router.delete('/custom/:identifier', (req, res) => {
  try {
    const { identifier } = req.params;
    
    const removed = rateLimitService.removeCustomLimit(identifier);
    
    if (removed) {
      logger.info('Custom rate limit removed via API', {
        identifier: identifier.substring(0, 8) + '...'
      });
      res.json({
        status: 'success',
        message: 'Custom rate limit removed',
        identifier: identifier.substring(0, 8) + '...'
      });
    } else {
      res.status(404).json({
        error: {
          message: 'Custom rate limit not found',
          status: 404
        }
      });
    }
  } catch (error) {
    logger.error('Error removing custom rate limit', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/rate-limits/reset-stats
 * Reset rate limit statistics
 */
router.post('/reset-stats', (req, res) => {
  try {
    rateLimitService.resetStats();
    
    logger.info('Rate limit statistics reset via API');
    
    res.json({
      status: 'success',
      message: 'Rate limit statistics reset'
    });
  } catch (error) {
    logger.error('Error resetting rate limit stats', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

module.exports = router;

