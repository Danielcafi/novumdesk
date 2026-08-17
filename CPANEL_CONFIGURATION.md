# Novumdesk Portal - cPanel Configuration Guide

## Prerequisites
- cPanel hosting with Node.js support
- SSH access to your server
- Domain pointing to your cPanel hosting

## 1. cPanel Setup

### Enable Node.js
1. Log into your cPanel
2. Go to **Software** → **Node.js Selector**
3. Create a new Node.js application:
   - **Node.js Version**: 18.x or higher
   - **Application Root**: `/home/username/novumdesk` (replace username with your cPanel username)
   - **Application URL**: `app.novumdesk.com` (or your domain)
   - **Application Startup File**: `dist/index.js`

### Environment Variables
In the Node.js application settings, add these environment variables:
```
NODE_ENV=production
PORT=5000
DATABASE_URL=postgresql://novumdesk:novumportal4044@localhost:5432/novumdesk
JWT_SECRET=your_super_secure_jwt_secret_key_here
```

## 2. Database Setup

### PostgreSQL Database
1. In cPanel, go to **Databases** → **PostgreSQL Databases**
2. Create a new database: `novumdesk`
3. Create a new user: `novumdesk`
4. Set password: `novumportal4044`
5. Add the user to the database with all privileges

### Database Connection
Your database connection string should be:
```
postgresql://novumdesk:novumportal4044@localhost:5432/novumdesk
```

## 3. File Upload

### Upload Your Application
1. Use cPanel File Manager or SFTP
2. Upload your application to `/home/username/novumdesk/`
3. Make sure all files are uploaded correctly

### Install Dependencies
1. In cPanel, go to **Software** → **Terminal**
2. Navigate to your application directory:
   ```bash
   cd /home/username/novumdesk
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Build the application:
   ```bash
   npm run build
   ```

## 4. Nginx Configuration

### Custom Nginx Configuration
Use the provided `vhost.txt` template in your cPanel:

1. Go to **Software** → **Nginx Configuration**
2. Create a new configuration for your domain
3. Use the content from `vhost.txt` as your template
4. Replace the placeholders:
   - `{{ssl_certificate_key}}` → Your SSL certificate key path
   - `{{ssl_certificate}}` → Your SSL certificate path
   - `{{root}}` → `/home/username/novumdesk`
   - `{{app_port}}` → `5000`
   - `{{nginx_access_log}}` → `/home/username/logs/app.novumdesk.com.access.log`
   - `{{nginx_error_log}}` → `/home/username/logs/app.novumdesk.com.error.log`

### Key Configuration Points:
- **Port**: Your Node.js app runs on port 5000
- **Static Files**: `/uploads` directory for file uploads
- **API Routes**: `/api` routes are proxied to your Node.js app
- **Security Headers**: Added for better security

## 5. SSL Certificate

### Let's Encrypt SSL
1. In cPanel, go to **Security** → **SSL/TLS**
2. Click **Let's Encrypt™**
3. Add your domain: `app.novumdesk.com`
4. Enable **Force HTTPS Redirect**

## 6. File Permissions

### Set Correct Permissions
```bash
# In cPanel Terminal
cd /home/username/novumdesk

# Set permissions for uploads directory
mkdir -p uploads/profiles
chmod 755 uploads
chmod 755 uploads/profiles

# Set permissions for the application
chmod 755 dist/
chmod 644 dist/index.js
```

## 7. Process Management

### PM2 Setup (if available)
If you have SSH access, you can use PM2:
```bash
# Install PM2 globally
npm install -g pm2

# Start your application
pm2 start ecosystem.config.cjs

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
```

### Alternative: cPanel Process Manager
If PM2 is not available, use cPanel's built-in process manager:
1. Go to **Software** → **Node.js Selector**
2. Start your application from there
3. Monitor it in the same section

## 8. Testing Your Application

### Check Application Status
1. Visit your domain: `https://app.novumdesk.com`
2. Check if the application loads correctly
3. Test API endpoints: `https://app.novumdesk.com/api/auth/user`

### Monitor Logs
1. **Application Logs**: Check in cPanel → **Node.js Selector** → **Logs**
2. **Nginx Logs**: Check in cPanel → **Metrics** → **Error Logs**
3. **Database Logs**: Check in cPanel → **PostgreSQL** → **Logs**

## 9. Troubleshooting

### Common Issues

**Application won't start:**
- Check Node.js version (should be 18+)
- Verify all environment variables are set
- Check if the build was successful (`npm run build`)

**Database connection issues:**
- Verify PostgreSQL is running
- Check database credentials
- Ensure database exists and user has permissions

**Static files not loading:**
- Check file permissions on uploads directory
- Verify Nginx configuration for `/uploads` location
- Ensure files are uploaded to correct directory

**SSL issues:**
- Verify SSL certificate is installed
- Check if HTTPS redirect is working
- Ensure Let's Encrypt certificate is valid

### Debug Commands
```bash
# Check if Node.js app is running
ps aux | grep node

# Check port 5000
netstat -tlnp | grep 5000

# Check application logs
tail -f /home/username/logs/app.novumdesk.com.error.log

# Test database connection
psql -h localhost -U novumdesk -d novumdesk
```

## 10. Maintenance

### Update Application
```bash
cd /home/username/novumdesk
git pull origin main
npm install
npm run build
# Restart your Node.js application in cPanel
```

### Backup Database
1. In cPanel, go to **Databases** → **PostgreSQL**
2. Use **phpPgAdmin** to backup your database
3. Or use command line: `pg_dump novumdesk > backup.sql`

### Monitor Performance
- Check cPanel → **Metrics** → **Resource Usage**
- Monitor database performance
- Check application logs regularly

---

**Your Novumdesk portal should now be live at `https://app.novumdesk.com`!**
