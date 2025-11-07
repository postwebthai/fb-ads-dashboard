/**
 * User Authentication API Routes
 * Handles user registration, login, logout, and user management
 */

const express = require('express');
const router = express.Router();
const userManager = require('../utils/userManager');
const { requireAuth, requireAdmin } = require('../middleware/jwtAuth');
const { requireAPIKey } = require('../middleware/apiKeyAuth');
const logger = require('../utils/logger');

/**
 * POST /api/users/register
 * Register a new user
 * Body: { email, password, metadata }
 */
router.post('/register', async (req, res) => {
  try {
    const { email, password, metadata } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({
        error: {
          message: 'Email and password are required',
          status: 400
        }
      });
    }

    const user = await userManager.registerUser(email, password, metadata);
    
    logger.info('User registered via API', {
      userId: user.userId,
      email: user.email
    });
    
    res.status(201).json({
      status: 'success',
      message: 'User registered successfully',
      user
    });
  } catch (error) {
    logger.error('Error registering user', error);
    
    if (error.message === 'User with this email already exists') {
      return res.status(409).json({
        error: {
          message: error.message,
          status: 409
        }
      });
    }
    
    res.status(400).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 400
      }
    });
  }
});

/**
 * POST /api/users/login
 * Login user
 * Body: { email, password }
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({
        error: {
          message: 'Email and password are required',
          status: 400
        }
      });
    }

    const result = await userManager.loginUser(email, password);
    
    // Update session with IP and user agent
    const session = userManager.getSession(result.sessionId);
    if (session) {
      session.ipAddress = req.ip;
      session.userAgent = req.headers['user-agent'];
    }
    
    logger.info('User logged in via API', {
      userId: result.user.userId,
      email: result.user.email
    });
    
    res.json({
      status: 'success',
      message: 'Login successful',
      ...result
    });
  } catch (error) {
    logger.error('Error logging in user', error);
    
    res.status(401).json({
      error: {
        message: error.message || 'Invalid email or password',
        status: 401
      }
    });
  }
});

/**
 * POST /api/users/logout
 * Logout user (requires authentication)
 * Body: { sessionId } (optional, if not provided, logout current session)
 */
router.post('/logout', requireAuth, (req, res) => {
  try {
    const { sessionId } = req.body;
    const userId = req.user.userId;
    
    let loggedOut = false;
    
    if (sessionId) {
      // Logout specific session
      const session = userManager.getSession(sessionId);
      if (session && session.userId === userId) {
        loggedOut = userManager.logoutUser(sessionId);
      }
    } else {
      // Logout all sessions for user
      const count = userManager.logoutAllSessions(userId);
      loggedOut = count > 0;
    }
    
    if (!loggedOut) {
      return res.status(404).json({
        error: {
          message: 'Session not found',
          status: 404
        }
      });
    }
    
    logger.info('User logged out via API', {
      userId,
      sessionId: sessionId || 'all'
    });
    
    res.json({
      status: 'success',
      message: 'Logout successful'
    });
  } catch (error) {
    logger.error('Error logging out user', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/users/me
 * Get current user information (requires authentication)
 */
router.get('/me', requireAuth, (req, res) => {
  try {
    const user = userManager.getUser(req.user.userId);
    
    if (!user) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    res.json({
      status: 'success',
      message: 'User information retrieved',
      user
    });
  } catch (error) {
    logger.error('Error getting user information', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * PUT /api/users/me
 * Update current user information (requires authentication)
 * Body: { metadata }
 */
router.put('/me', requireAuth, (req, res) => {
  try {
    const { metadata } = req.body;
    const userId = req.user.userId;
    
    // Prevent user from updating Facebook credentials directly
    // Facebook credentials can only be updated through OAuth flow
    if (req.body.facebook !== undefined) {
      return res.status(403).json({
        error: {
          message: 'Facebook credentials cannot be updated directly. Please use the Facebook OAuth connection flow.',
          status: 403
        }
      });
    }
    
    const updates = {};
    if (metadata) {
      updates.metadata = metadata;
    }
    
    const user = userManager.updateUser(userId, updates);
    
    if (!user) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    logger.info('User updated via API', { userId });
    
    res.json({
      status: 'success',
      message: 'User updated successfully',
      user
    });
  } catch (error) {
    logger.error('Error updating user', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * PUT /api/users/me/password
 * Update current user password (requires authentication)
 * Body: { oldPassword, newPassword }
 */
router.put('/me/password', requireAuth, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const userId = req.user.userId;
    
    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        error: {
          message: 'Old password and new password are required',
          status: 400
        }
      });
    }

    await userManager.updatePassword(userId, oldPassword, newPassword);
    
    logger.info('User password updated via API', { userId });
    
    res.json({
      status: 'success',
      message: 'Password updated successfully'
    });
  } catch (error) {
    logger.error('Error updating password', error);
    
    if (error.message === 'Invalid old password') {
      return res.status(401).json({
        error: {
          message: error.message,
          status: 401
        }
      });
    }
    
    res.status(400).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 400
      }
    });
  }
});

/**
 * GET /api/users
 * List all users (requires admin or API key)
 */
router.get('/', requireAPIKey, (req, res) => {
  try {
    // Check if user is admin (if authenticated via JWT)
    if (req.user && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Admin access required',
          status: 403
        }
      });
    }

    const users = userManager.listUsers();
    
    logger.info('Users listed via API');
    
    res.json({
      status: 'success',
      message: 'Users retrieved',
      count: users.length,
      users
    });
  } catch (error) {
    logger.error('Error listing users', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/users/stats
 * Get user statistics (requires admin or API key)
 */
router.get('/stats', requireAPIKey, (req, res) => {
  try {
    // Check if user is admin (if authenticated via JWT)
    if (req.user && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Admin access required',
          status: 403
        }
      });
    }

    const stats = userManager.getStats();
    
    logger.info('User stats retrieved via API');
    
    res.json({
      status: 'success',
      message: 'User statistics',
      stats
    });
  } catch (error) {
    logger.error('Error getting user stats', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/users/:userId
 * Get user by ID (requires admin or API key)
 */
router.get('/:userId', requireAPIKey, (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user is admin or requesting own data
    if (req.user && req.user.role !== 'admin' && req.user.userId !== userId) {
      return res.status(403).json({
        error: {
          message: 'Access denied',
          status: 403
        }
      });
    }

    const user = userManager.getUser(userId);
    
    if (!user) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    res.json({
      status: 'success',
      message: 'User retrieved',
      user
    });
  } catch (error) {
    logger.error('Error getting user', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * PUT /api/users/:userId
 * Update user (requires admin or API key)
 * Body: { metadata, role, isActive, isVerified }
 */
router.put('/:userId', requireAPIKey, (req, res) => {
  try {
    const { userId } = req.params;
    const { metadata, role, isActive, isVerified } = req.body;
    
    // Check if user is admin
    if (req.user && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Admin access required',
          status: 403
        }
      });
    }

    const updates = {};
    if (metadata !== undefined) updates.metadata = metadata;
    if (role !== undefined) updates.role = role;
    if (isActive !== undefined) updates.isActive = isActive;
    if (isVerified !== undefined) updates.isVerified = isVerified;
    
    // Prevent admin from updating Facebook credentials
    // Facebook credentials can only be updated by the user themselves through OAuth
    if (req.body.facebook !== undefined) {
      return res.status(403).json({
        error: {
          message: 'Facebook credentials cannot be updated by admin. Users must connect Facebook themselves through OAuth.',
          status: 403
        }
      });
    }

    const user = userManager.updateUser(userId, updates);
    
    if (!user) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    logger.info('User updated via API', { userId });
    
    res.json({
      status: 'success',
      message: 'User updated successfully',
      user
    });
  } catch (error) {
    logger.error('Error updating user', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * DELETE /api/users/:userId
 * Delete user (requires admin or API key)
 */
router.delete('/:userId', requireAPIKey, (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user is admin
    if (req.user && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Admin access required',
          status: 403
        }
      });
    }

    // Prevent self-deletion
    if (req.user && req.user.userId === userId) {
      return res.status(400).json({
        error: {
          message: 'Cannot delete your own account',
          status: 400
        }
      });
    }

    const success = userManager.deleteUser(userId);
    
    if (!success) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    logger.info('User deleted via API', { userId });
    
    res.json({
      status: 'success',
      message: 'User deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting user', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

module.exports = router;

