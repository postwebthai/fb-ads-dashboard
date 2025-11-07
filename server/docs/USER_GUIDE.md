# คู่มือการใช้งานสำหรับลูกค้า (User Guide)

## 📋 สำหรับลูกค้าที่สมัครสมาชิกแบบ Free Plan

### 🎯 ขั้นตอนการใช้งาน

#### **ขั้นตอนที่ 1: สมัครสมาชิก (Register)**

**วิธีที่ 1: ผ่าน Admin Dashboard (แนะนำ)**
1. เปิดหน้า Admin Dashboard: `http://localhost:3000/admin.html`
2. คลิก "สมัครสมาชิก"
3. กรอกข้อมูล:
   - **อีเมล**: อีเมลของคุณ
   - **รหัสผ่าน**: รหัสผ่านที่ต้องการ (อย่างน้อย 8 ตัวอักษร)
4. คลิก "สมัครสมาชิก"
5. ระบบจะแสดงข้อความ "สมัครสมาชิกสำเร็จ! กรุณาเข้าสู่ระบบ"

**วิธีที่ 2: ผ่าน API (สำหรับ Developer)**
```bash
curl -X POST http://localhost:3000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

**ผลลัพธ์:**
- สร้าง User Account สำเร็จ
- Role: `user` (default)
- Status: `active`

---

#### **ขั้นตอนที่ 2: Admin สร้าง License หรือ Subscription ให้**

**สำหรับ Free Plan:**
- Admin ต้องสร้าง License หรือ Subscription แบบ Free ให้ User

**วิธีที่ 1: Admin สร้าง License (แนะนำ)**
1. Admin Login เข้า Admin Dashboard
2. ไปที่ "License Management"
3. คลิก "สร้าง License"
4. กรอกข้อมูล:
   - **User ID**: User ID ของลูกค้า (หาได้จาก User Management)
   - **Plan**: เลือก "free"
   - **Expires At**: (Optional) วันที่หมดอายุ
   - **Max Usage**: (Optional) จำนวนครั้งที่ใช้ได้
5. คลิก "สร้าง License"
6. ระบบจะสร้าง License Key ให้

**วิธีที่ 2: Admin สร้าง Subscription**
1. Admin Login เข้า Admin Dashboard
2. ไปที่ "Subscription Management"
3. คลิก "สร้าง Subscription"
4. กรอกข้อมูล:
   - **User ID**: User ID ของลูกค้า
   - **Plan**: เลือก "free"
   - **Start Date**: (Optional) วันที่เริ่มต้น
   - **End Date**: (Optional) วันที่สิ้นสุด
5. คลิก "สร้าง Subscription"
6. ระบบจะสร้าง Subscription ให้

**วิธีที่ 3: ผ่าน API (สำหรับ Developer)**
```bash
# สร้าง License
curl -X POST http://localhost:3000/api/licenses/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <admin_token>" \
  -d '{
    "userId": "user_id_here",
    "plan": "free"
  }'

# หรือสร้าง Subscription
curl -X POST http://localhost:3000/api/subscriptions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <admin_token>" \
  -d '{
    "userId": "user_id_here",
    "planId": "free"
  }'
```

---

#### **ขั้นตอนที่ 3: Login เข้าระบบ**

**วิธีที่ 1: ผ่าน Admin Dashboard**
1. เปิดหน้า Admin Dashboard: `http://localhost:3000/admin.html`
2. กรอกข้อมูล:
   - **อีเมล**: อีเมลที่สมัครสมาชิก
   - **รหัสผ่าน**: รหัสผ่านที่ตั้งไว้
3. คลิก "เข้าสู่ระบบ"
4. ระบบจะแสดง Dashboard

**วิธีที่ 2: ผ่าน API (สำหรับ Developer)**
```bash
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }'
```

**ผลลัพธ์:**
```json
{
  "status": "success",
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "userId": "user_id",
    "email": "user@example.com",
    "role": "user",
    "isActive": true,
    "createdAt": "2025-01-01T00:00:00.000Z"
  }
}
```

**เก็บ Token:**
- เก็บ `token` ไว้ใช้ในการเรียก API
- Token หมดอายุใน 7 วัน (default)

---

#### **ขั้นตอนที่ 4: ดู Dashboard (Facebook Ads Dashboard)**

**⚠️ หมายเหตุ: ตอนนี้ `index.html` ยังไม่มีการ Authentication/Authorization**

**วิธีที่ 1: เปิดหน้า Dashboard โดยตรง (ตอนนี้ยังไม่มีการ Authentication)**
1. เปิดหน้า Dashboard: `http://localhost:3000/index.html`
2. ระบบจะแสดง Facebook Ads Dashboard
3. **⚠️ ตอนนี้ยังไม่มีการตรวจสอบ License/Subscription**

**วิธีที่ 2: ใช้ API โดยตรง (สำหรับ Developer)**
```bash
# ดูข้อมูล Ads
curl -X GET "http://localhost:3000/api/ads?preset=last_7d" \
  -H "Authorization: Bearer <user_token>"

# ดูข้อมูล Audience
curl -X GET "http://localhost:3000/api/audience?preset=last_7d&breakdown=age,gender,region,device,placement" \
  -H "Authorization: Bearer <user_token>"
```

---

### 🔐 การตรวจสอบ License/Subscription

**ตอนนี้ระบบยังไม่มีการตรวจสอบ License/Subscription อัตโนมัติ**

**วิธีตรวจสอบ License:**
```bash
curl -X POST http://localhost:3000/api/licenses/validate \
  -H "Content-Type: application/json" \
  -d '{
    "licenseKey": "license_key_here"
  }'
```

**วิธีตรวจสอบ Subscription:**
```bash
curl -X GET http://localhost:3000/api/subscriptions/user/<user_id> \
  -H "Authorization: Bearer <user_token>"
```

---

### 📊 สรุปขั้นตอน

```
1. สมัครสมาชิก (Register)
   ↓
2. Admin สร้าง License หรือ Subscription แบบ Free ให้
   ↓
3. Login เข้าระบบ
   ↓
4. ดู Dashboard (Facebook Ads Dashboard)
```

---

### ⚠️ สิ่งที่ยังต้องทำ

**1. เพิ่ม Authentication ใน `index.html`**
- ตรวจสอบ JWT Token
- ตรวจสอบ License/Subscription
- แสดงหน้า Login ถ้ายังไม่ได้ Login

**2. เพิ่ม License/Subscription Validation**
- ตรวจสอบ License ก่อนเข้าถึง Dashboard
- ตรวจสอบ Subscription Status
- ตรวจสอบ Usage Limits

**3. เพิ่ม User Registration Page**
- สร้างหน้า Register สำหรับลูกค้า
- สร้างหน้า Login สำหรับลูกค้า
- สร้างหน้า Dashboard สำหรับลูกค้า

---

### 💡 ตัวอย่างการใช้งาน

**Scenario: ลูกค้า Free Plan ต้องการดู Dashboard**

1. **ลูกค้าสมัครสมาชิก**
   ```
   POST /api/users/register
   {
     "email": "customer@example.com",
     "password": "password123"
   }
   ```

2. **Admin สร้าง License ให้**
   ```
   POST /api/licenses/generate
   {
     "userId": "customer_user_id",
     "plan": "free"
   }
   ```

3. **ลูกค้า Login**
   ```
   POST /api/users/login
   {
     "email": "customer@example.com",
     "password": "password123"
   }
   ```
   → ได้ Token: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

4. **ลูกค้าใช้ Token ดู Dashboard**
   ```
   GET /api/ads?preset=last_7d
   Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   ```

---

### 📝 หมายเหตุ

- **ตอนนี้ `index.html` ยังไม่มีการ Authentication**
- **ต้องเพิ่ม Authentication/Authorization ใน `index.html`**
- **ต้องเพิ่ม License/Subscription Validation**
- **ต้องสร้างหน้า Register/Login สำหรับลูกค้า**

---

### 🔗 API Endpoints ที่เกี่ยวข้อง

**User Management:**
- `POST /api/users/register` - สมัครสมาชิก
- `POST /api/users/login` - Login
- `GET /api/users/profile` - ดู Profile (ต้อง Login)
- `POST /api/users/change-password` - เปลี่ยนรหัสผ่าน (ต้อง Login)

**License Management:**
- `POST /api/licenses/validate` - ตรวจสอบ License
- `GET /api/licenses/user/:userId` - ดู License ของ User (ต้อง Admin)

**Subscription Management:**
- `GET /api/subscriptions/user/:userId` - ดู Subscription ของ User (ต้อง Login)
- `GET /api/subscriptions/usage` - ดู Usage (ต้อง Login)

---

**สรุป:** ตอนนี้ระบบมี Backend API พร้อมแล้ว แต่ Frontend (`index.html`) ยังไม่มีการ Authentication/Authorization ต้องเพิ่มเข้าไปเพื่อให้ลูกค้าสามารถ Login และดู Dashboard ได้

