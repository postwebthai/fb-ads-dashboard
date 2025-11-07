# 🚀 Production Deployment Checklist

## ✅ Pre-Deployment Checklist

### 1. Environment Variables
- [ ] ตั้งค่า `NODE_ENV=production`
- [ ] ตั้งค่า `FACEBOOK_APP_ID` (สำหรับ Facebook OAuth)
- [ ] ตั้งค่า `FACEBOOK_APP_SECRET` (สำหรับ Facebook OAuth)
- [ ] ตั้งค่า `FACEBOOK_REDIRECT_URI` (Production URL)
- [ ] ตั้งค่า `JWT_SECRET` (สำหรับ JWT token signing)
- [ ] ตั้งค่า `ALLOWED_ORIGINS` (Production domains)
- [ ] ตั้งค่า `API_KEY` (ถ้าใช้ API key authentication)
- [ ] ตั้งค่า `ADMIN_EMAIL` และ `ADMIN_PASSWORD` (เปลี่ยนจาก default)

### 2. Security
- [ ] เปลี่ยน default admin password
- [ ] ตั้งค่า strong JWT_SECRET
- [ ] ตั้งค่า strong API_KEY (ถ้าใช้)
- [ ] ตรวจสอบ CORS settings (ALLOWED_ORIGINS)
- [ ] ตรวจสอบ security headers (Helmet.js)
- [ ] ตรวจสอบ rate limiting settings
- [ ] ตรวจสอบ input sanitization

### 3. Server Configuration
- [ ] ตั้งค่า PORT (default: 3000)
- [ ] ตั้งค่า CACHE_TIME (production: 300-600 seconds)
- [ ] ตั้งค่า CACHE_MAX_SIZE (production: 1000-5000)
- [ ] ตั้งค่า rate limiting (production: 50-100 requests/15min)

### 4. Facebook OAuth Configuration
- [ ] สร้าง Facebook App (ถ้ายังไม่มี)
- [ ] เพิ่ม Facebook Login product
- [ ] ตั้งค่า OAuth Redirect URI ใน Facebook App
- [ ] ตั้งค่า `FACEBOOK_APP_ID` ใน .env
- [ ] ตั้งค่า `FACEBOOK_APP_SECRET` ใน .env
- [ ] ตั้งค่า `FACEBOOK_REDIRECT_URI` ใน .env (Production URL)

### 5. Database (Optional - ถ้าต้องการ)
- [ ] ติดตั้ง Database (MongoDB/PostgreSQL)
- [ ] ตั้งค่า Database connection
- [ ] สร้าง Database schema
- [ ] ตั้งค่า Database backup

### 6. SSL/HTTPS
- [ ] ติดตั้ง SSL Certificate (Let's Encrypt)
- [ ] ตั้งค่า Nginx reverse proxy
- [ ] ตั้งค่า HTTPS redirect
- [ ] ตรวจสอบ SSL certificate expiration

### 7. Monitoring
- [ ] ตั้งค่า PM2 monitoring
- [ ] ตั้งค่า health check endpoint
- [ ] ตั้งค่า error logging
- [ ] ตั้งค่า uptime monitoring

### 8. Backup
- [ ] ตั้งค่า backup strategy
- [ ] ตั้งค่า backup schedule
- [ ] ทดสอบ restore process

---

## 📋 Deployment Steps

### Step 1: Server Setup
```bash
# 1. Clone repository
git clone <repository-url>
cd DashBoard/server

# 2. Install dependencies
npm install --production

# 3. Copy environment file
cp env.example .env

# 4. Edit .env with production values
nano .env
```

### Step 2: Environment Variables
แก้ไข `.env` file:
```env
NODE_ENV=production
PORT=3000

# Facebook OAuth
FACEBOOK_APP_ID=your_production_app_id
FACEBOOK_APP_SECRET=your_production_app_secret
FACEBOOK_REDIRECT_URI=https://yourdomain.com/api/facebook/callback

# Security
JWT_SECRET=your_strong_jwt_secret_here
API_KEY=your_secure_api_key_here
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# Admin
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=your_strong_password_here
```

### Step 3: Start Server

**Option 1: PM2 (Recommended)**
```bash
# Install PM2
npm install -g pm2

# Start server
pm2 start server.js --name "fb-ads-dashboard"

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
```

**Option 2: systemd**
```bash
# Create service file
sudo nano /etc/systemd/system/fb-ads-dashboard.service

# Enable and start service
sudo systemctl enable fb-ads-dashboard
sudo systemctl start fb-ads-dashboard
```

**Option 3: Docker**
```bash
# Build image
docker build -t fb-ads-dashboard .

# Run container
docker run -d \
  -p 3000:3000 \
  --env-file .env \
  --name fb-ads-dashboard \
  fb-ads-dashboard
```

### Step 4: Nginx Reverse Proxy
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
    
    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    
    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    
    # Proxy to Node.js server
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
}
```

### Step 5: SSL Certificate
```bash
# Install Certbot
sudo apt-get install certbot python3-certbot-nginx

# Get certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Auto-renewal
sudo certbot renew --dry-run
```

---

## 🔒 Security Checklist

- [ ] เปลี่ยน default admin password
- [ ] ตั้งค่า strong JWT_SECRET (min 64 characters)
- [ ] ตั้งค่า strong API_KEY (ถ้าใช้)
- [ ] ตรวจสอบ CORS settings (เฉพาะ production domains)
- [ ] ตรวจสอบ rate limiting (ป้องกัน DDoS)
- [ ] ตรวจสอบ input sanitization
- [ ] ตรวจสอบ security headers (Helmet.js)
- [ ] ตรวจสอบ environment variables (ไม่ commit .env)
- [ ] ตรวจสอบ SSL certificate
- [ ] ตรวจสอบ firewall settings

---

## 📊 Performance Checklist

- [ ] ตั้งค่า CACHE_TIME (300-600 seconds)
- [ ] ตั้งค่า CACHE_MAX_SIZE (1000-5000)
- [ ] ตั้งค่า rate limiting (50-100 requests/15min)
- [ ] ตรวจสอบ compression (Gzip)
- [ ] ตรวจสอบ response time
- [ ] ตรวจสอบ memory usage
- [ ] ตรวจสอบ CPU usage

---

## 🧪 Testing Checklist

- [ ] ทดสอบ API endpoints
- [ ] ทดสอบ Facebook OAuth flow
- [ ] ทดสอบ user authentication
- [ ] ทดสอบ admin dashboard
- [ ] ทดสอบ error handling
- [ ] ทดสอบ rate limiting
- [ ] ทดสอบ health check endpoint

---

## 📝 Post-Deployment Checklist

- [ ] ตรวจสอบ server status (PM2/systemd)
- [ ] ตรวจสอบ health check endpoint
- [ ] ตรวจสอบ logs (error logs)
- [ ] ตรวจสอบ SSL certificate
- [ ] ตรวจสอบ uptime monitoring
- [ ] ตรวจสอบ backup schedule
- [ ] ตรวจสอบ performance metrics

---

## 🐛 Troubleshooting

### Server ไม่ทำงาน
```bash
# ตรวจสอบ logs
pm2 logs fb-ads-dashboard
# หรือ
sudo journalctl -u fb-ads-dashboard -f
```

### SSL Certificate Error
```bash
# ตรวจสอบ certificate
sudo certbot certificates

# Renew certificate
sudo certbot renew
```

### Database Connection Error (ถ้าใช้)
```bash
# ตรวจสอบ database connection
# ตรวจสอบ database credentials
# ตรวจสอบ database server status
```

---

## 📞 Support

ถ้ามีปัญหา:
1. ตรวจสอบ logs
2. ตรวจสอบ health check endpoint
3. ตรวจสอบ environment variables
4. ตรวจสอบ documentation

