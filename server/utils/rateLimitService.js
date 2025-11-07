/**
 * Rate Limit Service
 * Enhanced rate limiting with per-user limits and dynamic adjustment
 */

const logger = require('./logger');

class RateLimitService {
  constructor() {
    // Store rate limit data per identifier (IP or API key)
    this.limits = new Map();
    
    // Default rate limit configurations
    this.defaultLimits = {
      ip: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 100 // 100 requests per window
      },
      user: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 200 // 200 requests per window (higher for authenticated users)
      },
      dataHeavy: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 50 // 50 requests per window
      }
    };
    
    // Custom limits per API key (can be set via API)
    this.customLimits = new Map();
    
    // Rate limit statistics
    this.stats = {
      totalRequests: 0,
      rateLimitedRequests: 0,
      byIP: new Map(),
      byUser: new Map()
    };
    
    // Cleanup old entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
    
    logger.info('Rate limit service initialized');
  }

  /**
   * Get rate limit configuration for identifier
   * @param {String} identifier - IP address or API key
   * @param {String} type - 'ip', 'user', or 'dataHeavy'
   * @returns {Object} Rate limit configuration
   */
  getLimit(identifier, type = 'ip') {
    // Check for custom limit first
    if (this.customLimits.has(identifier)) {
      const custom = this.customLimits.get(identifier);
      return {
        windowMs: custom.windowMs || this.defaultLimits[type].windowMs,
        max: custom.max || this.defaultLimits[type].max
      };
    }
    
    return this.defaultLimits[type] || this.defaultLimits.ip;
  }

  /**
   * Set custom rate limit for identifier
   * @param {String} identifier - IP address or API key
   * @param {Object} limit - Rate limit configuration
   */
  setCustomLimit(identifier, limit) {
    this.customLimits.set(identifier, {
      windowMs: limit.windowMs || this.defaultLimits.ip.windowMs,
      max: limit.max || this.defaultLimits.ip.max,
      updatedAt: new Date()
    });
    logger.info('Custom rate limit set', { identifier: identifier.substring(0, 8) + '...', limit });
  }

  /**
   * Remove custom rate limit
   * @param {String} identifier - IP address or API key
   */
  removeCustomLimit(identifier) {
    const removed = this.customLimits.delete(identifier);
    if (removed) {
      logger.info('Custom rate limit removed', { identifier: identifier.substring(0, 8) + '...' });
    }
    return removed;
  }

  /**
   * Check if request should be rate limited
   * @param {String} identifier - IP address or API key
   * @param {String} type - 'ip', 'user', or 'dataHeavy'
   * @returns {Object} { allowed: Boolean, remaining: Number, resetTime: Date }
   */
  checkLimit(identifier, type = 'ip') {
    const limit = this.getLimit(identifier, type);
    const now = Date.now();
    const key = `${identifier}_${type}`;
    
    // Get or create limit entry
    let entry = this.limits.get(key);
    if (!entry) {
      entry = {
        count: 0,
        resetTime: now + limit.windowMs
      };
      this.limits.set(key, entry);
    }
    
    // Reset if window expired
    if (now >= entry.resetTime) {
      entry.count = 0;
      entry.resetTime = now + limit.windowMs;
    }
    
    // Check if limit exceeded
    const allowed = entry.count < limit.max;
    
    if (allowed) {
      entry.count++;
    }
    
    // Update statistics
    this.stats.totalRequests++;
    if (!allowed) {
      this.stats.rateLimitedRequests++;
      
      // Track by identifier type
      if (type === 'ip') {
        const ipStats = this.stats.byIP.get(identifier) || { count: 0 };
        ipStats.count++;
        this.stats.byIP.set(identifier, ipStats);
      } else if (type === 'user') {
        const userStats = this.stats.byUser.get(identifier) || { count: 0 };
        userStats.count++;
        this.stats.byUser.set(identifier, userStats);
      }
    }
    
    return {
      allowed,
      remaining: Math.max(0, limit.max - entry.count),
      resetTime: new Date(entry.resetTime),
      limit: limit.max
    };
  }

  /**
   * Get rate limit status for identifier
   * @param {String} identifier - IP address or API key
   * @param {String} type - 'ip', 'user', or 'dataHeavy'
   * @returns {Object} Rate limit status
   */
  getStatus(identifier, type = 'ip') {
    const limit = this.getLimit(identifier, type);
    const key = `${identifier}_${type}`;
    const entry = this.limits.get(key);
    
    if (!entry) {
      return {
        limit: limit.max,
        remaining: limit.max,
        resetTime: new Date(Date.now() + limit.windowMs)
      };
    }
    
    const now = Date.now();
    if (now >= entry.resetTime) {
      return {
        limit: limit.max,
        remaining: limit.max,
        resetTime: new Date(now + limit.windowMs)
      };
    }
    
    return {
      limit: limit.max,
      remaining: Math.max(0, limit.max - entry.count),
      resetTime: new Date(entry.resetTime)
    };
  }

  /**
   * Cleanup expired entries
   */
  cleanup() {
    const now = Date.now();
    let cleaned = 0;
    
    for (const [key, entry] of this.limits.entries()) {
      if (now >= entry.resetTime + (15 * 60 * 1000)) { // Keep for 15 minutes after reset
        this.limits.delete(key);
        cleaned++;
      }
    }
    
    if (cleaned > 0) {
      logger.debug('Rate limit cleanup completed', { removed: cleaned, remaining: this.limits.size });
    }
  }

  /**
   * Get rate limit statistics
   * @returns {Object} Statistics
   */
  getStats() {
    const total = this.stats.totalRequests;
    const rateLimited = this.stats.rateLimitedRequests;
    const rateLimitPercentage = total > 0 ? ((rateLimited / total) * 100).toFixed(2) : 0;
    
    return {
      totalRequests: total,
      rateLimitedRequests: rateLimited,
      rateLimitPercentage: `${rateLimitPercentage}%`,
      activeLimits: this.limits.size,
      customLimits: this.customLimits.size,
      topRateLimitedIPs: Array.from(this.stats.byIP.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 10)
        .map(([ip, stats]) => ({ ip, count: stats.count })),
      topRateLimitedUsers: Array.from(this.stats.byUser.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 10)
        .map(([user, stats]) => ({ user: user.substring(0, 8) + '...', count: stats.count }))
    };
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      totalRequests: 0,
      rateLimitedRequests: 0,
      byIP: new Map(),
      byUser: new Map()
    };
    logger.info('Rate limit statistics reset');
  }

  /**
   * Destroy service and cleanup
   */
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.limits.clear();
    this.customLimits.clear();
    logger.info('Rate limit service destroyed');
  }
}

// Export singleton instance
module.exports = new RateLimitService();

