/**
 * JWT Authentication Middleware
 * Validates JWT tokens for protected endpoints
 */

const userManager = require('../utils/userManager');
const logger = require('../utils/logger');

/**
 * JWT authentication middleware
 * Checks for JWT token in Authorization header
 */
async function requireAuth(req, res, next) {
  try {
    // Get token from Authorization header
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      logger.warn('JWT token missing', {
        ip: req.ip,
        url: req.url,
        method: req.method
      });
      return res.status(401).json({
        error: {
          message: 'Authentication required',
          status: 401,
          hint: 'Provide JWT token in Authorization header: Bearer <token>'
        }
      });
    }

    // Extract token from "Bearer <token>"
    const token = authHeader.startsWith('Bearer ') 
      ? authHeader.substring(7) 
      : authHeader;

    if (!token) {
      logger.warn('JWT token missing', {
        ip: req.ip,
        url: req.url,
        method: req.method
      });
      return res.status(401).json({
        error: {
          message: 'Authentication required',
          status: 401,
          hint: 'Provide JWT token in Authorization header: Bearer <token>'
        }
      });
    }

    // Verify token
    const decoded = userManager.verifyToken(token);
    if (!decoded) {
      logger.warn('Invalid JWT token', {
        ip: req.ip,
        url: req.url,
        method: req.method
      });
      return res.status(403).json({
        error: {
          message: 'Invalid or expired token',
          status: 403
        }
      });
    }

    // Get user data (async)
    const userData = await userManager.getUser(decoded.userId);
    if (!userData || !userData.isActive) {
      logger.warn('Inactive user attempted access', {
        userId: decoded.userId,
        ip: req.ip,
        url: req.url
      });
      return res.status(403).json({
        error: {
          message: 'User account is inactive',
          status: 403
        }
      });
    }

    // Attach user data to request
    req.user = userData;
    req.token = decoded;
    
    next();
  } catch (error) {
    logger.error('Error in requireAuth middleware', error);
    return res.status(500).json({
      error: {
        message: 'Internal server error',
        status: 500
      }
    });
  }
}

/**
 * Optional JWT authentication
 * Validates JWT token if provided, but doesn't require it
 */
async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    
    if (!authHeader) {
      return next();
    }

    const token = authHeader.startsWith('Bearer ') 
      ? authHeader.substring(7) 
      : authHeader;

    if (!token) {
      return next();
    }

    const decoded = userManager.verifyToken(token);
    if (decoded) {
      const userData = await userManager.getUser(decoded.userId);
      if (userData && userData.isActive) {
        req.user = userData;
        req.token = decoded;
      }
    }

    next();
  } catch (error) {
    logger.error('Error in optionalAuth middleware', error);
    // Continue even if there's an error
    next();
  }
}

/**
 * Require admin role
 * Must be used after requireAuth middleware
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: {
        message: 'Authentication required',
        status: 401
      }
    });
  }

  if (req.user.role !== 'admin') {
    logger.warn('Non-admin user attempted admin access', {
      userId: req.user.userId,
      role: req.user.role,
      ip: req.ip,
      url: req.url
    });
    return res.status(403).json({
      error: {
        message: 'Admin access required',
        status: 403
      }
    });
  }

  next();
}

module.exports = {
  requireAuth,
  optionalAuth,
  requireAdmin
};

