/**
 * Cache Management API Routes
 * Handles cache warming and invalidation
 */

const express = require('express');
const router = express.Router();
const cacheService = require('../services/cacheService');
const cacheWarmingService = require('../services/cacheWarmingService');
const logger = require('../utils/logger');

/**
 * GET /api/cache/stats
 * Get cache statistics
 */
router.get('/stats', (req, res) => {
  try {
    const stats = cacheService.getStats();
    const keys = cacheService.getKeys();
    
    // Get metadata for first 10 keys (for debugging)
    const sampleKeys = keys.slice(0, 10);
    const metadata = sampleKeys.map(key => cacheService.getMetadata(key)).filter(Boolean);
    
    res.json({
      ...stats,
      totalKeys: keys.length,
      sampleMetadata: metadata
    });
  } catch (error) {
    logger.error('Error getting cache stats', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/cache/warm
 * Warm cache for common presets
 * Body: { presets: ['last_7d', 'last_14d'] } (optional)
 */
router.post('/warm', async (req, res) => {
  try {
    const presets = req.body.presets || null;
    
    logger.info('Cache warming requested', { presets });
    
    // Warm cache asynchronously (don't wait for completion)
    const warmingPromise = cacheWarmingService.warmCache(presets);
    
    // Return immediately with status
    res.json({
      status: 'warming',
      message: 'Cache warming started',
      warmingStatus: cacheWarmingService.getStatus()
    });
    
    // Wait for warming to complete in background
    warmingPromise.then(results => {
      logger.success('Cache warming completed in background', results);
    }).catch(error => {
      logger.error('Cache warming failed in background', error);
    });
  } catch (error) {
    logger.error('Error starting cache warming', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/cache/warm/status
 * Get cache warming status
 */
router.get('/warm/status', (req, res) => {
  try {
    const status = cacheWarmingService.getStatus();
    res.json(status);
  } catch (error) {
    logger.error('Error getting cache warming status', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * DELETE /api/cache
 * Clear all cache entries
 */
router.delete('/', (req, res) => {
  try {
    const size = cacheService.getStats().size;
    cacheService.clear();
    
    logger.info('Cache cleared via API', { entries: size });
    
    res.json({
      status: 'success',
      message: 'Cache cleared',
      entriesCleared: size
    });
  } catch (error) {
    logger.error('Error clearing cache', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * DELETE /api/cache/invalidate
 * Invalidate cache entries by pattern or prefix
 * Query params:
 *   - pattern: Pattern to match (supports wildcard *)
 *   - prefix: Prefix to match
 */
router.delete('/invalidate', (req, res) => {
  try {
    const { pattern, prefix } = req.query;
    
    if (!pattern && !prefix) {
      return res.status(400).json({
        error: {
          message: 'Either pattern or prefix must be provided',
          status: 400
        }
      });
    }
    
    let invalidated = 0;
    
    if (pattern) {
      invalidated = cacheService.invalidateByPattern(pattern);
      logger.info('Cache invalidated by pattern', { pattern, invalidated });
    } else if (prefix) {
      invalidated = cacheService.invalidateByPrefix(prefix);
      logger.info('Cache invalidated by prefix', { prefix, invalidated });
    }
    
    res.json({
      status: 'success',
      message: 'Cache invalidated',
      invalidated,
      pattern: pattern || null,
      prefix: prefix || null
    });
  } catch (error) {
    logger.error('Error invalidating cache', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/cache/keys
 * Get all cache keys (for debugging)
 */
router.get('/keys', (req, res) => {
  try {
    const keys = cacheService.getKeys();
    const limit = parseInt(req.query.limit) || 100;
    
    res.json({
      total: keys.length,
      keys: keys.slice(0, limit),
      limited: keys.length > limit
    });
  } catch (error) {
    logger.error('Error getting cache keys', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

module.exports = router;

