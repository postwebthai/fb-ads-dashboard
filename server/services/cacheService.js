/**
 * Cache Service
 * Centralized cache management with size limits and cleanup
 */

const logger = require('../utils/logger');
const config = require('../config/config');

class CacheService {
  constructor() {
    this.cache = new Map();
    this.maxSize = config.cache.maxSize || 1000; // Maximum number of cache entries
    this.defaultTTL = (config.cache.time || 300) * 1000; // Convert to milliseconds
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0
    };
    
    // Cleanup expired entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
    
    logger.info('Cache service initialized', {
      maxSize: this.maxSize,
      defaultTTL: this.defaultTTL
    });
  }

  /**
   * Generate cache key from parameters
   * @param {String} prefix - Cache key prefix
   * @param {Object} params - Parameters to include in key
   * @returns {String} Cache key
   */
  generateKey(prefix, params) {
    const paramString = Object.keys(params)
      .sort()
      .map(key => `${key}:${params[key]}`)
      .join('|');
    return `${prefix}_${paramString}`;
  }

  /**
   * Get value from cache
   * @param {String} key - Cache key
   * @returns {Object|null} Cached data or null if not found/expired
   */
  get(key) {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.stats.misses++;
      // Record cache miss in metrics
      if (require.cache[require.resolve('../utils/metrics')]) {
        const metrics = require('../utils/metrics');
        metrics.recordCache(false);
      }
      return null;
    }

    // Check if expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      this.stats.misses++;
      this.stats.evictions++;
      // Record cache miss in metrics
      if (require.cache[require.resolve('../utils/metrics')]) {
        const metrics = require('../utils/metrics');
        metrics.recordCache(false);
      }
      return null;
    }

    this.stats.hits++;
    // Record cache hit in metrics
    if (require.cache[require.resolve('../utils/metrics')]) {
      const metrics = require('../utils/metrics');
      metrics.recordCache(true);
    }
    return entry.data;
  }

  /**
   * Set value in cache
   * @param {String} key - Cache key
   * @param {Object} data - Data to cache
   * @param {Number} ttl - Time to live in milliseconds (optional)
   * @returns {Boolean} Success
   */
  set(key, data, ttl = null) {
    // Check if cache is full
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      // Evict least recently used entry
      this.evictLRU();
    }

    const entry = {
      data: data,
      timestamp: Date.now(),
      ttl: ttl || this.defaultTTL,
      lastAccessed: Date.now()
    };

    this.cache.set(key, entry);
    this.stats.sets++;
    return true;
  }

  /**
   * Delete entry from cache
   * @param {String} key - Cache key
   * @returns {Boolean} Success
   */
  delete(key) {
    const deleted = this.cache.delete(key);
    if (deleted) {
      this.stats.deletes++;
    }
    return deleted;
  }

  /**
   * Clear all cache entries
   */
  clear() {
    const size = this.cache.size;
    this.cache.clear();
    logger.info('Cache cleared', { entries: size });
  }

  /**
   * Evict least recently used entry
   */
  evictLRU() {
    let oldestKey = null;
    let oldestTime = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
      this.stats.evictions++;
      logger.debug('Evicted LRU cache entry', { key: oldestKey });
    }
  }

  /**
   * Cleanup expired entries
   */
  cleanup() {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
        cleaned++;
        this.stats.evictions++;
      }
    }

    if (cleaned > 0) {
      logger.debug('Cache cleanup completed', { removed: cleaned, remaining: this.cache.size });
    }
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getStats() {
    const total = this.stats.hits + this.stats.misses;
    const hitRate = total > 0 ? (this.stats.hits / total * 100).toFixed(2) : 0;

    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitRate: `${hitRate}%`,
      hits: this.stats.hits,
      misses: this.stats.misses,
      sets: this.stats.sets,
      deletes: this.stats.deletes,
      evictions: this.stats.evictions
    };
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0
    };
  }

  /**
   * Update last accessed time for cache entry
   * @param {String} key - Cache key
   */
  updateAccessTime(key) {
    const entry = this.cache.get(key);
    if (entry) {
      entry.lastAccessed = Date.now();
    }
  }

  /**
   * Invalidate cache entries by pattern
   * @param {String} pattern - Pattern to match (supports wildcard *)
   * @returns {Number} Number of entries invalidated
   */
  invalidateByPattern(pattern) {
    let invalidated = 0;
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
        invalidated++;
        this.stats.deletes++;
      }
    }
    
    if (invalidated > 0) {
      logger.info('Cache invalidated by pattern', { pattern, invalidated });
    }
    
    return invalidated;
  }

  /**
   * Invalidate cache entries by prefix
   * @param {String} prefix - Prefix to match
   * @returns {Number} Number of entries invalidated
   */
  invalidateByPrefix(prefix) {
    let invalidated = 0;
    
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
        invalidated++;
        this.stats.deletes++;
      }
    }
    
    if (invalidated > 0) {
      logger.info('Cache invalidated by prefix', { prefix, invalidated });
    }
    
    return invalidated;
  }

  /**
   * Get all cache keys
   * @returns {Array} Array of cache keys
   */
  getKeys() {
    return Array.from(this.cache.keys());
  }

  /**
   * Get cache entry metadata
   * @param {String} key - Cache key
   * @returns {Object|null} Cache entry metadata or null
   */
  getMetadata(key) {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }
    
    const age = Date.now() - entry.timestamp;
    const remainingTTL = entry.ttl - age;
    const isExpired = remainingTTL <= 0;
    
    return {
      key,
      age: Math.round(age / 1000), // seconds
      remainingTTL: Math.round(remainingTTL / 1000), // seconds
      isExpired,
      lastAccessed: new Date(entry.lastAccessed).toISOString(),
      size: JSON.stringify(entry.data).length // approximate size in bytes
    };
  }

  /**
   * Destroy cache service and cleanup
   */
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.clear();
    logger.info('Cache service destroyed');
  }
}

// Export singleton instance
module.exports = new CacheService();

