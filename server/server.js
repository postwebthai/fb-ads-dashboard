const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const config = require('./config/config');
const logger = require('./utils/logger');
const requestLogger = require('./middleware/logger');
const { validateEnvironment } = require('./utils/validateEnv');
const databaseService = require('./services/database');
const { initializeDefaultAdmin } = require('./utils/userManager');

// Validate environment variables on startup (skip in test mode)
if (process.env.NODE_ENV !== 'test') {
  try {
    validateEnvironment();
  } catch (error) {
    logger.error('Environment validation failed:', error);
    process.exit(1);
  }
}

const app = express();

// Request Logging Middleware (before other middleware)
app.use(requestLogger);

// Security Middleware - Enhanced security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://graph.facebook.com"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  permissionsPolicy: {
    features: {
      geolocation: ["'none'"],
      microphone: ["'none'"],
      camera: ["'none'"],
    },
  },
}));

// CORS Middleware - Enhanced security
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    // In production, restrict to specific origins
    if (config.server.env === 'production') {
      const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean);
      if (allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) {
        logger.warn('CORS blocked origin', { origin });
        return callback(new Error('Not allowed by CORS'));
      }
    }
    
    callback(null, true);
  },
  credentials: config.cors.credentials,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  maxAge: 86400 // 24 hours
};

app.use(cors(corsOptions));

// Compression Middleware - Optimized for JSON responses
app.use(compression({
  filter: (req, res) => {
    // Compress all responses
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  level: 6, // Balance between compression ratio and CPU usage (0-9, default 6)
  threshold: 1024, // Only compress responses larger than 1KB
  memLevel: 8 // Memory level for compression (1-9, default 8)
}));

// Body Parser Middleware
app.use(express.json({ limit: '10mb' })); // Limit body size
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Input Sanitization Middleware (apply after body parser)
const { sanitizeBody, sanitizeHeaders } = require('./middleware/validator');
app.use(sanitizeHeaders); // Sanitize headers first
app.use(sanitizeBody); // Then sanitize body

// Rate Limiting - General API limit
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    error: {
      message: 'Too many requests from this IP, please try again later.',
      status: 429,
      retryAfter: '15 minutes'
    }
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false // Disable the `X-RateLimit-*` headers
});

// Rate Limiting - Strict limit for data-heavy endpoints
const dataLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // limit each IP to 50 requests per windowMs for data-heavy endpoints
  message: {
    error: {
      message: 'Too many data requests from this IP, please try again later.',
      status: 429,
      retryAfter: '15 minutes'
    }
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Apply general API rate limiting
app.use('/api/', apiLimiter);

// Serve static files (index.html, admin.html, etc.)
app.use(express.static(path.join(__dirname)));

// Routes
app.get('/', (req, res) => {
  // Serve index.html for root path
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/api/health', (req, res) => {
  const cacheService = require('./services/cacheService');
  const metrics = require('./utils/metrics');
  
  const memoryUsage = process.memoryUsage();
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: {
      seconds: process.uptime(),
      formatted: metrics.formatUptime(process.uptime() * 1000)
    },
    environment: process.env.NODE_ENV || 'development',
    memory: {
      used: Math.round(memoryUsage.heapUsed / 1024 / 1024) + ' MB',
      total: Math.round(memoryUsage.heapTotal / 1024 / 1024) + ' MB',
      external: Math.round(memoryUsage.external / 1024 / 1024) + ' MB',
      rss: Math.round(memoryUsage.rss / 1024 / 1024) + ' MB',
      percentage: ((memoryUsage.heapUsed / memoryUsage.heapTotal) * 100).toFixed(2) + '%'
    },
    database: databaseService.getConnectionInfo(),
    cache: cacheService.getStats(),
    metrics: metrics.getSummary()
  };

  // Check database connection
  if (!databaseService.getStatus()) {
    health.status = 'degraded';
    health.warning = 'Database connection failed';
  }

  // Check if required environment variables are set
  const hasRequiredEnv = process.env.FACEBOOK_ACCESS_TOKEN && process.env.FACEBOOK_AD_ACCOUNT_ID;
  if (!hasRequiredEnv) {
    health.status = 'degraded';
    health.warning = 'Some required environment variables are missing';
  }

  // Check memory usage (warning if > 80%)
  const memoryPercentage = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;
  if (memoryPercentage > 80) {
    health.status = 'degraded';
    health.warning = `High memory usage: ${memoryPercentage.toFixed(2)}%`;
  }

  res.json(health);
});

// Favicon route (to prevent 404 errors)
app.get('/favicon.ico', (req, res) => {
  res.status(204).end();
});

// API Key Authentication (optional - can be enabled per route)
// const { optionalAPIKey } = require('./middleware/apiKeyAuth');
// app.use('/api/', optionalAPIKey);

// API Routes
app.use('/api/ads', require('./routes/ads'));
app.use('/api/audience', require('./routes/audience'));
app.use('/api/metrics', require('./routes/metrics'));
app.use('/api/cache', require('./routes/cache'));
app.use('/api/api-keys', require('./routes/apiKeys'));
app.use('/api/rate-limits', require('./routes/rateLimits'));
app.use('/api/security', require('./routes/security'));
app.use('/api/licenses', require('./routes/licenses'));
app.use('/api/users', require('./routes/users'));
app.use('/api/subscriptions', require('./routes/subscriptions'));
app.use('/api/facebook', require('./routes/facebook'));

// Error Handling Middleware
app.use((err, req, res, next) => {
  // Record error metrics
  const metrics = require('./utils/metrics');
  const endpoint = req.route ? req.route.path : req.path;
  metrics.recordError(err, endpoint, req.method);

  // Log error with full details
  logger.error('Unhandled error:', err, {
    method: req.method,
    url: req.url,
    query: req.query,
    body: req.body,
    ip: req.ip || req.connection.remoteAddress
  });

  // Don't leak error details in production
  const isDevelopment = process.env.NODE_ENV === 'development';
  const errorMessage = isDevelopment ? err.message : 'Internal Server Error';
  const errorStack = isDevelopment ? err.stack : undefined;

  res.status(err.status || 500).json({
    error: {
      message: errorMessage,
      status: err.status || 500,
      ...(errorStack && { stack: errorStack }),
      ...(err.response?.data && { details: err.response.data })
    }
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    error: {
      message: 'Route not found',
      status: 404
    }
  });
});

// Start Server (skip in test mode)
if (process.env.NODE_ENV !== 'test') {
  // Connect to database before starting server
  databaseService.connect()
    .then(async () => {
      logger.info('Database connected, initializing default admin...');
      
      // Initialize default admin account
      try {
        await initializeDefaultAdmin();
      } catch (error) {
        logger.error('Error initializing default admin', error);
      }
      
      // Start server
      const PORT = config.server.port;
      app.listen(PORT, () => {
        logger.success('Server started successfully', {
          port: PORT,
          environment: config.server.env,
          apiUrl: `http://localhost:${PORT}/api`,
          healthCheck: `http://localhost:${PORT}/api/health`,
          database: 'connected'
        });
      });
    })
    .catch((error) => {
      logger.error('Failed to connect to database', error);
      logger.error('Server will not start without database connection');
      process.exit(1);
    });
}

module.exports = app;

