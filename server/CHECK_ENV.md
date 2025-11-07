# 🔍 ตรวจสอบ Environment Variables

## ปัญหา: ข้อมูล ads เป็น array ว่าง []

สาเหตุที่เป็นไปได้:
1. **ไม่มีไฟล์ `.env`** - ต้องสร้างไฟล์ `.env` ก่อน
2. **ไม่มี `FACEBOOK_ACCESS_TOKEN`** - ต้องใส่ Access Token
3. **ไม่มี `FACEBOOK_AD_ACCOUNT_ID`** - ต้องใส่ Ad Account ID
4. **Access Token หมดอายุ** - ต้องสร้างใหม่
5. **ไม่มีข้อมูลในช่วงวันที่นั้น** - ตรวจสอบวันที่

## วิธีแก้ไข

### 1. สร้างไฟล์ `.env`

```bash
cd server
cp env.example .env
```

### 2. แก้ไขไฟล์ `.env`

เปิดไฟล์ `.env` และใส่ค่าต่างๆ:

```env
FACEBOOK_GRAPH_VERSION=v18.0
FACEBOOK_ACCESS_TOKEN=your_access_token_here
FACEBOOK_AD_ACCOUNT_ID=your_ad_account_id_here
PORT=3000
NODE_ENV=development
CACHE_TIME=300
LIMIT=100
```

### 3. วิธีหา Facebook Access Token

1. ไปที่ [Facebook Graph API Explorer](https://developers.facebook.com/tools/explorer/)
2. เลือก App ของคุณ
3. เลือก Permissions:
   - `ads_read`
   - `ads_management`
4. กด "Generate Access Token"
5. Copy token ไปใส่ใน `.env`

### 4. วิธีหา Ad Account ID

1. ไปที่ [Facebook Ads Manager](https://business.facebook.com/adsmanager/)
2. ดูที่ URL: `https://business.facebook.com/adsmanager/manage/campaigns/act_XXXXXXXXXX`
3. ตัวเลข `XXXXXXXXXX` คือ Ad Account ID
4. ใส่ใน `.env` (ไม่ต้องใส่ `act_` นำหน้า)

### 5. Restart Server

```bash
# หยุด server (Ctrl+C)
# แล้วเริ่มใหม่
npm run dev
```

### 6. ทดสอบ

เปิดเบราว์เซอร์:
- `http://localhost:3000/api/ads?preset=last_7d`
- ตรวจสอบ Console ใน Terminal ว่ามี error หรือไม่

## ตรวจสอบ Logs

ดูที่ Terminal ที่รัน server:
- ✅ `Access Token: ✅ Set` - มี token
- ❌ `Access Token: ❌ Missing` - ไม่มี token
- ✅ `Ad Account ID: ✅ Set (123456789)` - มี Ad Account ID
- ❌ `Ad Account ID: ❌ Missing` - ไม่มี Ad Account ID
- 📊 `Insights received: X items` - จำนวน insights ที่ได้รับ

## Error ที่พบบ่อย

### 1. "Invalid OAuth access token"
- Access Token หมดอายุ - สร้างใหม่
- Access Token ไม่ถูกต้อง - ตรวจสอบอีกครั้ง

### 2. "Invalid ad account ID"
- Ad Account ID ไม่ถูกต้อง - ตรวจสอบอีกครั้ง
- ไม่มีสิทธิ์เข้าถึง Ad Account - ตรวจสอบ permissions

### 3. "No data found"
- ไม่มีข้อมูลในช่วงวันที่นั้น - ลองเปลี่ยน preset
- Ad Account ไม่มี ads - ตรวจสอบใน Ads Manager

