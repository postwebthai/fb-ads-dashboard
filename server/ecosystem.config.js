/**
 * PM2 Ecosystem Configuration
 * Production deployment configuration
 */

module.exports = {
  apps: [{
    name: 'fb-ads-dashboard',
    script: './server.js',
    instances: 1, // For production, use 'max' for cluster mode or specific number
    exec_mode: 'fork', // 'fork' or 'cluster'
    env: {
      NODE_ENV: 'development',
      PORT: 3000
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    // Logging
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_file: './logs/pm2-combined.log',
    time: true,
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    
    // Auto restart
    autorestart: true,
    watch: false, // Set to true for development, false for production
    max_memory_restart: '1G', // Restart if memory exceeds 1GB
    
    // Advanced settings
    min_uptime: '10s', // Minimum uptime to consider app as stable
    max_restarts: 10, // Maximum number of restarts
    restart_delay: 4000, // Delay between restarts
    
    // Cluster mode settings (if using cluster mode)
    // instances: 'max', // Use all available CPUs
    // exec_mode: 'cluster',
    
    // Environment variables (will be overridden by .env file)
    env_file: '.env'
  }]
};

