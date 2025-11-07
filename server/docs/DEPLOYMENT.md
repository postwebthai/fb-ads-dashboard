# Deployment Guide

## Prerequisites

- Node.js 16.x or higher
- npm or yarn
- Facebook App with Ads API access
- Facebook Access Token with `ads_read` permission
- Facebook Ad Account ID

---

## Production Deployment

### 1. Server Setup

#### 1.1. Install Dependencies

```bash
cd server
npm install --production
```

#### 1.2. Environment Variables

Create `.env` file:

```bash
cp env.example .env
```

Edit `.env`:

```env
# Facebook API Configuration
FACEBOOK_GRAPH_VERSION=v22.0
FACEBOOK_ACCESS_TOKEN=your_production_access_token
FACEBOOK_AD_ACCOUNT_ID=your_production_ad_account_id

# Server Configuration
PORT=3000
NODE_ENV=production

# Cache Configuration
CACHE_TIME=300
LIMIT=500
CACHE_MAX_SIZE=1000

# Security Configuration
API_KEY=your_secure_api_key_here
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

#### 1.3. Start Server

**Using PM2 (Recommended):**

```bash
# Install PM2 globally
npm install -g pm2

# Start server
pm2 start server.js --name "fb-ads-dashboard"

# Save PM2 configuration
pm2 save

# Setup PM2 to start on system boot
pm2 startup
```

**Using systemd (Linux):**

Create `/etc/systemd/system/fb-ads-dashboard.service`:

```ini
[Unit]
Description=Facebook Ads Dashboard API
After=network.target

[Service]
Type=simple
User=your-user
WorkingDirectory=/path/to/server
Environment=NODE_ENV=production
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Start service:

```bash
sudo systemctl enable fb-ads-dashboard
sudo systemctl start fb-ads-dashboard
```

**Using Docker:**

Create `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000

CMD ["node", "server.js"]
```

Build and run:

```bash
docker build -t fb-ads-dashboard .
docker run -d \
  -p 3000:3000 \
  --env-file .env \
  --name fb-ads-dashboard \
  fb-ads-dashboard
```

---

### 2. Reverse Proxy Setup (Nginx)

Create `/etc/nginx/sites-available/fb-ads-dashboard`:

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    ssl_certificate /path/to/certificate.crt;
    ssl_certificate_key /path/to/private.key;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/json application/javascript application/xml+rss;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
    
    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable site:

```bash
sudo ln -s /etc/nginx/sites-available/fb-ads-dashboard /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

### 3. SSL Certificate (Let's Encrypt)

```bash
# Install certbot
sudo apt-get install certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Auto-renewal (already configured by certbot)
sudo certbot renew --dry-run
```

---

### 4. Firewall Configuration

```bash
# Allow HTTP and HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Allow SSH (if needed)
sudo ufw allow 22/tcp

# Enable firewall
sudo ufw enable
```

---

### 5. Monitoring

#### 5.1. PM2 Monitoring

```bash
# View logs
pm2 logs fb-ads-dashboard

# Monitor
pm2 monit

# View metrics
pm2 status
```

#### 5.2. Health Check

Setup health check endpoint monitoring:

```bash
# Add to cron
*/5 * * * * curl -f http://localhost:3000/api/health || systemctl restart fb-ads-dashboard
```

---

### 6. Frontend Deployment

#### 6.1. Update API URL

Edit `index.html`:

```javascript
var API_BASE_URL = 'https://yourdomain.com/api';
```

#### 6.2. Deploy Frontend

**Option 1: Static Hosting (Netlify, Vercel, etc.)**

1. Upload `index.html` to static hosting service
2. Configure custom domain
3. Update API URL in `index.html`

**Option 2: Nginx Static Files**

Add to Nginx config:

```nginx
location / {
    root /var/www/fb-ads-dashboard;
    try_files $uri $uri/ /index.html;
}
```

---

## Security Checklist

- [ ] Use HTTPS (SSL/TLS)
- [ ] Set strong API key in `.env`
- [ ] Configure `ALLOWED_ORIGINS` in production
- [ ] Enable rate limiting
- [ ] Keep Node.js and dependencies updated
- [ ] Use environment variables for secrets
- [ ] Enable firewall
- [ ] Regular backups
- [ ] Monitor logs for suspicious activity
- [ ] Set up error alerting

---

## Performance Optimization

1. **Enable Caching**
   - Increase `CACHE_TIME` for production
   - Monitor cache hit rate

2. **Load Balancing** (if needed)
   - Use multiple server instances
   - Use PM2 cluster mode or load balancer

3. **Database** (future)
   - Consider Redis for cache
   - Consider database for persistent storage

4. **CDN**
   - Use CDN for static assets
   - Cache API responses at CDN level

---

## Backup Strategy

1. **Code Backup**
   - Use Git repository
   - Regular commits

2. **Configuration Backup**
   - Backup `.env` file (securely)
   - Backup PM2 configuration

3. **Logs Backup**
   - Archive old logs
   - Monitor log size

---

## Troubleshooting

See [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for common issues and solutions.

