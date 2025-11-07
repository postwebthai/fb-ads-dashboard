/**
 * Performance Metrics
 * Tracks and manages performance metrics for the application
 */

const logger = require('./logger');

class Metrics {
  constructor() {
    this.metrics = {
      requests: {
        total: 0,
        successful: 0,
        failed: 0,
        byEndpoint: {}
      },
      responseTime: {
        total: 0,
        count: 0,
        min: Infinity,
        max: 0,
        average: 0,
        byEndpoint: {}
      },
      errors: {
        total: 0,
        byType: {},
        byEndpoint: {},
        recent: [] // Last 100 errors
      },
      cache: {
        hits: 0,
        misses: 0,
        hitRate: 0
      },
      apiCalls: {
        facebook: {
          total: 0,
          successful: 0,
          failed: 0,
          averageResponseTime: 0,
          responseTimes: []
        }
      },
      uptime: {
        startTime: Date.now(),
        currentTime: Date.now()
      }
    };
  }

  /**
   * Record request
   * @param {String} method - HTTP method
   * @param {String} endpoint - Endpoint path
   * @param {Number} statusCode - HTTP status code
   * @param {Number} responseTime - Response time in milliseconds
   */
  recordRequest(method, endpoint, statusCode, responseTime) {
    this.metrics.requests.total++;
    
    if (statusCode >= 200 && statusCode < 300) {
      this.metrics.requests.successful++;
    } else {
      this.metrics.requests.failed++;
    }

    // Track by endpoint
    const endpointKey = `${method} ${endpoint}`;
    if (!this.metrics.requests.byEndpoint[endpointKey]) {
      this.metrics.requests.byEndpoint[endpointKey] = {
        total: 0,
        successful: 0,
        failed: 0
      };
    }
    this.metrics.requests.byEndpoint[endpointKey].total++;
    if (statusCode >= 200 && statusCode < 300) {
      this.metrics.requests.byEndpoint[endpointKey].successful++;
    } else {
      this.metrics.requests.byEndpoint[endpointKey].failed++;
    }

    // Track response time
    this.metrics.responseTime.total += responseTime;
    this.metrics.responseTime.count++;
    this.metrics.responseTime.min = Math.min(this.metrics.responseTime.min, responseTime);
    this.metrics.responseTime.max = Math.max(this.metrics.responseTime.max, responseTime);
    this.metrics.responseTime.average = this.metrics.responseTime.total / this.metrics.responseTime.count;

    // Track response time by endpoint
    if (!this.metrics.responseTime.byEndpoint[endpointKey]) {
      this.metrics.responseTime.byEndpoint[endpointKey] = {
        total: 0,
        count: 0,
        min: Infinity,
        max: 0,
        average: 0
      };
    }
    const endpointMetrics = this.metrics.responseTime.byEndpoint[endpointKey];
    endpointMetrics.total += responseTime;
    endpointMetrics.count++;
    endpointMetrics.min = Math.min(endpointMetrics.min, responseTime);
    endpointMetrics.max = Math.max(endpointMetrics.max, responseTime);
    endpointMetrics.average = endpointMetrics.total / endpointMetrics.count;
  }

  /**
   * Record error
   * @param {Error} error - Error object
   * @param {String} endpoint - Endpoint path
   * @param {String} method - HTTP method
   */
  recordError(error, endpoint = 'unknown', method = 'unknown') {
    this.metrics.errors.total++;

    // Track by error type
    const errorType = error.name || error.constructor.name || 'Unknown';
    if (!this.metrics.errors.byType[errorType]) {
      this.metrics.errors.byType[errorType] = 0;
    }
    this.metrics.errors.byType[errorType]++;

    // Track by endpoint
    const endpointKey = `${method} ${endpoint}`;
    if (!this.metrics.errors.byEndpoint[endpointKey]) {
      this.metrics.errors.byEndpoint[endpointKey] = 0;
    }
    this.metrics.errors.byEndpoint[endpointKey]++;

    // Track recent errors (keep last 100)
    this.metrics.errors.recent.push({
      timestamp: new Date().toISOString(),
      type: errorType,
      message: error.message || 'Unknown error',
      endpoint: endpointKey,
      stack: error.stack
    });

    if (this.metrics.errors.recent.length > 100) {
      this.metrics.errors.recent.shift();
    }
  }

  /**
   * Record cache hit/miss
   * @param {Boolean} hit - Cache hit (true) or miss (false)
   */
  recordCache(hit) {
    if (hit) {
      this.metrics.cache.hits++;
    } else {
      this.metrics.cache.misses++;
    }

    const total = this.metrics.cache.hits + this.metrics.cache.misses;
    this.metrics.cache.hitRate = total > 0 ? (this.metrics.cache.hits / total * 100).toFixed(2) : 0;
  }

  /**
   * Record Facebook API call
   * @param {Boolean} success - Success or failure
   * @param {Number} responseTime - Response time in milliseconds
   */
  recordFacebookAPICall(success, responseTime) {
    this.metrics.apiCalls.facebook.total++;
    
    if (success) {
      this.metrics.apiCalls.facebook.successful++;
    } else {
      this.metrics.apiCalls.facebook.failed++;
    }

    // Track response times (keep last 1000)
    this.metrics.apiCalls.facebook.responseTimes.push(responseTime);
    if (this.metrics.apiCalls.facebook.responseTimes.length > 1000) {
      this.metrics.apiCalls.facebook.responseTimes.shift();
    }

    // Calculate average response time
    const total = this.metrics.apiCalls.facebook.responseTimes.reduce((sum, time) => sum + time, 0);
    this.metrics.apiCalls.facebook.averageResponseTime = total / this.metrics.apiCalls.facebook.responseTimes.length;
  }

  /**
   * Get all metrics
   * @returns {Object} Metrics object
   */
  getMetrics() {
    this.metrics.uptime.currentTime = Date.now();
    return {
      ...this.metrics,
      uptime: {
        startTime: this.metrics.uptime.startTime,
        currentTime: this.metrics.uptime.currentTime,
        duration: this.metrics.uptime.currentTime - this.metrics.uptime.startTime,
        formatted: this.formatUptime(this.metrics.uptime.currentTime - this.metrics.uptime.startTime)
      }
    };
  }

  /**
   * Get summary metrics
   * @returns {Object} Summary metrics
   */
  getSummary() {
    const uptime = Date.now() - this.metrics.uptime.startTime;
    const successRate = this.metrics.requests.total > 0 
      ? ((this.metrics.requests.successful / this.metrics.requests.total) * 100).toFixed(2)
      : 0;

    const errorRate = this.metrics.requests.total > 0
      ? ((this.metrics.requests.failed / this.metrics.requests.total) * 100).toFixed(2)
      : 0;

    const facebookAPISuccessRate = this.metrics.apiCalls.facebook.total > 0
      ? ((this.metrics.apiCalls.facebook.successful / this.metrics.apiCalls.facebook.total) * 100).toFixed(2)
      : 0;

    return {
      uptime: {
        milliseconds: uptime,
        formatted: this.formatUptime(uptime)
      },
      requests: {
        total: this.metrics.requests.total,
        successful: this.metrics.requests.successful,
        failed: this.metrics.requests.failed,
        successRate: `${successRate}%`,
        errorRate: `${errorRate}%`
      },
      responseTime: {
        average: Math.round(this.metrics.responseTime.average),
        min: this.metrics.responseTime.min === Infinity ? 0 : Math.round(this.metrics.responseTime.min),
        max: Math.round(this.metrics.responseTime.max),
        unit: 'ms'
      },
      cache: {
        hits: this.metrics.cache.hits,
        misses: this.metrics.cache.misses,
        hitRate: `${this.metrics.cache.hitRate}%`
      },
      facebookAPI: {
        total: this.metrics.apiCalls.facebook.total,
        successful: this.metrics.apiCalls.facebook.successful,
        failed: this.metrics.apiCalls.facebook.failed,
        successRate: `${facebookAPISuccessRate}%`,
        averageResponseTime: Math.round(this.metrics.apiCalls.facebook.averageResponseTime),
        unit: 'ms'
      },
      errors: {
        total: this.metrics.errors.total,
        byType: this.metrics.errors.byType
      }
    };
  }

  /**
   * Format uptime in human-readable format
   * @param {Number} milliseconds - Uptime in milliseconds
   * @returns {String} Formatted uptime
   */
  formatUptime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Reset metrics
   */
  reset() {
    this.metrics = {
      requests: {
        total: 0,
        successful: 0,
        failed: 0,
        byEndpoint: {}
      },
      responseTime: {
        total: 0,
        count: 0,
        min: Infinity,
        max: 0,
        average: 0,
        byEndpoint: {}
      },
      errors: {
        total: 0,
        byType: {},
        byEndpoint: {},
        recent: []
      },
      cache: {
        hits: 0,
        misses: 0,
        hitRate: 0
      },
      apiCalls: {
        facebook: {
          total: 0,
          successful: 0,
          failed: 0,
          averageResponseTime: 0,
          responseTimes: []
        }
      },
      uptime: {
        startTime: Date.now(),
        currentTime: Date.now()
      }
    };
    logger.info('Metrics reset');
  }
}

// Export singleton instance
module.exports = new Metrics();

