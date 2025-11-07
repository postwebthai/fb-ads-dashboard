/**
 * Database Connection Service
 * Manages MongoDB connection using Mongoose
 */

const mongoose = require('mongoose');
const logger = require('../utils/logger');

class DatabaseService {
  constructor() {
    this.isConnected = false;
    this.connection = null;
  }

  /**
   * Connect to MongoDB
   * @returns {Promise<void>}
   */
  async connect() {
    if (this.isConnected) {
      logger.info('Database already connected');
      return;
    }

    try {
      // Get MongoDB connection string from environment
      const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/fb-ads-dashboard';
      const dbName = process.env.MONGODB_DB_NAME || 'fb-ads-dashboard';

      // Build connection string if only URI is provided
      let connectionString = mongoUri;
      if (!mongoUri.includes('mongodb://') && !mongoUri.includes('mongodb+srv://')) {
        // If only host is provided, construct full URI
        connectionString = `mongodb://${mongoUri}/${dbName}`;
      }

      // Connection options
      const options = {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        maxPoolSize: 10, // Maintain up to 10 socket connections
        serverSelectionTimeoutMS: 5000, // Keep trying to send operations for 5 seconds
        socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
      };

      // Connect to MongoDB
      this.connection = await mongoose.connect(connectionString, options);
      this.isConnected = true;

      logger.info('Database connected successfully', {
        uri: connectionString.replace(/\/\/.*@/, '//***:***@'), // Hide credentials in logs
        dbName: this.connection.connection.name
      });

      // Handle connection events
      mongoose.connection.on('error', (error) => {
        logger.error('Database connection error:', error);
        this.isConnected = false;
      });

      mongoose.connection.on('disconnected', () => {
        logger.warn('Database disconnected');
        this.isConnected = false;
      });

      mongoose.connection.on('reconnected', () => {
        logger.info('Database reconnected');
        this.isConnected = true;
      });

    } catch (error) {
      logger.error('Failed to connect to database:', error);
      this.isConnected = false;
      throw error;
    }
  }

  /**
   * Disconnect from MongoDB
   * @returns {Promise<void>}
   */
  async disconnect() {
    if (!this.isConnected) {
      logger.info('Database already disconnected');
      return;
    }

    try {
      await mongoose.disconnect();
      this.isConnected = false;
      logger.info('Database disconnected successfully');
    } catch (error) {
      logger.error('Error disconnecting from database:', error);
      throw error;
    }
  }

  /**
   * Get connection status
   * @returns {Boolean}
   */
  getStatus() {
    return this.isConnected && mongoose.connection.readyState === 1;
  }

  /**
   * Get connection info
   * @returns {Object}
   */
  getConnectionInfo() {
    if (!this.isConnected) {
      return { connected: false };
    }

    return {
      connected: true,
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      name: mongoose.connection.name,
      readyState: mongoose.connection.readyState
    };
  }
}

// Create singleton instance
const databaseService = new DatabaseService();

module.exports = databaseService;

