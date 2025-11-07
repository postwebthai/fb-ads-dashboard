# คู่มือการตั้งค่า Facebook OAuth

## 📋 ข้อกำหนดเบื้องต้น

ก่อนที่จะใช้ Facebook OAuth คุณต้องมี:
1. Facebook Developer Account
2. Facebook App ที่สร้างแล้ว
3. Facebook App ID และ App Secret

---

## 🔧 ขั้นตอนการตั้งค่า

### **ขั้นตอนที่ 1: สร้าง Facebook App**

1. ไปที่ [Facebook Developers](https://developers.facebook.com/)
2. คลิก "My Apps" → "Create App"
3. เลือก "Business" หรือ "Other"
4. กรอกข้อมูล:
   - **App Name**: ชื่อแอปของคุณ (เช่น "Facebook Ads Dashboard")
   - **App Contact Email**: อีเมลติดต่อ
5. คลิก "Create App"

---

### **ขั้นตอนที่ 2: เพิ่ม Facebook Login Product**

1. ในหน้า App Dashboard คลิก "Add Product"
2. เลือก "Facebook Login"
3. คลิก "Set Up" ใน Facebook Login

---

### **ขั้นตอนที่ 3: ตั้งค่า OAuth Redirect URIs**

1. ไปที่ **Settings** → **Basic**
2. เพิ่ม **Valid OAuth Redirect URIs**:
   ```
   http://localhost:3000/api/facebook/callback
   ```
   (สำหรับ production ให้เพิ่ม production URL ด้วย)

---

### **ขั้นตอนที่ 4: ขอ Permissions**

1. ไปที่ **App Review** → **Permissions and Features**
2. ขอ permissions ที่จำเป็น:
   - `ads_read` - อ่านข้อมูลโฆษณา
   - `ads_management` - จัดการโฆษณา
   - `business_management` - จัดการธุรกิจ

**หมายเหตุ**: สำหรับ development mode คุณสามารถเพิ่ม Test Users และขอ permissions ได้ทันที แต่สำหรับ production ต้องผ่าน App Review

---

### **ขั้นตอนที่ 5: รับ App ID และ App Secret**

1. ไปที่ **Settings** → **Basic**
2. คัดลอก:
   - **App ID** → ใช้เป็น `FACEBOOK_APP_ID`
   - **App Secret** → คลิก "Show" แล้วคัดลอก → ใช้เป็น `FACEBOOK_APP_SECRET`

---

### **ขั้นตอนที่ 6: ตั้งค่า Environment Variables**

เพิ่ม environment variables ใน `.env` file:

```env
# Facebook OAuth Configuration
FACEBOOK_APP_ID=your_facebook_app_id_here
FACEBOOK_APP_SECRET=your_facebook_app_secret_here
FACEBOOK_REDIRECT_URI=http://localhost:3000/api/facebook/callback
```

**ตัวอย่าง:**
```env
FACEBOOK_APP_ID=1234567890123456
FACEBOOK_APP_SECRET=abcdef1234567890abcdef1234567890
FACEBOOK_REDIRECT_URI=http://localhost:3000/api/facebook/callback
```

---

### **ขั้นตอนที่ 7: Restart Server**

หลังจากตั้งค่า environment variables แล้ว:

```bash
# หยุด server (Ctrl+C)
# แล้วเริ่มใหม่
npm start
```

---

## ✅ ตรวจสอบการตั้งค่า

หลังจากตั้งค่าเสร็จแล้ว:

1. เปิดหน้า Dashboard: `http://localhost:3000/index.html`
2. Login เข้าระบบ
3. คลิก "เชื่อมต่อ Facebook"
4. ควรจะ redirect ไปที่ Facebook OAuth page

---

## 🐛 Troubleshooting

### **Error: "Facebook App ID not configured"**

**สาเหตุ**: `FACEBOOK_APP_ID` ไม่ได้ตั้งค่าใน `.env`

**แก้ไข**:
1. ตรวจสอบว่า `.env` file มี `FACEBOOK_APP_ID` และ `FACEBOOK_APP_SECRET`
2. Restart server หลังจากแก้ไข `.env`

---

### **Error: "Invalid OAuth Redirect URI"**

**สาเหตุ**: Redirect URI ไม่ตรงกับที่ตั้งค่าใน Facebook App

**แก้ไข**:
1. ตรวจสอบว่า `FACEBOOK_REDIRECT_URI` ใน `.env` ตรงกับที่ตั้งค่าใน Facebook App
2. ไปที่ Facebook App → Settings → Basic → Valid OAuth Redirect URIs
3. เพิ่ม redirect URI ที่ถูกต้อง

---

### **Error: "App Not Setup"**

**สาเหตุ**: Facebook Login product ยังไม่ได้ setup

**แก้ไข**:
1. ไปที่ Facebook App Dashboard
2. คลิก "Add Product" → "Facebook Login" → "Set Up"

---

### **Error: "Permissions not granted"**

**สาเหตุ**: User ยังไม่ได้ให้ permissions ที่จำเป็น

**แก้ไข**:
1. ตรวจสอบว่า Facebook App อยู่ใน Development Mode
2. เพิ่ม Test Users ใน App Dashboard
3. หรือขอ permissions ผ่าน App Review สำหรับ production

---

## 📝 หมายเหตุ

- **Development Mode**: สามารถใช้ได้กับ Test Users เท่านั้น
- **Production**: ต้องผ่าน App Review เพื่อขอ permissions
- **App Secret**: เก็บเป็นความลับ อย่า commit ลง Git
- **Redirect URI**: ต้องตรงกับที่ตั้งค่าใน Facebook App

---

## 🔗 ลิงก์ที่เกี่ยวข้อง

- [Facebook Developers Documentation](https://developers.facebook.com/docs/)
- [Facebook Login Documentation](https://developers.facebook.com/docs/facebook-login/)
- [Facebook Marketing API](https://developers.facebook.com/docs/marketing-apis/)

