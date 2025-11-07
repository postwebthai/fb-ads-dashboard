/**
 * Request/Response Logging Middleware
 */

const logger = require('../utils/logger');
const metrics = require('../utils/metrics');

function requestLogger(req, res, next) {
  const startTime = Date.now();
  const { method, url, query, body } = req;
  const ip = req.ip || req.connection.remoteAddress;

  // Log request
  logger.debug('Request received', {
    method,
    url,
    query,
    ip,
    body: method === 'POST' || method === 'PUT' ? body : undefined
  });

  // Capture original end function
  const originalEnd = res.end;
  
  // Override end function
  res.end = function(chunk, encoding) {
    const duration = Date.now() - startTime;
    const { statusCode } = res;
    
    // Record metrics
    const endpoint = req.route ? req.route.path : req.path;
    metrics.recordRequest(method, endpoint, statusCode, duration);
    
    // Log response
    const logLevel = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
    logger[logLevel]('Request completed', {
      method,
      url,
      statusCode,
      duration: `${duration}ms`,
      ip
    });
    
    // Call original end
    originalEnd.call(this, chunk, encoding);
  };

  next();
}

module.exports = requestLogger;

