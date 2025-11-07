/**
 * Input Validation Middleware
 * Validates request parameters and query strings
 */

const logger = require('../utils/logger');
const Sanitizer = require('../utils/sanitizer');

/**
 * Validate date format (YYYY-MM-DD)
 * @param {String} date - Date string to validate
 * @returns {Boolean} Valid or not
 */
function isValidDate(date) {
  if (!date || typeof date !== 'string') return false;
  const regex = /^\d{4}-\d{2}-\d{2}$/;
  if (!regex.test(date)) return false;
  
  const d = new Date(date);
  return d instanceof Date && !isNaN(d) && d.toISOString().split('T')[0] === date;
}

/**
 * Validate date preset
 * @param {String} preset - Preset string to validate
 * @returns {Boolean} Valid or not
 */
function isValidPreset(preset) {
  const validPresets = [
    'today',
    'yesterday',
    'last_7d',
    'last_14d',
    'last_28d',
    'last_30d',
    'this_month',
    'last_month',
    'lifetime'
  ];
  return validPresets.includes(preset);
}

/**
 * Validate breakdown parameter
 * @param {String} breakdown - Breakdown string to validate
 * @returns {Boolean} Valid or not
 */
function isValidBreakdown(breakdown) {
  if (!breakdown || typeof breakdown !== 'string') return false;
  const validBreakdowns = ['age', 'gender', 'age_gender', 'region', 'device', 'placement'];
  const breakdowns = breakdown.split(',').map(b => b.trim());
  return breakdowns.every(b => validBreakdowns.includes(b));
}

/**
 * Validate ads endpoint query parameters
 */
function validateAdsQuery(req, res, next) {
  const errors = [];

  // Validate preset
  if (req.query.preset && !isValidPreset(req.query.preset)) {
    errors.push({
      field: 'preset',
      message: `Invalid preset. Must be one of: today, yesterday, last_7d, last_14d, last_28d, last_30d, this_month, last_month, lifetime`
    });
  }

  // Validate since date
  if (req.query.since && !isValidDate(req.query.since)) {
    errors.push({
      field: 'since',
      message: 'Invalid date format. Must be YYYY-MM-DD'
    });
  }

  // Validate until date
  if (req.query.until && !isValidDate(req.query.until)) {
    errors.push({
      field: 'until',
      message: 'Invalid date format. Must be YYYY-MM-DD'
    });
  }

  // Validate date range if both dates provided
  if (req.query.since && req.query.until) {
    const since = new Date(req.query.since);
    const until = new Date(req.query.until);
    if (since > until) {
      errors.push({
        field: 'date_range',
        message: 'Start date (since) must be before or equal to end date (until)'
      });
    }
    
    // Check date range is not too large (max 2 years)
    const daysDiff = Math.abs((until - since) / (1000 * 60 * 60 * 24));
    if (daysDiff > 730) {
      errors.push({
        field: 'date_range',
        message: 'Date range cannot exceed 730 days (2 years)'
      });
    }
  }

  // Validate noCache parameter
  if (req.query.noCache && !['true', 'false'].includes(req.query.noCache)) {
    errors.push({
      field: 'noCache',
      message: 'Invalid noCache value. Must be "true" or "false"'
    });
  }

  if (errors.length > 0) {
    logger.warn('Validation errors in /api/ads', { errors, query: req.query });
    return res.status(400).json({
      error: {
        message: 'Validation failed',
        status: 400,
        errors: errors
      }
    });
  }

  next();
}

/**
 * Validate audience endpoint query parameters
 */
function validateAudienceQuery(req, res, next) {
  const errors = [];

  // Validate preset
  if (req.query.preset && !isValidPreset(req.query.preset)) {
    errors.push({
      field: 'preset',
      message: `Invalid preset. Must be one of: today, yesterday, last_7d, last_14d, last_28d, last_30d, this_month, last_month, lifetime`
    });
  }

  // Validate since date
  if (req.query.since && !isValidDate(req.query.since)) {
    errors.push({
      field: 'since',
      message: 'Invalid date format. Must be YYYY-MM-DD'
    });
  }

  // Validate until date
  if (req.query.until && !isValidDate(req.query.until)) {
    errors.push({
      field: 'until',
      message: 'Invalid date format. Must be YYYY-MM-DD'
    });
  }

  // Validate date range if both dates provided
  if (req.query.since && req.query.until) {
    const since = new Date(req.query.since);
    const until = new Date(req.query.until);
    if (since > until) {
      errors.push({
        field: 'date_range',
        message: 'Start date (since) must be before or equal to end date (until)'
      });
    }
    
    // Check date range is not too large (max 2 years)
    const daysDiff = Math.abs((until - since) / (1000 * 60 * 60 * 24));
    if (daysDiff > 730) {
      errors.push({
        field: 'date_range',
        message: 'Date range cannot exceed 730 days (2 years)'
      });
    }
  }

  // Validate breakdown parameter
  if (req.query.breakdown && !isValidBreakdown(req.query.breakdown)) {
    errors.push({
      field: 'breakdown',
      message: 'Invalid breakdown. Must be comma-separated values: age, gender, age_gender, region, device, placement'
    });
  }

  // Validate noCache parameter
  if (req.query.noCache && !['true', 'false'].includes(req.query.noCache)) {
    errors.push({
      field: 'noCache',
      message: 'Invalid noCache value. Must be "true" or "false"'
    });
  }

  if (errors.length > 0) {
    logger.warn('Validation errors in /api/audience', { errors, query: req.query });
    return res.status(400).json({
      error: {
        message: 'Validation failed',
        status: 400,
        errors: errors
      }
    });
  }

  next();
}

/**
 * Sanitize query parameters
 * Remove potentially dangerous characters and prevent XSS
 */
function sanitizeQuery(req, res, next) {
  try {
    // Use enhanced sanitizer
    req.query = Sanitizer.sanitizeQuery(req.query);
    next();
  } catch (error) {
    logger.error('Error sanitizing query parameters', error);
    next(); // Continue even if sanitization fails
  }
}

/**
 * Sanitize request body
 * Remove potentially dangerous content and prevent XSS
 */
function sanitizeBody(req, res, next) {
  try {
    if (req.body && typeof req.body === 'object') {
      req.body = Sanitizer.sanitizeBody(req.body);
    }
    next();
  } catch (error) {
    logger.error('Error sanitizing request body', error);
    next(); // Continue even if sanitization fails
  }
}

/**
 * Sanitize request headers
 * Remove potentially dangerous headers
 */
function sanitizeHeaders(req, res, next) {
  try {
    if (req.headers && typeof req.headers === 'object') {
      req.headers = Sanitizer.sanitizeHeaders(req.headers);
    }
    next();
  } catch (error) {
    logger.error('Error sanitizing request headers', error);
    next(); // Continue even if sanitization fails
  }
}

module.exports = {
  validateAdsQuery,
  validateAudienceQuery,
  sanitizeQuery,
  sanitizeBody,
  sanitizeHeaders,
  isValidDate,
  isValidPreset,
  isValidBreakdown
};

