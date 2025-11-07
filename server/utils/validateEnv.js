/**
 * Environment Variables Validation
 */

const logger = require('./logger');

const requiredEnvVars = [
  'FACEBOOK_ACCESS_TOKEN',
  'FACEBOOK_AD_ACCOUNT_ID'
];

const optionalEnvVars = {
  'FACEBOOK_GRAPH_VERSION': 'v18.0',
  'PORT': '3000',
  'NODE_ENV': 'development',
  'CACHE_TIME': '300',
  'LIMIT': '500'
};

function validateEnvironment() {
  const missing = [];
  const warnings = [];

  // Check required variables
  requiredEnvVars.forEach(varName => {
    if (!process.env[varName] || process.env[varName].trim() === '') {
      missing.push(varName);
    }
  });

  // Check optional variables and provide defaults
  Object.keys(optionalEnvVars).forEach(varName => {
    if (!process.env[varName]) {
      warnings.push({
        varName,
        defaultValue: optionalEnvVars[varName],
        message: `${varName} not set, using default: ${optionalEnvVars[varName]}`
      });
    }
  });

  // Log missing required variables
  if (missing.length > 0) {
    logger.error('Missing required environment variables:', null, { missing });
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  // Log optional variables warnings
  if (warnings.length > 0) {
    warnings.forEach(warning => {
      logger.warn(warning.message);
    });
  }

  // Validate values
  validateValues();

  logger.success('Environment variables validated successfully');
}

function validateValues() {
  const errors = [];

  // Validate FACEBOOK_AD_ACCOUNT_ID (should be numeric)
  if (process.env.FACEBOOK_AD_ACCOUNT_ID) {
    const adAccountId = process.env.FACEBOOK_AD_ACCOUNT_ID.trim();
    if (!/^\d+$/.test(adAccountId)) {
      errors.push('FACEBOOK_AD_ACCOUNT_ID must be numeric');
    }
  }

  // Validate PORT (should be numeric and between 1-65535)
  if (process.env.PORT) {
    const port = parseInt(process.env.PORT, 10);
    if (isNaN(port) || port < 1 || port > 65535) {
      errors.push('PORT must be a number between 1 and 65535');
    }
  }

  // Validate CACHE_TIME (should be numeric)
  if (process.env.CACHE_TIME) {
    const cacheTime = parseInt(process.env.CACHE_TIME, 10);
    if (isNaN(cacheTime) || cacheTime < 0) {
      errors.push('CACHE_TIME must be a positive number');
    }
  }

  // Validate LIMIT (should be numeric)
  if (process.env.LIMIT) {
    const limit = parseInt(process.env.LIMIT, 10);
    if (isNaN(limit) || limit < 1 || limit > 5000) {
      errors.push('LIMIT must be a number between 1 and 5000');
    }
  }

  // Validate NODE_ENV
  if (process.env.NODE_ENV && !['development', 'production', 'test'].includes(process.env.NODE_ENV)) {
    errors.push('NODE_ENV must be one of: development, production, test');
  }

  if (errors.length > 0) {
    logger.error('Environment variable validation errors:', null, { errors });
    throw new Error(`Environment variable validation failed: ${errors.join(', ')}`);
  }
}

module.exports = {
  validateEnvironment,
  validateValues
};

