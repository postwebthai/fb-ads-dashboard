# 🚀 คู่มือตั้งค่า Facebook OAuth แบบเร็ว

## ⚡ ขั้นตอนด่วน (5 นาที)

### **ขั้นตอนที่ 1: สร้าง Facebook App**

1. ไปที่ [Facebook Developers](https://developers.facebook.com/)
2. คลิก **"My Apps"** → **"Create App"**
3. เลือก **"Business"** หรือ **"Other"**
4. กรอกข้อมูล:
   - **App Name**: ชื่อแอปของคุณ
   - **App Contact Email**: อีเมลของคุณ
5. คลิก **"Create App"**

---

### **ขั้นตอนที่ 2: เพิ่ม Facebook Login**

1. ในหน้า App Dashboard คลิก **"Add Product"**
2. เลือก **"Facebook Login"**
3. คลิก **"Set Up"**

---

### **ขั้นตอนที่ 3: ตั้งค่า OAuth Redirect URI**

1. ไปที่ **Settings** → **Basic**
2. ในส่วน **"Valid OAuth Redirect URIs"** เพิ่ม:
   ```
   http://localhost:3000/api/facebook/callback
   ```
3. คลิก **"Save Changes"**

---

### **ขั้นตอนที่ 4: รับ App ID และ App Secret**

1. ยังอยู่ในหน้า **Settings** → **Basic**
2. คัดลอก:
   - **App ID** (ตัวเลขยาวๆ)
   - **App Secret** (คลิก "Show" แล้วคัดลอก)

---

### **ขั้นตอนที่ 5: ตั้งค่าใน .env file**

เปิดไฟล์ `.env` ในโฟลเดอร์ `server/` และแก้ไข:

```env
FACEBOOK_APP_ID=ใส่_App_ID_ที่คัดลอกมา
FACEBOOK_APP_SECRET=ใส่_App_Secret_ที่คัดลอกมา
FACEBOOK_REDIRECT_URI=http://localhost:3000/api/facebook/callback
```

**ตัวอย่าง:**
```env
FACEBOOK_APP_ID=1234567890123456
FACEBOOK_APP_SECRET=abcdef1234567890abcdef1234567890
FACEBOOK_REDIRECT_URI=http://localhost:3000/api/facebook/callback
```

---

### **ขั้นตอนที่ 6: Restart Server**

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
3. คลิก **"เชื่อมต่อ Facebook"**
4. ควรจะ redirect ไปที่ Facebook OAuth page

---

## 🐛 ถ้ายังมีปัญหา

### **Error: "Facebook App ID not configured"**

**แก้ไข:**
1. ตรวจสอบว่า `.env` file มี `FACEBOOK_APP_ID` และ `FACEBOOK_APP_SECRET`
2. ตรวจสอบว่าค่าถูกต้อง (ไม่ใช่ `your_facebook_app_id`)
3. **Restart server** หลังจากแก้ไข `.env`

---

### **Error: "Invalid OAuth Redirect URI"**

**แก้ไข:**
1. ตรวจสอบว่า `FACEBOOK_REDIRECT_URI` ใน `.env` ตรงกับที่ตั้งค่าใน Facebook App
2. ไปที่ Facebook App → Settings → Basic → Valid OAuth Redirect URIs
3. เพิ่ม redirect URI ที่ถูกต้อง

---

## 📝 หมายเหตุ

- **Development Mode**: สามารถใช้ได้กับ Test Users เท่านั้น
- **App Secret**: เก็บเป็นความลับ อย่า commit ลง Git
- **Redirect URI**: ต้องตรงกับที่ตั้งค่าใน Facebook App

---

## 🔗 ลิงก์ที่เกี่ยวข้อง

- [Facebook Developers](https://developers.facebook.com/)
- [Facebook Login Documentation](https://developers.facebook.com/docs/facebook-login/)
- [คู่มือฉบับเต็ม: docs/FACEBOOK_OAUTH_SETUP.md](docs/FACEBOOK_OAUTH_SETUP.md)

