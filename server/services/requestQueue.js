/**
 * Request Queue Service
 * Manages request queuing for rate limit handling
 */

const logger = require('../utils/logger');

class RequestQueue {
  constructor(options = {}) {
    this.queue = [];
    this.processing = false;
    this.maxConcurrent = options.maxConcurrent || 5; // Max concurrent requests
    this.delayBetweenBatches = options.delayBetweenBatches || 100; // Delay between batches in ms
    this.currentConcurrent = 0;
  }

  /**
   * Add request to queue
   * @param {Function} requestFn - Async function that returns a promise
   * @param {Object} options - Request options (priority, retries, etc.)
   * @returns {Promise} Request result
   */
  async enqueue(requestFn, options = {}) {
    return new Promise((resolve, reject) => {
      const request = {
        fn: requestFn,
        resolve,
        reject,
        priority: options.priority || 0,
        retries: options.retries || 0,
        maxRetries: options.maxRetries || 3,
        createdAt: Date.now()
      };

      // Insert based on priority (higher priority first)
      const insertIndex = this.queue.findIndex(item => item.priority < request.priority);
      if (insertIndex === -1) {
        this.queue.push(request);
      } else {
        this.queue.splice(insertIndex, 0, request);
      }

      // Start processing if not already processing
      if (!this.processing) {
        this.processQueue();
      }
    });
  }

  /**
   * Process queue
   */
  async processQueue() {
    if (this.processing) {
      return;
    }

    this.processing = true;

    while (this.queue.length > 0 || this.currentConcurrent > 0) {
      // Process up to maxConcurrent requests
      while (this.currentConcurrent < this.maxConcurrent && this.queue.length > 0) {
        const request = this.queue.shift();
        this.currentConcurrent++;

        // Execute request
        this.executeRequest(request).finally(() => {
          this.currentConcurrent--;
        });
      }

      // Wait a bit before checking again
      if (this.queue.length > 0 || this.currentConcurrent > 0) {
        await this.sleep(this.delayBetweenBatches);
      }
    }

    this.processing = false;
  }

  /**
   * Execute request with retry logic
   * @param {Object} request - Request object
   */
  async executeRequest(request) {
    try {
      const result = await request.fn();
      request.resolve(result);
    } catch (error) {
      // Retry if retries remaining
      if (request.retries < request.maxRetries) {
        request.retries++;
        logger.debug('Retrying request', {
          retries: request.retries,
          maxRetries: request.maxRetries
        });
        
        // Add back to queue with delay
        await this.sleep(1000 * request.retries); // Exponential backoff
        this.queue.unshift(request); // Add to front of queue
      } else {
        logger.error('Request failed after max retries', error, {
          retries: request.retries,
          maxRetries: request.maxRetries
        });
        request.reject(error);
      }
    }
  }

  /**
   * Sleep for specified milliseconds
   * @param {Number} ms - Milliseconds to sleep
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get queue status
   * @returns {Object} Queue status
   */
  getStatus() {
    return {
      queueLength: this.queue.length,
      processing: this.processing,
      currentConcurrent: this.currentConcurrent,
      maxConcurrent: this.maxConcurrent
    };
  }

  /**
   * Clear queue
   */
  clear() {
    this.queue.forEach(request => {
      request.reject(new Error('Queue cleared'));
    });
    this.queue = [];
    logger.info('Request queue cleared');
  }
}

// Export singleton instance
module.exports = new RequestQueue();

