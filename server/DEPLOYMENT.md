# Deployment Guide

## ไฟล์ที่ต้องอัพขึ้น Server

### 1. ไฟล์หลัก (Required)
- `package.json` - Dependencies
- `server.js` - Main server file
- `.env` - Environment variables (ต้องสร้างเองบน server)

### 2. โฟลเดอร์ (Required)
- `config/` - Configuration files
  - `config.js`
- `services/` - Business logic
  - `facebookService.js`
- `utils/` - Utility functions
  - `dateUtils.js`
- `routes/` - API routes (ว่างไว้ - จะเพิ่มทีหลัง)
- `middleware/` - Express middleware (ว่างไว้ - จะเพิ่มทีหลัง)

### 3. ไฟล์อื่นๆ (Optional)
- `README.md` - Documentation
- `.gitignore` - Git ignore rules
- `env.example` - Environment variables template

## ขั้นตอนการ Deploy

### 1. อัพไฟล์ขึ้น Server
```bash
# อัพทั้งหมดในโฟลเดอร์ server/
scp -r server/* user@your-server:/path/to/app/
```

### 2. บน Server - ติดตั้ง Dependencies
```bash
cd /path/to/app
npm install
```

### 3. สร้างไฟล์ .env
```bash
cp env.example .env
# แก้ไข .env และใส่ Facebook API credentials
nano .env
```

### 4. เริ่ม Server
```bash
# Development
npm run dev

# Production (ใช้ PM2)
npm install -g pm2
pm2 start server.js --name fb-ads-dashboard
```

## Environment Variables ที่ต้องตั้งค่า

```env
# Facebook API Configuration
FACEBOOK_GRAPH_VERSION=v22.0
FACEBOOK_ACCESS_TOKEN=your_access_token_here
FACEBOOK_AD_ACCOUNT_ID=your_ad_account_id_here

# Server Configuration
PORT=3000
NODE_ENV=production

# Cache Configuration
CACHE_TIME=300
LIMIT=500
```

## ไฟล์ที่ต้องอัพ (Checklist)

### Required Files
- [x] package.json
- [x] server.js
- [x] config/config.js
- [x] services/facebookService.js
- [x] utils/dateUtils.js
- [ ] .env (สร้างบน server)

### Optional Files
- [ ] README.md
- [ ] .gitignore
- [ ] env.example

### Empty Folders (จะเพิ่มทีหลัง)
- [ ] routes/
- [ ] middleware/

## หมายเหตุ

- **ไฟล์ .env ต้องสร้างบน server** (ไม่ควรอัพไฟล์ .env ขึ้น git)
- **ติดตั้ง dependencies** บน server ด้วย `npm install`
- **Port 3000** เป็น default (สามารถเปลี่ยนได้ใน .env)

