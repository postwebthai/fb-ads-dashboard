# 🚀 Production Deployment Guide

## 📋 Quick Start

### 1. Prepare Environment

```bash
# Copy production environment template
cp env.production.example .env

# Edit .env with your production values
nano .env
```

### 2. Deploy with PM2 (Recommended)

```bash
# Run deployment script
./deploy.sh production

# Or manually with PM2
npm install --production
pm2 start ecosystem.config.js --env production
pm2 save
pm2 startup
```

### 3. Deploy with Docker

```bash
# Build image
docker build -t fb-ads-dashboard .

# Run container
docker run -d \
  -p 3000:3000 \
  --env-file .env \
  --name fb-ads-dashboard \
  --restart unless-stopped \
  fb-ads-dashboard
```

### 4. Deploy with Docker Compose

```bash
# Start services
docker-compose up -d

# View logs
docker-compose logs -f
```

### 5. Setup Nginx Reverse Proxy

```bash
# Copy Nginx config
sudo cp nginx.conf.example /etc/nginx/sites-available/fb-ads-dashboard

# Edit config with your domain
sudo nano /etc/nginx/sites-available/fb-ads-dashboard

# Enable site
sudo ln -s /etc/nginx/sites-available/fb-ads-dashboard /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

### 6. Setup SSL Certificate

```bash
# Install Certbot
sudo apt-get install certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Test auto-renewal
sudo certbot renew --dry-run
```

---

## 📝 Required Environment Variables

### Critical (Must Set)
- `NODE_ENV=production`
- `FACEBOOK_APP_ID` (for Facebook OAuth)
- `FACEBOOK_APP_SECRET` (for Facebook OAuth)
- `FACEBOOK_REDIRECT_URI` (Production URL)
- `JWT_SECRET` (strong random string, min 64 characters)
- `ALLOWED_ORIGINS` (production domains only)

### Important (Should Set)
- `ADMIN_EMAIL` (change from default)
- `ADMIN_PASSWORD` (change from default)
- `API_KEY` (if using API key authentication)

### Optional
- `FACEBOOK_ACCESS_TOKEN` (legacy, optional if using OAuth)
- `FACEBOOK_AD_ACCOUNT_ID` (legacy, optional if using OAuth)
- `CACHE_TIME` (default: 300)
- `CACHE_MAX_SIZE` (default: 1000)

---

## 🔒 Security Checklist

- [ ] Changed default admin password
- [ ] Set strong JWT_SECRET (min 64 characters)
- [ ] Set strong API_KEY (if using)
- [ ] Configured ALLOWED_ORIGINS (production domains only)
- [ ] SSL certificate installed and valid
- [ ] Firewall configured (ports 80, 443 only)
- [ ] Rate limiting enabled
- [ ] Security headers configured
- [ ] Environment variables secured (not in Git)
- [ ] Logs directory permissions set correctly

---

## 📊 Monitoring

### PM2 Monitoring

```bash
# View status
pm2 status

# View logs
pm2 logs fb-ads-dashboard

# Monitor resources
pm2 monit

# Restart
pm2 restart fb-ads-dashboard

# Stop
pm2 stop fb-ads-dashboard
```

### Health Check

```bash
# Check health endpoint
curl https://yourdomain.com/api/health

# Setup monitoring (cron)
*/5 * * * * curl -f https://yourdomain.com/api/health || pm2 restart fb-ads-dashboard
```

### Docker Monitoring

```bash
# View logs
docker logs fb-ads-dashboard

# View stats
docker stats fb-ads-dashboard

# Restart
docker restart fb-ads-dashboard
```

---

## 🔧 Maintenance

### Update Application

```bash
# Pull latest code
git pull

# Install dependencies
npm install --production

# Restart server
pm2 restart fb-ads-dashboard
# or
docker-compose restart
```

### Backup

```bash
# Backup .env file
cp .env .env.backup

# Backup logs (if needed)
tar -czf logs-backup-$(date +%Y%m%d).tar.gz logs/
```

### Logs

```bash
# PM2 logs
pm2 logs fb-ads-dashboard

# Docker logs
docker logs fb-ads-dashboard

# System logs (systemd)
sudo journalctl -u fb-ads-dashboard -f
```

---

## 🐛 Troubleshooting

### Server Not Starting

```bash
# Check logs
pm2 logs fb-ads-dashboard
# or
docker logs fb-ads-dashboard

# Check environment variables
cat .env

# Check port availability
netstat -tulpn | grep 3000
```

### SSL Certificate Issues

```bash
# Check certificate
sudo certbot certificates

# Renew certificate
sudo certbot renew

# Test renewal
sudo certbot renew --dry-run
```

### Nginx Issues

```bash
# Test configuration
sudo nginx -t

# Check error logs
sudo tail -f /var/log/nginx/error.log

# Reload Nginx
sudo systemctl reload nginx
```

---

## 📞 Support

For issues or questions:
1. Check logs first
2. Check health endpoint
3. Review documentation
4. Check GitHub issues (if applicable)

---

## 📚 Additional Resources

- [PRODUCTION_CHECKLIST.md](./PRODUCTION_CHECKLIST.md) - Detailed checklist
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) - Full deployment guide
- [docs/API.md](./docs/API.md) - API documentation
- [docs/TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md) - Troubleshooting guide

