# Troubleshooting Guide

## Common Issues and Solutions

---

## Server Issues

### Server Won't Start

**Problem:** Server fails to start or crashes immediately.

**Solutions:**

1. **Check Environment Variables**
   ```bash
   # Verify .env file exists
   ls -la server/.env
   
   # Check required variables
   cat server/.env | grep -E "FACEBOOK_ACCESS_TOKEN|FACEBOOK_AD_ACCOUNT_ID"
   ```

2. **Check Port Availability**
   ```bash
   # Check if port 3000 is in use
   lsof -ti:3000
   
   # Kill process if needed
   kill -9 $(lsof -ti:3000)
   
   # Or change port in .env
   PORT=3001
   ```

3. **Check Dependencies**
   ```bash
   cd server
   npm install
   ```

4. **Check Node.js Version**
   ```bash
   node --version  # Should be 16.x or higher
   npm --version
   ```

5. **Check Logs**
   ```bash
   # If using PM2
   pm2 logs fb-ads-dashboard
   
   # Or check console output
   node server.js
   ```

---

### Server Crashes After Startup

**Problem:** Server starts but crashes after a few requests.

**Solutions:**

1. **Check Memory Usage**
   ```bash
   # Monitor memory
   free -h
   
   # Check Node.js memory
   node --max-old-space-size=4096 server.js
   ```

2. **Check Facebook API Rate Limits**
   - Verify Access Token is valid
   - Check Facebook API rate limits
   - Implement better error handling

3. **Check Error Logs**
   ```bash
   # View recent errors
   tail -f server/logs/error.log
   
   # Or PM2 logs
   pm2 logs fb-ads-dashboard --err
   ```

---

## API Issues

### 401 Unauthorized

**Problem:** API returns 401 Unauthorized error.

**Solutions:**

1. **Check API Key** (if enabled)
   ```bash
   # Verify API key in request
   curl -H "X-API-Key: your_api_key" http://localhost:3000/api/health
   ```

2. **Check Environment Variables**
   ```bash
   # Verify API_KEY is set (if using)
   echo $API_KEY
   ```

3. **Disable API Key** (if not needed)
   - Comment out API key middleware in `server.js`

---

### 400 Bad Request

**Problem:** API returns 400 Bad Request with validation errors.

**Solutions:**

1. **Check Query Parameters**
   - Verify date format: `YYYY-MM-DD`
   - Verify preset values: `today`, `yesterday`, `last_7d`, etc.
   - Verify date range: `since` must be before `until`

2. **Check Request Format**
   ```bash
   # Example correct request
   curl "http://localhost:3000/api/ads?preset=last_7d"
   ```

---

### 429 Too Many Requests

**Problem:** API returns 429 Rate Limit Exceeded.

**Solutions:**

1. **Wait for Rate Limit Reset**
   - Default: 15 minutes
   - Check `RateLimit-Reset` header

2. **Increase Rate Limits** (if needed)
   - Edit `server.js` rate limit configuration
   - Adjust limits based on your needs

3. **Use Caching**
   - Add `noCache=false` to reuse cached data

---

### 500 Internal Server Error

**Problem:** API returns 500 Internal Server Error.

**Solutions:**

1. **Check Server Logs**
   ```bash
   # View error logs
   pm2 logs fb-ads-dashboard --err
   ```

2. **Check Facebook API**
   - Verify Access Token is valid
   - Check Facebook API status
   - Verify Ad Account ID is correct

3. **Check Environment Variables**
   ```bash
   # Verify all required variables are set
   cat server/.env
   ```

4. **Check Memory**
   - Server may be out of memory
   - Restart server

---

## Facebook API Issues

### Invalid Access Token

**Problem:** Facebook API returns invalid token error.

**Solutions:**

1. **Verify Access Token**
   ```bash
   # Test token
   curl "https://graph.facebook.com/v22.0/me?access_token=YOUR_TOKEN"
   ```

2. **Check Token Permissions**
   - Token must have `ads_read` permission
   - Token must be long-lived (not expired)

3. **Regenerate Token**
   - Generate new token in Facebook App settings
   - Update `.env` file

---

### Invalid Ad Account ID

**Problem:** Facebook API returns invalid ad account error.

**Solutions:**

1. **Verify Ad Account ID Format**
   - Should be numeric: `123456789`
   - Not: `act_123456789`

2. **Check Account Access**
   - Verify token has access to the account
   - Check account permissions

3. **Get Correct Account ID**
   ```bash
   # Get account ID
   curl "https://graph.facebook.com/v22.0/me/adaccounts?access_token=YOUR_TOKEN"
   ```

---

### No Data Returned

**Problem:** API returns empty data or no ads.

**Solutions:**

1. **Check Date Range**
   - Verify date range has data
   - Try different date ranges

2. **Check Ad Account**
   - Verify account has active ads
   - Check ad status in Facebook Ads Manager

3. **Check API Response**
   ```bash
   # Test API directly
   curl "http://localhost:3000/api/ads?preset=last_7d"
   ```

4. **Enable Debug Logging**
   - Check server logs for Facebook API responses
   - Verify API calls are successful

---

## Frontend Issues

### Dashboard Shows "No Data"

**Problem:** Dashboard loads but shows no data.

**Solutions:**

1. **Check Browser Console**
   - Open Developer Tools (F12)
   - Check for errors in Console tab
   - Check Network tab for failed requests

2. **Check API URL**
   ```javascript
   // Verify API_BASE_URL in index.html
   var API_BASE_URL = 'http://localhost:3000/api';
   ```

3. **Check CORS**
   - Verify server CORS is enabled
   - Check browser console for CORS errors

4. **Check Server Status**
   ```bash
   # Test API endpoint
   curl http://localhost:3000/api/health
   ```

---

### CORS Error

**Problem:** Browser shows CORS error in console.

**Solutions:**

1. **Check Server CORS Configuration**
   - Verify CORS is enabled in `server.js`
   - Check `ALLOWED_ORIGINS` in `.env`

2. **Use Same Origin**
   - Serve frontend from same domain as API
   - Or use proper CORS configuration

3. **Check Browser**
   - Try different browser
   - Clear browser cache

---

### API Connection Failed

**Problem:** Frontend cannot connect to API.

**Solutions:**

1. **Check Server is Running**
   ```bash
   # Verify server is running
   curl http://localhost:3000/api/health
   ```

2. **Check Port**
   - Verify server is on correct port
   - Check firewall settings

3. **Check URL**
   - Verify `API_BASE_URL` is correct
   - Check for typos

4. **Check Network**
   - Verify localhost is accessible
   - Check if port is blocked

---

## Cache Issues

### Stale Data

**Problem:** API returns old/cached data.

**Solutions:**

1. **Force Refresh**
   ```bash
   # Add noCache parameter
   curl "http://localhost:3000/api/ads?preset=last_7d&noCache=true"
   ```

2. **Clear Cache**
   ```bash
   # Restart server to clear cache
   pm2 restart fb-ads-dashboard
   ```

3. **Reduce Cache Time**
   - Decrease `CACHE_TIME` in `.env`
   - Default: 300 seconds (5 minutes)

---

## Performance Issues

### Slow Response Times

**Problem:** API responses are slow.

**Solutions:**

1. **Check Cache Hit Rate**
   ```bash
   # Check metrics
   curl http://localhost:3000/api/metrics
   ```

2. **Optimize Date Range**
   - Use smaller date ranges
   - Use presets instead of custom dates

3. **Check Facebook API**
   - Facebook API may be slow
   - Check Facebook API status

4. **Increase Cache Time**
   - Increase `CACHE_TIME` for better performance
   - Reduce API calls

---

### High Memory Usage

**Problem:** Server uses too much memory.

**Solutions:**

1. **Check Cache Size**
   ```bash
   # View cache stats
   curl http://localhost:3000/api/health
   ```

2. **Reduce Cache Max Size**
   - Decrease `CACHE_MAX_SIZE` in `.env`
   - Default: 1000 entries

3. **Clear Cache**
   ```bash
   # Restart server
   pm2 restart fb-ads-dashboard
   ```

4. **Monitor Memory**
   ```bash
   # Check memory usage
   pm2 monit
   ```

---

## Logging Issues

### No Logs Appearing

**Problem:** Logs are not being generated.

**Solutions:**

1. **Check Log Level**
   - Verify `NODE_ENV` is set correctly
   - Check logger configuration

2. **Check Log Directory**
   - Verify log directory exists
   - Check permissions

3. **Check PM2 Logs**
   ```bash
   # View PM2 logs
   pm2 logs fb-ads-dashboard
   ```

---

## Getting Help

If you're still experiencing issues:

1. **Check Logs**
   - Server logs
   - Browser console
   - PM2 logs

2. **Check Documentation**
   - API Documentation
   - Deployment Guide
   - README

3. **Verify Configuration**
   - Environment variables
   - Server configuration
   - Facebook API settings

4. **Test Endpoints**
   ```bash
   # Health check
   curl http://localhost:3000/api/health
   
   # Test API
   curl "http://localhost:3000/api/ads?preset=last_7d"
   ```

---

## Useful Commands

```bash
# Check server status
pm2 status

# View logs
pm2 logs fb-ads-dashboard

# Restart server
pm2 restart fb-ads-dashboard

# Check port
lsof -ti:3000

# Test API
curl http://localhost:3000/api/health

# Check environment
cat server/.env

# Monitor memory
pm2 monit
```

