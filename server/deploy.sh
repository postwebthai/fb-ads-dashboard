#!/bin/bash

# Production Deployment Script
# Usage: ./deploy.sh [production|staging]

set -e  # Exit on error

ENVIRONMENT=${1:-production}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "🚀 Starting deployment for $ENVIRONMENT environment..."
echo ""

# Check if .env file exists
if [ ! -f .env ]; then
    echo "❌ Error: .env file not found!"
    echo "📝 Please copy env.production.example to .env and fill in your values"
    exit 1
fi

# Check if NODE_ENV is set correctly
if grep -q "NODE_ENV=$ENVIRONMENT" .env || [ "$ENVIRONMENT" = "production" ] && grep -q "NODE_ENV=production" .env; then
    echo "✅ Environment configuration verified"
else
    echo "⚠️  Warning: NODE_ENV in .env may not match deployment environment"
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install --production

# Check if PM2 is installed
if command -v pm2 &> /dev/null; then
    echo "✅ PM2 is installed"
    
    # Stop existing process if running
    if pm2 list | grep -q "fb-ads-dashboard"; then
        echo "🛑 Stopping existing server..."
        pm2 stop fb-ads-dashboard || true
        pm2 delete fb-ads-dashboard || true
    fi
    
    # Start server with PM2
    echo "▶️  Starting server with PM2..."
    pm2 start server.js --name "fb-ads-dashboard" --env production
    
    # Save PM2 configuration
    pm2 save
    
    echo "✅ Server started with PM2"
    echo ""
    echo "📊 Server Status:"
    pm2 status
    
    echo ""
    echo "📝 Useful commands:"
    echo "  pm2 logs fb-ads-dashboard    # View logs"
    echo "  pm2 monit                    # Monitor server"
    echo "  pm2 restart fb-ads-dashboard # Restart server"
    echo "  pm2 stop fb-ads-dashboard     # Stop server"
else
    echo "⚠️  PM2 is not installed. Installing PM2..."
    npm install -g pm2
    
    # Start server with PM2
    echo "▶️  Starting server with PM2..."
    pm2 start server.js --name "fb-ads-dashboard" --env production
    pm2 save
    
    echo "✅ Server started with PM2"
fi

echo ""
echo "✅ Deployment completed!"
echo ""
echo "🔍 Next steps:"
echo "  1. Check server status: pm2 status"
echo "  2. Check logs: pm2 logs fb-ads-dashboard"
echo "  3. Test health endpoint: curl http://localhost:3000/api/health"
echo "  4. Setup PM2 startup: pm2 startup"
echo ""

