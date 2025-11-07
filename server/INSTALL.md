# 📦 Installation Guide

## ไฟล์ที่ต้องอัพขึ้น Server

### ✅ ไฟล์หลัก (Required - ต้องอัพทั้งหมด)

```
server/
├── package.json              ✅ ต้องอัพ
├── server.js                 ✅ ต้องอัพ
├── config/
│   └── config.js            ✅ ต้องอัพ
├── services/
│   └── facebookService.js   ✅ ต้องอัพ
├── utils/
│   └── dateUtils.js          ✅ ต้องอัพ
├── routes/                   ✅ ต้องอัพ (ว่างไว้ - จะเพิ่มทีหลัง)
└── middleware/              ✅ ต้องอัพ (ว่างไว้ - จะเพิ่มทีหลัง)
```

### 📄 ไฟล์ที่ต้องสร้างบน Server

```
.env                         ⚠️ ต้องสร้างบน server (ไม่ควรอัพ)
```

## 📋 ขั้นตอนการ Deploy

### 1️⃣ อัพไฟล์ขึ้น Server

**วิธีที่ 1: ใช้ SCP (SSH)**
```bash
# อัพทั้งหมดในโฟลเดอร์ server/
scp -r server/* user@your-server:/path/to/app/
```

**วิธีที่ 2: ใช้ FTP/SFTP**
- อัพไฟล์ทั้งหมดในโฟลเดอร์ `server/` ขึ้น server
- ระวัง: **อย่าอัพไฟล์ .env** (จะสร้างบน server)

**วิธีที่ 3: ใช้ Git**
```bash
# บน server
git clone your-repo.git
cd your-repo/server
```

### 2️⃣ บน Server - ติดตั้ง Dependencies

```bash
cd /path/to/app
npm install
```

### 3️⃣ สร้างไฟล์ .env บน Server

```bash
# คัดลอกจาก env.example
cp env.example .env

# แก้ไข .env
nano .env
```

**ใส่ข้อมูลใน .env:**
```env
FACEBOOK_GRAPH_VERSION=v22.0
FACEBOOK_ACCESS_TOKEN=your_access_token_here
FACEBOOK_AD_ACCOUNT_ID=your_ad_account_id_here
PORT=3000
NODE_ENV=production
CACHE_TIME=300
LIMIT=500
```

### 4️⃣ เริ่ม Server

**Development:**
```bash
npm run dev
```

**Production (แนะนำใช้ PM2):**
```bash
# ติดตั้ง PM2
npm install -g pm2

# เริ่ม server
pm2 start server.js --name fb-ads-dashboard

# ดู status
pm2 status

# ดู logs
pm2 logs fb-ads-dashboard

# Restart
pm2 restart fb-ads-dashboard

# Stop
pm2 stop fb-ads-dashboard
```

## 🔍 ตรวจสอบการทำงาน

### 1. ตรวจสอบ Server
```bash
curl http://localhost:3000/api/health
```

ควรได้ response:
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### 2. ตรวจสอบ Logs
```bash
# ถ้าใช้ PM2
pm2 logs fb-ads-dashboard

# ถ้าไม่ใช้ PM2
tail -f logs/app.log
```

## ⚠️ หมายเหตุสำคัญ

1. **ไฟล์ .env ต้องสร้างบน server** (ไม่ควรอัพขึ้น git)
2. **ต้องติดตั้ง dependencies** ด้วย `npm install`
3. **Port 3000** เป็น default (เปลี่ยนได้ใน .env)
4. **ต้องมี Node.js** เวอร์ชัน 14 ขึ้นไป
5. **ต้องมี Facebook API credentials** ที่ถูกต้อง

## 🐛 Troubleshooting

### ปัญหา: npm install ไม่สำเร็จ
**แก้ไข:**
```bash
# ลบ node_modules และติดตั้งใหม่
rm -rf node_modules package-lock.json
npm install
```

### ปัญหา: Server ไม่ start
**ตรวจสอบ:**
1. Port 3000 ถูกใช้งานอยู่หรือไม่
2. ไฟล์ .env มีข้อมูลครบหรือไม่
3. Facebook API credentials ถูกต้องหรือไม่

### ปัญหา: Facebook API Error
**ตรวจสอบ:**
1. ACCESS_TOKEN ยัง valid หรือไม่
2. AD_ACCOUNT_ID ถูกต้องหรือไม่
3. Token มี permissions ที่จำเป็นหรือไม่

