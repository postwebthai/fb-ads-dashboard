# 🖥️ Setup บน MacBook (Local Development)

## ขั้นตอนการ Setup บน MacBook

### 1️⃣ ตรวจสอบ Node.js และ npm

```bash
# ตรวจสอบว่า Node.js ติดตั้งแล้วหรือยัง
node --version

# ตรวจสอบ npm
npm --version
```

**ถ้ายังไม่มี Node.js:**
```bash
# ใช้ Homebrew (แนะนำ)
brew install node

# หรือดาวน์โหลดจาก https://nodejs.org/
```

### 2️⃣ Unzip ไฟล์

```bash
# ไปที่โฟลเดอร์ DashBoard
cd /Users/piroonmahakunakorn/Documents/DashBoard

# Unzip ไฟล์
unzip server-deploy.zip

# ไปที่โฟลเดอร์ server
cd server
```

### 3️⃣ ติดตั้ง Dependencies

```bash
# ติดตั้ง dependencies
npm install
```

### 4️⃣ สร้างไฟล์ .env

```bash
# คัดลอกจาก env.example
cp env.example .env

# แก้ไข .env ด้วย Text Editor หรือ nano
nano .env
```

**ใส่ข้อมูลใน .env:**
```env
FACEBOOK_GRAPH_VERSION=v22.0
FACEBOOK_ACCESS_TOKEN=your_access_token_here
FACEBOOK_AD_ACCOUNT_ID=your_ad_account_id_here
PORT=3000
NODE_ENV=development
CACHE_TIME=300
LIMIT=500
```

### 5️⃣ เริ่ม Server

```bash
# Development mode (auto-reload)
npm run dev

# หรือ Production mode
npm start
```

### 6️⃣ ตรวจสอบการทำงาน

**เปิด Browser:**
```
http://localhost:3000
```

**ตรวจสอบ Health Check:**
```
http://localhost:3000/api/health
```

ควรได้ response:
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## 🛠️ Troubleshooting

### ปัญหา: npm install ไม่สำเร็จ
**แก้ไข:**
```bash
# ลบ node_modules และติดตั้งใหม่
rm -rf node_modules package-lock.json
npm install
```

### ปัญหา: Port 3000 ถูกใช้งานอยู่
**แก้ไข:**
```bash
# เปลี่ยน PORT ใน .env
PORT=3001
```

### ปัญหา: Facebook API Error
**ตรวจสอบ:**
1. ACCESS_TOKEN ถูกต้องหรือไม่
2. AD_ACCOUNT_ID ถูกต้องหรือไม่
3. Token มี permissions ที่จำเป็นหรือไม่

## 📝 คำสั่งที่มีประโยชน์

```bash
# ดู logs
npm run dev

# Stop server
Ctrl + C

# ตรวจสอบว่า port ถูกใช้งานอยู่หรือไม่
lsof -i :3000

# Kill process ที่ใช้ port 3000
kill -9 $(lsof -t -i:3000)
```

