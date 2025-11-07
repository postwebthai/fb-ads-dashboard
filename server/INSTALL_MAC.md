# 🍎 Install Node.js บน MacBook

## วิธีที่ 1: ใช้ Homebrew (แนะนำ)

### 1. ติดตั้ง Homebrew (ถ้ายังไม่มี)
```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

### 2. ติดตั้ง Node.js
```bash
brew install node
```

### 3. ตรวจสอบการติดตั้ง
```bash
node --version
npm --version
```

## วิธีที่ 2: ดาวน์โหลดจากเว็บไซต์

1. ไปที่ https://nodejs.org/
2. ดาวน์โหลด LTS version (แนะนำ)
3. ติดตั้งตามขั้นตอน
4. ตรวจสอบ:
```bash
node --version
npm --version
```

## วิธีที่ 3: ใช้ nvm (Node Version Manager)

### 1. ติดตั้ง nvm
```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
```

### 2. เปิด Terminal ใหม่หรือรัน:
```bash
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
```

### 3. ติดตั้ง Node.js
```bash
nvm install --lts
nvm use --lts
```

### 4. ตรวจสอบ
```bash
node --version
npm --version
```

---

## 🚀 หลังจากติดตั้ง Node.js แล้ว

### 1. Unzip ไฟล์
```bash
cd /Users/piroonmahakunakorn/Documents/DashBoard
unzip server-deploy.zip
cd server
```

### 2. ติดตั้ง Dependencies
```bash
npm install
```

### 3. สร้างไฟล์ .env
```bash
cp env.example .env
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

### 4. เริ่ม Server
```bash
# Development mode (auto-reload)
npm run dev

# หรือ Production mode
npm start
```

### 5. เปิด Browser ทดสอบ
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

---

## ⚠️ Troubleshooting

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
# ตรวจสอบว่า port ถูกใช้งานอยู่หรือไม่
lsof -i :3000

# Kill process ที่ใช้ port 3000
kill -9 $(lsof -t -i:3000)

# หรือเปลี่ยน PORT ใน .env
PORT=3001
```

### ปัญหา: Permission denied
**แก้ไข:**
```bash
# ใช้ sudo (ไม่แนะนำ) หรือ
# เปลี่ยน ownership ของโฟลเดอร์
sudo chown -R $(whoami) /path/to/server
```

---

## 📝 คำสั่งที่มีประโยชน์

```bash
# ดู logs
npm run dev

# Stop server
Ctrl + C

# ตรวจสอบ port
lsof -i :3000

# Kill process
kill -9 $(lsof -t -i:3000)

# ดู Node.js version
node --version

# ดู npm version
npm --version

# อัพเดท npm
npm install -g npm@latest
```

