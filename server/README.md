# Facebook Ads Dashboard API Server

A production-ready Node.js/Express server for fetching and processing Facebook Ads data with comprehensive monitoring, caching, and security features.

## Features

- ✅ **Facebook Graph API Integration** - Fetch ads, audience, and targeting data
- ✅ **Performance Optimization** - Intelligent caching, request batching, parallel processing
- ✅ **Security** - Input validation, API key management, CORS configuration, rate limiting
- ✅ **Monitoring** - Health checks, performance metrics, error tracking
- ✅ **Production Ready** - Error handling, logging, environment validation

## Quick Start

See [START.md](./START.md) for detailed setup instructions.

```bash
# Install dependencies
npm install

# Setup environment
cp env.example .env
# Edit .env with your Facebook API credentials

# Start server
npm run dev  # Development mode
npm start    # Production mode
```

## Documentation

### Development
- **[API Documentation](./docs/API.md)** - Complete API reference with examples
- **[Deployment Guide](./docs/DEPLOYMENT.md)** - Production deployment instructions
- **[Troubleshooting Guide](./docs/TROUBLESHOOTING.md)** - Common issues and solutions
- **[Quick Start](./QUICK_START.md)** - Quick setup guide
- **[Setup Local](./SETUP_LOCAL.md)** - Local development setup

### Production Deployment
- **[PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md)** - Production deployment checklist
- **[PRODUCTION_README.md](./PRODUCTION_README.md)** - Production deployment guide
- **[DEPLOYMENT_SUMMARY.md](./DEPLOYMENT_SUMMARY.md)** - Quick deployment summary
- **[env.production.example](./env.production.example)** - Production environment variables template

## API Endpoints

- `GET /` - API information
- `GET /api/health` - Health check with metrics
- `GET /api/ads` - Get Facebook Ads report
- `GET /api/audience` - Get audience breakdown
- `GET /api/audience/detailed-targeting` - Get detailed targeting data
- `GET /api/metrics` - Get performance metrics
- `GET /api/metrics/errors` - Get error metrics

See [API Documentation](./docs/API.md) for detailed endpoint documentation.

## Project Structure

```
server/
├── config/          # Configuration files
├── routes/          # API routes
├── services/        # Business logic
│   ├── facebookService.js      # Facebook API integration
│   ├── dataProcessingService.js # Data parsing
│   ├── targetingService.js     # Targeting processing
│   └── cacheService.js         # Cache management
├── middleware/      # Express middleware
│   ├── logger.js    # Request logging
│   ├── validator.js # Input validation
│   └── apiKeyAuth.js # API key authentication
├── utils/          # Utility functions
│   ├── logger.js    # Logging utility
│   ├── metrics.js   # Performance metrics
│   ├── dateUtils.js # Date utilities
│   └── validateEnv.js # Environment validation
├── docs/           # Documentation
│   ├── API.md       # API documentation
│   ├── DEPLOYMENT.md # Deployment guide
│   └── TROUBLESHOOTING.md # Troubleshooting guide
└── server.js       # Main server file
```

## Environment Variables

See [env.example](./env.example) for all available environment variables.

**Required:**
- `FACEBOOK_ACCESS_TOKEN` - Facebook Graph API access token
- `FACEBOOK_AD_ACCOUNT_ID` - Facebook Ad Account ID

**Optional:**
- `PORT` - Server port (default: 3000)
- `NODE_ENV` - Environment (development/production)
- `CACHE_TIME` - Cache duration in seconds (default: 300)
- `CACHE_MAX_SIZE` - Maximum cache entries (default: 1000)
- `API_KEY` - API key for authentication (optional)
- `ALLOWED_ORIGINS` - Allowed CORS origins (production)

## Development

### Phase 1: Frontend + Basic Backend ✅
- Facebook API integration
- Data processing services
- Basic API endpoints
- Frontend integration

### Phase 2: Production Improvements ✅
- **Phase 2.1**: Error handling, logging, environment validation
- **Phase 2.2**: Performance optimization (caching, rate limiting, batching)
- **Phase 2.3**: Security enhancements (validation, API keys, CORS)
- **Phase 2.4**: Monitoring & health checks (metrics, error tracking)
- **Phase 2.5**: Documentation (API docs, deployment guide, troubleshooting)

### Phase 3: License System (Future)
- License management
- User authentication
- Subscription management

## License

Copyright © 2025. All rights reserved.
