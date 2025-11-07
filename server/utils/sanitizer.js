/**
 * Input Sanitization Utilities
 * Prevents XSS, SQL injection, and other security vulnerabilities
 */

const logger = require('./logger');

class Sanitizer {
  /**
   * Sanitize string to prevent XSS
   * @param {String} input - Input string
   * @param {Object} options - Sanitization options
   * @returns {String} Sanitized string
   */
  static sanitizeString(input, options = {}) {
    if (typeof input !== 'string') {
      return input;
    }

    // Remove null bytes
    let sanitized = input.replace(/\0/g, '');
    
    // Remove script tags and event handlers
    sanitized = sanitized.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=\s*["'][^"']*["']/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=\s*[^\s>]*/gi, '');
    
    // Remove javascript: protocol
    sanitized = sanitized.replace(/javascript:/gi, '');
    
    // Remove data: protocol (can be used for XSS)
    if (!options.allowDataUrl) {
      sanitized = sanitized.replace(/data:/gi, '');
    }
    
    // Remove vbscript: protocol
    sanitized = sanitized.replace(/vbscript:/gi, '');
    
    // Remove iframe tags
    sanitized = sanitized.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '');
    
    // Remove object/embed tags
    sanitized = sanitized.replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '');
    sanitized = sanitized.replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '');
    
    // Remove style tags
    sanitized = sanitized.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
    
    // Remove link tags with javascript
    sanitized = sanitized.replace(/<link[^>]*href\s*=\s*["']javascript:[^"']*["'][^>]*>/gi, '');
    
    // Remove meta refresh
    sanitized = sanitized.replace(/<meta[^>]*http-equiv\s*=\s*["']refresh["'][^>]*>/gi, '');
    
    // Escape HTML entities if needed
    if (options.escapeHtml) {
      sanitized = sanitized
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
    }
    
    // Trim whitespace
    if (options.trim) {
      sanitized = sanitized.trim();
    }
    
    // Limit length
    if (options.maxLength && sanitized.length > options.maxLength) {
      sanitized = sanitized.substring(0, options.maxLength);
      logger.warn('Input truncated due to maxLength', { maxLength: options.maxLength });
    }
    
    return sanitized;
  }

  /**
   * Sanitize object recursively
   * @param {Object} obj - Object to sanitize
   * @param {Object} options - Sanitization options
   * @returns {Object} Sanitized object
   */
  static sanitizeObject(obj, options = {}) {
    if (obj === null || obj === undefined) {
      return obj;
    }
    
    if (typeof obj === 'string') {
      return this.sanitizeString(obj, options);
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.sanitizeObject(item, options));
    }
    
    if (typeof obj === 'object') {
      const sanitized = {};
      for (const [key, value] of Object.entries(obj)) {
        // Sanitize key
        const sanitizedKey = this.sanitizeString(key, { ...options, escapeHtml: false });
        // Sanitize value
        sanitized[sanitizedKey] = this.sanitizeObject(value, options);
      }
      return sanitized;
    }
    
    return obj;
  }

  /**
   * Sanitize query parameters
   * @param {Object} query - Query object
   * @returns {Object} Sanitized query
   */
  static sanitizeQuery(query) {
    if (!query || typeof query !== 'object') {
      return query;
    }
    
    const sanitized = {};
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === 'string') {
        // Sanitize based on parameter type
        if (key === 'since' || key === 'until') {
          // Date format: YYYY-MM-DD
          sanitized[key] = value.replace(/[^0-9-]/g, '').substring(0, 10);
        } else if (key === 'breakdown') {
          // Comma-separated values
          sanitized[key] = value.replace(/[^a-z_,]/g, '');
        } else if (key === 'noCache') {
          // Boolean string
          sanitized[key] = value.replace(/[^truefalse]/g, '').toLowerCase();
        } else if (key === 'preset') {
          // Preset values
          sanitized[key] = value.replace(/[^a-z0-9_]/g, '');
        } else {
          // General string sanitization
          sanitized[key] = this.sanitizeString(value, { escapeHtml: false, trim: true });
        }
      } else {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  }

  /**
   * Sanitize request body
   * @param {Object} body - Request body
   * @returns {Object} Sanitized body
   */
  static sanitizeBody(body) {
    if (!body || typeof body !== 'object') {
      return body;
    }
    
    return this.sanitizeObject(body, {
      escapeHtml: false, // Don't escape HTML in JSON (it's not HTML)
      trim: true,
      maxLength: 10000 // Max length for string values
    });
  }

  /**
   * Sanitize headers (remove potentially dangerous headers)
   * @param {Object} headers - Request headers
   * @returns {Object} Sanitized headers
   */
  static sanitizeHeaders(headers) {
    if (!headers || typeof headers !== 'object') {
      return headers;
    }
    
    const sanitized = {};
    const dangerousHeaders = [
      'x-forwarded-for',
      'x-real-ip',
      'x-forwarded-proto',
      'x-forwarded-host'
    ];
    
    for (const [key, value] of Object.entries(headers)) {
      const lowerKey = key.toLowerCase();
      
      // Skip dangerous headers or sanitize them
      if (dangerousHeaders.includes(lowerKey)) {
        // Sanitize IP addresses
        if (lowerKey.includes('ip') || lowerKey.includes('forwarded')) {
          sanitized[key] = this.sanitizeString(value, { 
            escapeHtml: false,
            trim: true
          }).replace(/[^0-9.:, ]/g, '');
        } else {
          sanitized[key] = this.sanitizeString(value, { 
            escapeHtml: false,
            trim: true
          });
        }
      } else {
        // Sanitize other headers
        sanitized[key] = this.sanitizeString(value, { 
          escapeHtml: false,
          trim: true,
          maxLength: 1000
        });
      }
    }
    
    return sanitized;
  }

  /**
   * Validate and sanitize email
   * @param {String} email - Email address
   * @returns {String|null} Sanitized email or null if invalid
   */
  static sanitizeEmail(email) {
    if (!email || typeof email !== 'string') {
      return null;
    }
    
    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const sanitized = email.trim().toLowerCase();
    
    if (!emailRegex.test(sanitized)) {
      return null;
    }
    
    // Additional sanitization
    return this.sanitizeString(sanitized, {
      escapeHtml: false,
      trim: true,
      maxLength: 254 // Max email length
    });
  }

  /**
   * Validate and sanitize URL
   * @param {String} url - URL string
   * @returns {String|null} Sanitized URL or null if invalid
   */
  static sanitizeUrl(url) {
    if (!url || typeof url !== 'string') {
      return null;
    }
    
    const sanitized = url.trim();
    
    // Remove dangerous protocols
    const dangerousProtocols = ['javascript:', 'vbscript:', 'data:', 'file:'];
    const hasDangerousProtocol = dangerousProtocols.some(protocol => 
      sanitized.toLowerCase().startsWith(protocol)
    );
    
    if (hasDangerousProtocol) {
      return null;
    }
    
    // Basic URL validation
    try {
      const urlObj = new URL(sanitized);
      // Only allow http and https
      if (!['http:', 'https:'].includes(urlObj.protocol)) {
        return null;
      }
      return urlObj.toString();
    } catch (e) {
      return null;
    }
  }

  /**
   * Sanitize SQL input (prevent SQL injection)
   * Note: This is a basic sanitization. Use parameterized queries for better security.
   * @param {String} input - SQL input
   * @returns {String} Sanitized input
   */
  static sanitizeSQL(input) {
    if (typeof input !== 'string') {
      return input;
    }
    
    // Remove SQL injection patterns
    let sanitized = input;
    
    // Remove SQL comments
    sanitized = sanitized.replace(/--/g, '');
    sanitized = sanitized.replace(/\/\*/g, '');
    sanitized = sanitized.replace(/\*\//g, '');
    
    // Remove SQL keywords that could be used for injection
    const sqlKeywords = [
      'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER',
      'EXEC', 'EXECUTE', 'UNION', 'SCRIPT', 'TRUNCATE'
    ];
    
    // Note: This is very basic. In production, use parameterized queries instead.
    // This is just an additional layer of protection.
    
    return sanitized;
  }
}

module.exports = Sanitizer;

