/**
 * User Manager
 * Manages user accounts, authentication, and sessions
 * Uses MongoDB for persistent storage
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const logger = require('./logger');
const User = require('../models/User');
const Session = require('../models/Session');

class UserManager {
  constructor() {
    // JWT secret (in production, use environment variable)
    this.jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d'; // 7 days default
    
    // Password hashing rounds
    this.saltRounds = 10;
  }

  /**
   * Register a new user
   * @param {String} email - User email
   * @param {String} password - User password
   * @param {Object} metadata - Additional user metadata
   * @returns {Object} User data (without password)
   */
  async registerUser(email, password, metadata = {}) {
    // Validate email
    if (!email || !this.isValidEmail(email)) {
      throw new Error('Invalid email address');
    }

    // Validate password
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters long');
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Generate user ID
    const userId = crypto.randomBytes(16).toString('hex');

    // Hash password
    const hashedPassword = await bcrypt.hash(password, this.saltRounds);

    // Create user data
    const userData = {
      userId,
      email: email.toLowerCase(),
      passwordHash: hashedPassword,
      createdAt: new Date(),
      lastLogin: null,
      isActive: true,
      isVerified: false, // Email verification (future feature)
      metadata: metadata || {},
      role: metadata.role || 'user', // user, admin
      // Facebook OAuth credentials
      facebook: {
        accessToken: null,
        tokenExpiresAt: null,
        adAccounts: [], // Array of { id, name, account_id, permissions }
        selectedAdAccountId: null,
        connectedAt: null,
        lastRefreshed: null
      }
    };

    // Save user to database
    const user = new User(userData);
    await user.save();

    logger.info('User registered', {
      userId,
      email: email.toLowerCase()
    });

    // Return user data without password (toJSON already removes passwordHash)
    return user.toJSON();
  }

  /**
   * Authenticate user (login)
   * @param {String} email - User email
   * @param {String} password - User password
   * @returns {Object} User data and JWT token
   */
  async loginUser(email, password) {
    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      throw new Error('Invalid email or password');
    }

    // Check if user is active
    if (!user.isActive) {
      throw new Error('User account is inactive');
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      logger.warn('Failed login attempt', {
        userId: user.userId,
        email: email.toLowerCase()
      });
      throw new Error('Invalid email or password');
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate JWT token
    const token = this.generateToken(user.toJSON());

    // Create session
    const sessionId = await this.createSession(user.userId, token);

    logger.info('User logged in', {
      userId: user.userId,
      email: email.toLowerCase(),
      sessionId
    });

    // Return user data and token
    return {
      user: user.toJSON(),
      token,
      sessionId
    };
  }

  /**
   * Logout user
   * @param {String} sessionId - Session ID
   * @returns {Boolean} Success or not
   */
  async logoutUser(sessionId) {
    const session = await Session.findOneAndDelete({ sessionId });
    if (!session) {
      return false;
    }

    logger.info('User logged out', {
      userId: session.userId,
      sessionId
    });

    return true;
  }

  /**
   * Logout all sessions for a user
   * @param {String} userId - User ID
   * @returns {Number} Number of sessions logged out
   */
  async logoutAllSessions(userId) {
    const result = await Session.deleteMany({ userId });
    const loggedOut = result.deletedCount || 0;

    if (loggedOut > 0) {
      logger.info('All user sessions logged out', {
        userId,
        loggedOut
      });
    }

    return loggedOut;
  }

  /**
   * Generate JWT token
   * @param {Object} userData - User data
   * @returns {String} JWT token
   */
  generateToken(userData) {
    const payload = {
      userId: userData.userId,
      email: userData.email,
      role: userData.role,
      iat: Math.floor(Date.now() / 1000)
    };

    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn
    });
  }

  /**
   * Verify JWT token
   * @param {String} token - JWT token
   * @returns {Object|null} Decoded token or null if invalid
   */
  verifyToken(token) {
    try {
      const decoded = jwt.verify(token, this.jwtSecret);
      return decoded;
    } catch (error) {
      logger.warn('Invalid JWT token', { error: error.message });
      return null;
    }
  }

  /**
   * Create session
   * @param {String} userId - User ID
   * @param {String} token - JWT token
   * @returns {String} Session ID
   */
  async createSession(userId, token) {
    const sessionId = crypto.randomBytes(32).toString('hex');
    
    // Calculate expiration date from JWT
    const decoded = jwt.decode(token);
    const expiresAt = decoded && decoded.exp 
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // Default 7 days

    const sessionData = {
      sessionId,
      userId,
      token,
      expiresAt,
      createdAt: new Date(),
      lastActivity: new Date(),
      metadata: {}
    };

    const session = new Session(sessionData);
    await session.save();

    return sessionId;
  }

  /**
   * Get session by ID
   * @param {String} sessionId - Session ID
   * @returns {Object|null} Session data or null if not found
   */
  async getSession(sessionId) {
    const session = await Session.findOne({ sessionId });
    if (!session) {
      return null;
    }

    // Check if expired
    if (session.expiresAt && new Date() > session.expiresAt) {
      await Session.deleteOne({ sessionId });
      return null;
    }

    return session.toObject();
  }

  /**
   * Update session last access
   * @param {String} sessionId - Session ID
   * @returns {Boolean} Success or not
   */
  async updateSessionAccess(sessionId) {
    const session = await Session.findOne({ sessionId });
    if (!session) {
      return false;
    }

    session.lastActivity = new Date();
    await session.save();

    return true;
  }

  /**
   * Get user by ID
   * @param {String} userId - User ID
   * @returns {Object|null} User data (without password) or null if not found
   */
  async getUser(userId) {
    const user = await User.findOne({ userId });
    if (!user) {
      return null;
    }

    return user.toJSON();
  }

  /**
   * Get user by email
   * @param {String} email - User email
   * @returns {Object|null} User data (without password) or null if not found
   */
  async getUserByEmail(email) {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return null;
    }

    return user.toJSON();
  }

  /**
   * Update user password
   * @param {String} userId - User ID
   * @param {String} oldPassword - Old password
   * @param {String} newPassword - New password
   * @returns {Boolean} Success or not
   */
  async updatePassword(userId, oldPassword, newPassword) {
    const user = await User.findOne({ userId });
    if (!user) {
      throw new Error('User not found');
    }

    // Verify old password
    const passwordMatch = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!passwordMatch) {
      throw new Error('Invalid old password');
    }

    // Validate new password
    if (!newPassword || newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long');
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, this.saltRounds);
    user.passwordHash = hashedPassword;
    await user.save();

    // Logout all sessions for security
    await this.logoutAllSessions(userId);

    logger.info('User password updated', { userId });

    return true;
  }

  /**
   * Update user metadata
   * @param {String} userId - User ID
   * @param {Object} updates - Updates to apply
   * @returns {Object|null} Updated user data or null if not found
   */
  async updateUser(userId, updates = {}) {
    const user = await User.findOne({ userId });
    if (!user) {
      return null;
    }

    // Allowed fields to update
    const allowedFields = ['metadata', 'role', 'isActive', 'isVerified', 'facebook'];
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        if (field === 'facebook' && typeof updates[field] === 'object') {
          // Merge Facebook data instead of replacing
          user[field] = { ...user[field].toObject(), ...updates[field] };
        } else {
          user[field] = updates[field];
        }
      }
    }

    await user.save();

    logger.info('User updated', { userId, updates });

    return user.toJSON();
  }

  /**
   * Delete user
   * @param {String} userId - User ID
   * @returns {Boolean} Success or not
   */
  async deleteUser(userId) {
    const user = await User.findOne({ userId });
    if (!user) {
      return false;
    }

    // Logout all sessions
    await this.logoutAllSessions(userId);

    // Delete user
    await User.deleteOne({ userId });

    logger.info('User deleted', { userId });

    return true;
  }

  /**
   * List all users (without passwords)
   * @returns {Array} Array of user summaries
   */
  async listUsers() {
    const users = await User.find({}).sort({ createdAt: -1 });
    return users.map(user => user.toJSON());
  }

  /**
   * Get user statistics
   * @returns {Object} Statistics
   */
  async getStats() {
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const verifiedUsers = await User.countDocuments({ isVerified: true });
    const totalSessions = await Session.countDocuments();
    
    const byRole = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      }
    ]);

    const roleStats = {
      user: 0,
      admin: 0
    };

    byRole.forEach(item => {
      roleStats[item._id] = item.count;
    });

    return {
      totalUsers,
      activeUsers,
      verifiedUsers,
      totalSessions,
      byRole: roleStats
    };
  }

  /**
   * Validate email format
   * @param {String} email - Email address
   * @returns {Boolean} Valid or not
   */
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Cleanup expired sessions
   * @returns {Number} Number of sessions cleaned up
   */
  async cleanupExpiredSessions() {
    const now = new Date();
    const result = await Session.deleteMany({ expiresAt: { $lt: now } });
    const cleaned = result.deletedCount || 0;

    if (cleaned > 0) {
      logger.info('Expired sessions cleaned up', { cleaned });
    }

    return cleaned;
  }
}

// Singleton instance
const userManager = new UserManager();

// Initialize default admin account if not exists
async function initializeDefaultAdmin() {
  // Wait for database connection
  const databaseService = require('../services/database');
  if (!databaseService.getStatus()) {
    logger.warn('Database not connected, skipping admin initialization');
    return;
  }

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123456';
  
  try {
    // Check if admin already exists
    const existingAdmin = await userManager.getUserByEmail(adminEmail);
    if (existingAdmin) {
      logger.info('Default admin account already exists', { email: adminEmail });
      return;
    }
    
    // Create default admin account
    const admin = await userManager.registerUser(adminEmail, adminPassword, {
      role: 'admin',
      metadata: {
        isDefaultAdmin: true
      }
    });
    
    logger.info('Default admin account created', {
      email: adminEmail,
      userId: admin.userId,
      role: admin.role
    });
    
    logger.warn('⚠️  Default admin credentials:', {
      email: adminEmail,
      password: adminPassword,
      message: 'Please change the default password after first login!'
    });
  } catch (error) {
    logger.error('Error creating default admin account', error);
  }
}

// Cleanup expired sessions every hour
setInterval(async () => {
  try {
    await userManager.cleanupExpiredSessions();
  } catch (error) {
    logger.error('Error cleaning up expired sessions', error);
  }
}, 60 * 60 * 1000); // 1 hour

module.exports = userManager;
module.exports.initializeDefaultAdmin = initializeDefaultAdmin;
