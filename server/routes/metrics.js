/**
 * Metrics API Routes
 * Provides access to performance metrics and monitoring data
 */

const express = require('express');
const router = express.Router();
const metrics = require('../utils/metrics');
const logger = require('../utils/logger');

/**
 * GET /api/metrics
 * Get detailed performance metrics
 */
router.get('/', (req, res) => {
  try {
    const detailed = req.query.detailed === 'true';
    
    if (detailed) {
      // Return full metrics
      res.json({
        success: true,
        data: metrics.getMetrics(),
        timestamp: new Date().toISOString()
      });
    } else {
      // Return summary metrics
      res.json({
        success: true,
        data: metrics.getSummary(),
        timestamp: new Date().toISOString()
      });
    }
  } catch (error) {
    logger.error('Error fetching metrics', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to fetch metrics',
        status: 500
      }
    });
  }
});

/**
 * GET /api/metrics/errors
 * Get recent errors (last 100)
 */
router.get('/errors', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const allMetrics = metrics.getMetrics();
    const errors = allMetrics.errors.recent.slice(-limit);
    
    res.json({
      success: true,
      data: {
        total: allMetrics.errors.total,
        recent: errors,
        byType: allMetrics.errors.byType,
        byEndpoint: allMetrics.errors.byEndpoint
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Error fetching error metrics', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to fetch error metrics',
        status: 500
      }
    });
  }
});

/**
 * POST /api/metrics/reset
 * Reset all metrics (admin only - should be protected in production)
 */
router.post('/reset', (req, res) => {
  try {
    // In production, add authentication check here
    if (process.env.NODE_ENV === 'production' && !req.headers['x-admin-key']) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Admin key required',
          status: 403
        }
      });
    }

    metrics.reset();
    logger.info('Metrics reset', { ip: req.ip });
    
    res.json({
      success: true,
      message: 'Metrics reset successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Error resetting metrics', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to reset metrics',
        status: 500
      }
    });
  }
});

module.exports = router;

