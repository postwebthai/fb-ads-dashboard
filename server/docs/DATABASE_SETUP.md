# 🗄️ Database Setup Guide

## Overview

This application uses **MongoDB** for persistent storage. All user data, licenses, and subscriptions are stored in the database instead of memory, ensuring data persistence across server restarts.

---

## Prerequisites

1. **MongoDB** installed and running
   - Local MongoDB: `mongodb://localhost:27017`
   - MongoDB Atlas: `mongodb+srv://username:password@cluster.mongodb.net/dbname`

---

## Setup Steps

### 1. Install MongoDB

#### macOS (using Homebrew)
```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

#### Linux (Ubuntu/Debian)
```bash
sudo apt-get update
sudo apt-get install -y mongodb
sudo systemctl start mongodb
sudo systemctl enable mongodb
```

#### Windows
Download and install from [MongoDB Download Center](https://www.mongodb.com/try/download/community)

#### Docker
```bash
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

---

### 2. Configure Environment Variables

Add MongoDB connection string to your `.env` file:

```env
# Database Configuration (MongoDB)
MONGODB_URI=mongodb://localhost:27017/fb-ads-dashboard
# Or for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/fb-ads-dashboard
MONGODB_DB_NAME=fb-ads-dashboard
```

**For MongoDB Atlas (Cloud):**
1. Create account at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a cluster
3. Create a database user
4. Whitelist your IP address
5. Get connection string: `mongodb+srv://username:password@cluster.mongodb.net/dbname`

---

### 3. Start Server

The server will automatically:
1. Connect to MongoDB
2. Create collections (if they don't exist)
3. Initialize default admin account

```bash
npm start
```

**Expected Output:**
```
[INFO] Database connected successfully
[INFO] Database connected, initializing default admin...
[INFO] Default admin account created
[SUCCESS] Server started successfully
```

---

## Database Collections

The application creates the following collections:

1. **users** - User accounts and authentication data
2. **licenses** - License keys and validation data
3. **subscriptions** - User subscription plans and usage
4. **sessions** - User session data (optional)

---

## Default Admin Account

On first startup, a default admin account is created:

- **Email**: `admin@example.com` (or `ADMIN_EMAIL` from `.env`)
- **Password**: `admin123456` (or `ADMIN_PASSWORD` from `.env`)

**⚠️ IMPORTANT:** Change the default password after first login!

---

## Verification

### 1. Check Database Connection

Visit: `http://localhost:3000/api/health`

Look for:
```json
{
  "database": {
    "connected": true,
    "host": "localhost",
    "port": 27017,
    "name": "fb-ads-dashboard"
  }
}
```

### 2. Check MongoDB

```bash
# Connect to MongoDB shell
mongo

# Or for newer versions
mongosh

# List databases
show dbs

# Use database
use fb-ads-dashboard

# List collections
show collections

# Check users
db.users.find().pretty()

# Check licenses
db.licenses.find().pretty()

# Check subscriptions
db.subscriptions.find().pretty()
```

---

## Troubleshooting

### Error: "Failed to connect to database"

**Possible Causes:**
1. MongoDB not running
2. Wrong connection string
3. Network/firewall issues

**Solutions:**
1. Check if MongoDB is running:
   ```bash
   # macOS/Linux
   brew services list
   # or
   sudo systemctl status mongodb
   
   # Docker
   docker ps | grep mongo
   ```

2. Test connection:
   ```bash
   mongosh mongodb://localhost:27017
   ```

3. Check connection string in `.env` file

---

### Error: "Database connection failed"

**Possible Causes:**
1. MongoDB server is down
2. Connection string is incorrect
3. Authentication failed (for MongoDB Atlas)

**Solutions:**
1. Restart MongoDB:
   ```bash
   # macOS/Linux
   brew services restart mongodb-community
   # or
   sudo systemctl restart mongodb
   
   # Docker
   docker restart mongodb
   ```

2. Verify connection string format:
   - Local: `mongodb://localhost:27017/fb-ads-dashboard`
   - Atlas: `mongodb+srv://username:password@cluster.mongodb.net/fb-ads-dashboard`

3. For MongoDB Atlas:
   - Check IP whitelist
   - Verify username/password
   - Check network access

---

### Error: "Authentication failed"

**Possible Causes:**
1. Wrong username/password
2. User doesn't have permissions

**Solutions:**
1. Verify credentials in connection string
2. Create new database user in MongoDB Atlas
3. Grant appropriate permissions

---

## Migration from In-Memory Storage

If you were using the application before Database Integration:

1. **No migration needed** - The application will start fresh with the database
2. **Users** - Need to register again
3. **Licenses** - Need to be created again
4. **Subscriptions** - Need to be created again

**Note:** This is expected behavior. The database provides persistent storage, but existing in-memory data cannot be migrated automatically.

---

## Backup and Restore

### Backup Database

```bash
# Local MongoDB
mongodump --uri="mongodb://localhost:27017/fb-ads-dashboard" --out=/path/to/backup

# MongoDB Atlas
mongodump --uri="mongodb+srv://username:password@cluster.mongodb.net/fb-ads-dashboard" --out=/path/to/backup
```

### Restore Database

```bash
# Local MongoDB
mongorestore --uri="mongodb://localhost:27017/fb-ads-dashboard" /path/to/backup/fb-ads-dashboard

# MongoDB Atlas
mongorestore --uri="mongodb+srv://username:password@cluster.mongodb.net/fb-ads-dashboard" /path/to/backup/fb-ads-dashboard
```

---

## Production Recommendations

1. **Use MongoDB Atlas** for production (managed service)
2. **Enable authentication** (username/password)
3. **Enable SSL/TLS** for secure connections
4. **Set up regular backups**
5. **Monitor database performance**
6. **Use connection pooling** (already configured)
7. **Set up indexes** (already configured in models)

---

## Additional Resources

- [MongoDB Documentation](https://docs.mongodb.com/)
- [Mongoose Documentation](https://mongoosejs.com/docs/)
- [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)

---

## Summary

✅ **Database Integration Complete!**

- All data is now stored in MongoDB
- Data persists across server restarts
- No data loss when server crashes
- Scalable and production-ready

**Next Steps:**
1. Set up MongoDB (local or Atlas)
2. Configure `.env` file
3. Start server
4. Verify connection
5. Change default admin password

