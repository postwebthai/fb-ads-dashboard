# ⚡ Quick Start Guide (MacBook)

## เริ่มต้นใช้งานใน 5 นาที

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
```

**แก้ไข .env และใส่ Facebook API credentials:**
```env
FACEBOOK_ACCESS_TOKEN=your_token_here
FACEBOOK_AD_ACCOUNT_ID=your_account_id_here
PORT=3000
```

### 4. เริ่ม Server
```bash
npm run dev
```

### 5. เปิด Browser
```
http://localhost:3000/api/health
```

## ✅ ตรวจสอบว่าทำงาน

ถ้าเห็น response นี้ แสดงว่าทำงานแล้ว:
```json
{
  "status": "ok",
  "timestamp": "..."
}
```

## 🎯 Next Steps

1. ทดสอบ API endpoints
2. เชื่อมต่อกับ Frontend
3. Deploy ขึ้น Server จริง

