require('dotenv').config();

module.exports = {
  // Facebook API Configuration
  facebook: {
    graphVersion: process.env.FACEBOOK_GRAPH_VERSION || 'v22.0',
    accessToken: process.env.FACEBOOK_ACCESS_TOKEN || '',
    adAccountId: process.env.FACEBOOK_AD_ACCOUNT_ID || ''
  },

  // Server Configuration
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development'
  },

  // Cache Configuration
  cache: {
    time: parseInt(process.env.CACHE_TIME) || 300, // 5 minutes
    limit: parseInt(process.env.LIMIT) || 500,
    maxSize: parseInt(process.env.CACHE_MAX_SIZE) || 1000 // Maximum cache entries
  },

  // CORS Configuration
  cors: {
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true
  }
};

