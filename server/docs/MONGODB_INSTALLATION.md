
info_db_user
BtqzEAlT6BsNsPij
mongodb+srv://info_db_user:BtqzEAlT6BsNsPij@cluster.ghnvokp.mongodb.net/

Sv.plearnweb.com
147.50.254.38
Ssh port : 22
User : root
Password : MTgBs4T6AH45LF


# 🗄️ คู่มือการติดตั้ง MongoDB อย่างละเอียด

## 📋 สารบัญ

1. [macOS (Homebrew)](#macos-homebrew)
2. [macOS (Manual Installation)](#macos-manual-installation)
3. [Linux (Ubuntu/Debian)](#linux-ubuntudebian)
4. [Linux (CentOS/RHEL)](#linux-centosrhel)
5. [Windows](#windows)
6. [Docker](#docker)
7. [MongoDB Atlas (Cloud)](#mongodb-atlas-cloud)
8. [การตรวจสอบการติดตั้ง](#การตรวจสอบการติดตั้ง)
9. [การเริ่มต้นใช้งาน](#การเริ่มต้นใช้งาน)
10. [การแก้ไขปัญหา](#การแก้ไขปัญหา)

---

## 🍎 macOS (Homebrew)

### วิธีที่ 1: ใช้ Homebrew (แนะนำ)

#### ขั้นตอนที่ 1: ติดตั้ง Homebrew (ถ้ายังไม่มี)

```bash
# ตรวจสอบว่ามี Homebrew หรือยัง
brew --version

# ถ้ายังไม่มี ติดตั้ง Homebrew
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

#### ขั้นตอนที่ 2: เพิ่ม MongoDB Tap

```bash
# เพิ่ม MongoDB official tap
brew tap mongodb/brew
```

#### ขั้นตอนที่ 3: ติดตั้ง MongoDB Community Edition

```bash
# ติดตั้ง MongoDB Community Edition
brew install mongodb-community
```

#### ขั้นตอนที่ 4: เริ่มต้น MongoDB Service

```bash
# เริ่มต้น MongoDB service
brew services start mongodb-community

# หรือถ้าต้องการรันแบบ manual
mongod --config /usr/local/etc/mongod.conf
```

#### ขั้นตอนที่ 5: ตรวจสอบสถานะ

```bash
# ตรวจสอบว่า MongoDB กำลังทำงานอยู่หรือไม่
brew services list

# หรือ
ps aux | grep mongod
```

#### ขั้นตอนที่ 6: เชื่อมต่อ MongoDB

```bash
# เชื่อมต่อ MongoDB shell
mongosh

# หรือถ้าใช้เวอร์ชันเก่า
mongo
```

---

## 🍎 macOS (Manual Installation)

### วิธีที่ 2: ติดตั้งแบบ Manual

#### ขั้นตอนที่ 1: ดาวน์โหลด MongoDB

1. ไปที่ [MongoDB Download Center](https://www.mongodb.com/try/download/community)
2. เลือก:
   - **Version**: Latest (6.0+)
   - **Platform**: macOS
   - **Package**: TGZ
3. คลิก **Download**

#### ขั้นตอนที่ 2: แตกไฟล์

```bash
# ไปที่โฟลเดอร์ Downloads
cd ~/Downloads

# แตกไฟล์
tar -zxvf mongodb-macos-x86_64-*.tgz

# ย้ายไปที่ /usr/local
sudo mv mongodb-macos-x86_64-* /usr/local/mongodb
```

#### ขั้นตอนที่ 3: สร้าง Data Directory

```bash
# สร้าง directory สำหรับเก็บข้อมูล
sudo mkdir -p /usr/local/var/mongodb

# สร้าง directory สำหรับเก็บ logs
sudo mkdir -p /usr/local/var/log/mongodb

# เปลี่ยน owner
sudo chown $(whoami) /usr/local/var/mongodb
sudo chown $(whoami) /usr/local/var/log/mongodb
```

#### ขั้นตอนที่ 4: เพิ่ม PATH

```bash
# แก้ไข ~/.zshrc หรือ ~/.bash_profile
echo 'export PATH=/usr/local/mongodb/bin:$PATH' >> ~/.zshrc

# Reload shell
source ~/.zshrc
```

#### ขั้นตอนที่ 5: เริ่มต้น MongoDB

```bash
# เริ่มต้น MongoDB
mongod --dbpath /usr/local/var/mongodb --logpath /usr/local/var/log/mongodb/mongo.log --fork
```

---

## 🐧 Linux (Ubuntu/Debian)

### ขั้นตอนที่ 1: Import MongoDB Public GPG Key

```bash
# อัพเดท package list
sudo apt-get update

# ติดตั้ง dependencies
sudo apt-get install -y wget curl gnupg

# Import MongoDB public GPG key
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor
```

### ขั้นตอนที่ 2: เพิ่ม MongoDB Repository

```bash
# สำหรับ Ubuntu 22.04 (Jammy)
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

# สำหรับ Ubuntu 20.04 (Focal)
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

# สำหรับ Debian 11 (Bullseye)
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/debian bullseye/mongodb-org/7.0 main" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
```

### ขั้นตอนที่ 3: อัพเดท Package List

```bash
sudo apt-get update
```

### ขั้นตอนที่ 4: ติดตั้ง MongoDB

```bash
# ติดตั้ง MongoDB Community Edition
sudo apt-get install -y mongodb-org
```

### ขั้นตอนที่ 5: เริ่มต้น MongoDB Service

```bash
# เริ่มต้น MongoDB service
sudo systemctl start mongod

# ตั้งค่าให้เริ่มต้นอัตโนมัติเมื่อ boot
sudo systemctl enable mongod

# ตรวจสอบสถานะ
sudo systemctl status mongod
```

### ขั้นตอนที่ 6: ตรวจสอบการติดตั้ง

```bash
# เชื่อมต่อ MongoDB shell
mongosh

# หรือถ้าใช้เวอร์ชันเก่า
mongo
```

---

## 🐧 Linux (CentOS/RHEL)

### ขั้นตอนที่ 1: สร้าง MongoDB Repository File

```bash
# สร้าง repository file
sudo vi /etc/yum.repos.d/mongodb-org-7.0.repo
```

เพิ่มเนื้อหาดังนี้:

```ini
[mongodb-org-7.0]
name=MongoDB Repository
baseurl=https://repo.mongodb.org/yum/redhat/$releasever/mongodb-org/7.0/x86_64/
gpgcheck=1
enabled=1
gpgkey=https://www.mongodb.org/static/pgp/server-7.0.asc
```

### ขั้นตอนที่ 2: ติดตั้ง MongoDB

```bash
# ติดตั้ง MongoDB Community Edition
sudo yum install -y mongodb-org
```

### ขั้นตอนที่ 3: เริ่มต้น MongoDB Service

```bash
# เริ่มต้น MongoDB service
sudo systemctl start mongod

# ตั้งค่าให้เริ่มต้นอัตโนมัติเมื่อ boot
sudo systemctl enable mongod

# ตรวจสอบสถานะ
sudo systemctl status mongod
```

---

## 🪟 Windows

### ขั้นตอนที่ 1: ดาวน์โหลด MongoDB

1. ไปที่ [MongoDB Download Center](https://www.mongodb.com/try/download/community)
2. เลือก:
   - **Version**: Latest (7.0+)
   - **Platform**: Windows
   - **Package**: MSI
3. คลิก **Download**

### ขั้นตอนที่ 2: ติดตั้ง MongoDB

1. ดับเบิลคลิกไฟล์ `.msi` ที่ดาวน์โหลดมา
2. คลิก **Next** ในหน้าต่าง Welcome
3. ยอมรับ License Agreement
4. เลือก **Complete** installation
5. เลือก **Install MongoDB as a Service**
   - **Service Name**: MongoDB
   - **Run service as**: Network Service user
6. เลือก **Install MongoDB Compass** (optional - GUI tool)
7. คลิก **Install**

### ขั้นตอนที่ 3: ตรวจสอบการติดตั้ง

1. เปิด **Command Prompt** หรือ **PowerShell**
2. ตรวจสอบว่า MongoDB ทำงานอยู่:

```cmd
# ตรวจสอบ service
sc query MongoDB

# เชื่อมต่อ MongoDB shell
mongosh
```

### ขั้นตอนที่ 4: เริ่มต้น MongoDB Service (ถ้าจำเป็น)

```cmd
# เริ่มต้น service
net start MongoDB

# หยุด service
net stop MongoDB
```

---

## 🐳 Docker

### ขั้นตอนที่ 1: ติดตั้ง Docker

#### macOS/Windows
- ดาวน์โหลด [Docker Desktop](https://www.docker.com/products/docker-desktop)

#### Linux
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install -y docker.io
sudo systemctl start docker
sudo systemctl enable docker
```

### ขั้นตอนที่ 2: ดาวน์โหลด MongoDB Image

```bash
# ดาวน์โหลด MongoDB official image
docker pull mongo:latest
```

### ขั้นตอนที่ 3: เริ่มต้น MongoDB Container

```bash
# เริ่มต้น MongoDB container
docker run -d \
  --name mongodb \
  -p 27017:27017 \
  -v mongodb_data:/data/db \
  -v mongodb_config:/data/configdb \
  mongo:latest

# หรือใช้ docker-compose (แนะนำ)
```

### ขั้นตอนที่ 4: สร้าง docker-compose.yml

สร้างไฟล์ `docker-compose.yml`:

```yaml
version: '3.8'

services:
  mongodb:
    image: mongo:latest
    container_name: mongodb
    restart: always
    ports:
      - "27017:27017"
    environment:
      MONGO_INITDB_ROOT_USERNAME: admin
      MONGO_INITDB_ROOT_PASSWORD: admin123456
    volumes:
      - mongodb_data:/data/db
      - mongodb_config:/data/configdb

volumes:
  mongodb_data:
  mongodb_config:
```

### ขั้นตอนที่ 5: เริ่มต้นด้วย Docker Compose

```bash
# เริ่มต้น container
docker-compose up -d

# ตรวจสอบสถานะ
docker-compose ps

# ดู logs
docker-compose logs -f mongodb
```

### ขั้นตอนที่ 6: เชื่อมต่อ MongoDB

```bash
# เชื่อมต่อ MongoDB shell
docker exec -it mongodb mongosh

# หรือถ้ามี username/password
docker exec -it mongodb mongosh -u admin -p admin123456
```

---

## ☁️ MongoDB Atlas (Cloud)

### ขั้นตอนที่ 1: สร้าง Account

1. ไปที่ [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. คลิก **Try Free**
3. สร้าง Account หรือ Login

### ขั้นตอนที่ 2: สร้าง Cluster

1. คลิก **Build a Database**
2. เลือก **FREE** tier (M0)
3. เลือก **Cloud Provider**: AWS, Google Cloud, หรือ Azure
4. เลือก **Region**: เลือก region ที่ใกล้ที่สุด
5. คลิก **Create**

### ขั้นตอนที่ 3: สร้าง Database User

1. ไปที่ **Database Access**
2. คลิก **Add New Database User**
3. เลือก **Password** authentication
4. ตั้งค่า:
   - **Username**: `admin` (หรือชื่อที่ต้องการ)
   - **Password**: สร้าง password ที่แข็งแรง
   - **Database User Privileges**: `Atlas admin` หรือ `Read and write to any database`
5. คลิก **Add User**

### ขั้นตอนที่ 4: Whitelist IP Address

1. ไปที่ **Network Access**
2. คลิก **Add IP Address**
3. เลือก:
   - **Allow Access from Anywhere** (0.0.0.0/0) - สำหรับ development
   - หรือ **Add Current IP Address** - สำหรับ production
4. คลิก **Confirm**

### ขั้นตอนที่ 5: Get Connection String

1. ไปที่ **Database**
2. คลิก **Connect** บน cluster
3. เลือก **Connect your application**
4. คัดลอก Connection String:

```
mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
```

### ขั้นตอนที่ 6: ใช้ Connection String

เพิ่มใน `.env`:

```env
MONGODB_URI=mongodb+srv://admin:your_password@cluster0.xxxxx.mongodb.net/fb-ads-dashboard?retryWrites=true&w=majority
```

---

## ✅ การตรวจสอบการติดตั้ง

### วิธีที่ 1: ตรวจสอบ Version

```bash
# ตรวจสอบ MongoDB version
mongosh --version

# หรือ
mongod --version
```

### วิธีที่ 2: เชื่อมต่อ MongoDB Shell

```bash
# เชื่อมต่อ MongoDB shell
mongosh

# หรือถ้าใช้เวอร์ชันเก่า
mongo
```

**Expected Output:**
```
Current Mongosh Log ID: ...
Connecting to: mongodb://127.0.0.1:27017/?directConnection=true&serverSelectionTimeoutMS=2000
Using MongoDB: ...
Using Mongosh: ...
```

### วิธีที่ 3: ทดสอบ Basic Commands

```javascript
// ใน MongoDB shell
// แสดง databases
show dbs

// สร้าง database
use test_db

// สร้าง collection และ insert document
db.test.insertOne({ name: "Test", value: 123 })

// Query document
db.test.find()

// ออกจาก shell
exit
```

### วิธีที่ 4: ตรวจสอบ Service Status

#### macOS (Homebrew)
```bash
brew services list
```

#### Linux (systemd)
```bash
sudo systemctl status mongod
```

#### Windows
```cmd
sc query MongoDB
```

#### Docker
```bash
docker ps | grep mongo
```

---

## 🚀 การเริ่มต้นใช้งาน

### 1. เริ่มต้น MongoDB Service

#### macOS (Homebrew)
```bash
brew services start mongodb-community
```

#### Linux (systemd)
```bash
sudo systemctl start mongod
```

#### Windows
```cmd
net start MongoDB
```

#### Docker
```bash
docker-compose up -d
```

### 2. ตรวจสอบว่า MongoDB ทำงานอยู่

```bash
# ตรวจสอบ process
ps aux | grep mongod

# หรือ
pgrep mongod
```

### 3. เชื่อมต่อ MongoDB

```bash
# เชื่อมต่อ MongoDB shell
mongosh

# หรือถ้ามี authentication
mongosh -u admin -p password
```

### 4. ตั้งค่า Environment Variables

สร้างหรือแก้ไข `.env`:

```env
# สำหรับ Local MongoDB
MONGODB_URI=mongodb://localhost:27017/fb-ads-dashboard

# สำหรับ MongoDB Atlas
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/fb-ads-dashboard

# Database name (optional)
MONGODB_DB_NAME=fb-ads-dashboard
```

### 5. Start Server

```bash
cd server
npm start
```

**Expected Output:**
```
[INFO] Database connected successfully
[INFO] Database connected, initializing default admin...
[SUCCESS] Server started successfully
```

---

## 🔧 การแก้ไขปัญหา

### ปัญหา 1: MongoDB ไม่สามารถเริ่มต้นได้

**อาการ:**
```
Error: couldn't connect to server 127.0.0.1:27017
```

**วิธีแก้:**
1. ตรวจสอบว่า MongoDB service ทำงานอยู่:
   ```bash
   # macOS
   brew services list
   
   # Linux
   sudo systemctl status mongod
   ```

2. เริ่มต้น service:
   ```bash
   # macOS
   brew services start mongodb-community
   
   # Linux
   sudo systemctl start mongod
   ```

3. ตรวจสอบ logs:
   ```bash
   # macOS
   tail -f /usr/local/var/log/mongodb/mongo.log
   
   # Linux
   sudo journalctl -u mongod -f
   ```

---

### ปัญหา 2: Port 27017 ถูกใช้งานอยู่

**อาการ:**
```
Error: Address already in use
```

**วิธีแก้:**
1. หา process ที่ใช้ port 27017:
   ```bash
   # macOS/Linux
   lsof -i :27017
   
   # หรือ
   netstat -an | grep 27017
   ```

2. หยุด process:
   ```bash
   # macOS
   brew services stop mongodb-community
   
   # Linux
   sudo systemctl stop mongod
   ```

3. หรือเปลี่ยน port ใน config file

---

### ปัญหา 3: Permission Denied

**อาการ:**
```
Error: Permission denied
```

**วิธีแก้:**
1. ตรวจสอบ permissions ของ data directory:
   ```bash
   ls -la /usr/local/var/mongodb
   ```

2. เปลี่ยน owner:
   ```bash
   sudo chown -R $(whoami) /usr/local/var/mongodb
   sudo chown -R $(whoami) /usr/local/var/log/mongodb
   ```

---

### ปัญหา 4: MongoDB Atlas Connection Failed

**อาการ:**
```
Error: Authentication failed
```

**วิธีแก้:**
1. ตรวจสอบ username/password ใน connection string
2. ตรวจสอบ IP whitelist ใน MongoDB Atlas
3. ตรวจสอบ network connectivity:
   ```bash
   ping cluster0.xxxxx.mongodb.net
   ```

---

### ปัญหา 5: Docker Container ไม่ทำงาน

**อาการ:**
```
Error: Container exited immediately
```

**วิธีแก้:**
1. ตรวจสอบ logs:
   ```bash
   docker logs mongodb
   ```

2. ตรวจสอบ volumes:
   ```bash
   docker volume ls
   ```

3. Restart container:
   ```bash
   docker restart mongodb
   ```

---

## 📚 ทรัพยากรเพิ่มเติม

- [MongoDB Documentation](https://docs.mongodb.com/)
- [MongoDB University](https://university.mongodb.com/)
- [MongoDB Community Forums](https://developer.mongodb.com/community/forums/)
- [MongoDB Atlas Documentation](https://docs.atlas.mongodb.com/)

---

## ✅ Checklist

- [ ] ติดตั้ง MongoDB สำเร็จ
- [ ] MongoDB service ทำงานอยู่
- [ ] เชื่อมต่อ MongoDB shell ได้
- [ ] ตั้งค่า environment variables
- [ ] Server เชื่อมต่อ Database ได้
- [ ] ทดสอบ basic operations

---

## 🎉 สรุป

หลังจากติดตั้ง MongoDB แล้ว:

1. ✅ MongoDB ทำงานอยู่
2. ✅ เชื่อมต่อได้ที่ `mongodb://localhost:27017`
3. ✅ พร้อมใช้งานกับ Application

**Next Steps:**
1. ตั้งค่า `.env` file
2. Start server
3. ตรวจสอบ database connection

