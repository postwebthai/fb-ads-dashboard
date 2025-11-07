# 🚀 วิธีเริ่มใช้งาน Dashboard

## ขั้นตอนการเริ่มใช้งาน

### 1. ตั้งค่า Environment Variables

```bash
cd server
cp env.example .env
```

แก้ไข `.env` ไฟล์:
```
FACEBOOK_GRAPH_VERSION=v18.0
FACEBOOK_ACCESS_TOKEN=your_access_token_here
FACEBOOK_AD_ACCOUNT_ID=your_ad_account_id_here
PORT=3000
NODE_ENV=development
CACHE_TIME=300
LIMIT=100
```

### 2. ติดตั้ง Dependencies

```bash
cd server
npm install
```

### 3. เริ่ม Server

**Development mode (auto-reload):**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

Server จะทำงานที่ `http://localhost:3000`

### 4. เปิด Dashboard

เปิดไฟล์ `index.html` ในเบราว์เซอร์ หรือใช้ Live Server:

**Option 1: เปิดไฟล์โดยตรง**
- เปิดไฟล์ `index.html` ในเบราว์เซอร์

**Option 2: ใช้ Live Server (แนะนำ)**
```bash
# ติดตั้ง Live Server (ถ้ายังไม่มี)
npm install -g live-server

# เปิด Live Server
live-server --port=8080
```

แล้วเปิด: `http://localhost:8080`

### 5. ตั้งค่า API URL ใน Dashboard

ถ้า Server ทำงานที่ port อื่น (ไม่ใช่ 3000) แก้ไขใน `index.html`:

```javascript
var API_BASE_URL = 'http://localhost:3000/api';
```

## ✅ ตรวจสอบว่า Server ทำงาน

เปิดเบราว์เซอร์ไปที่:
- `http://localhost:3000/api/health` - ควรเห็น `{"status":"ok",...}`
- `http://localhost:3000/api/ads?preset=last_7d` - ควรเห็นข้อมูล ads

## 🔧 Troubleshooting

### Server ไม่ทำงาน
- ตรวจสอบว่า `.env` ถูกต้อง
- ตรวจสอบว่า `FACEBOOK_ACCESS_TOKEN` ถูกต้อง
- ตรวจสอบว่า `FACEBOOK_AD_ACCOUNT_ID` ถูกต้อง

### Dashboard ไม่แสดงข้อมูล
- ตรวจสอบ Console ในเบราว์เซอร์ (F12)
- ตรวจสอบว่า API_BASE_URL ถูกต้อง
- ตรวจสอบว่า Server ทำงานอยู่

### CORS Error
- ตรวจสอบว่า Server รองรับ CORS (ควรตั้งค่าไว้แล้ว)
- ตรวจสอบว่าเปิด Server จาก `http://localhost` ไม่ใช่ `file://`

