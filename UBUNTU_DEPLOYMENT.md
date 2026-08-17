# Novumdesk Portal - Ubuntu VPS Deployment Guide

## Prerequisites
- Ubuntu VPS with root/sudo access
- Domain name pointing to your VPS IP
- Git repository with your code

## 1. Server Setup

### Update System
```bash
sudo apt update && sudo apt upgrade -y
```

### Install Required Software
```bash
# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib -y

# Install Nginx
sudo apt install nginx -y

# Install PM2 for process management
sudo npm install -g pm2

# Install Git
sudo apt install git -y
```

### Configure PostgreSQL
```bash
# Switch to postgres user
sudo -u postgres psql

# Create database and user
CREATE DATABASE novumdesk;
CREATE USER novumdesk WITH PASSWORD 'novumportal4044';
GRANT ALL PRIVILEGES ON DATABASE novumdesk TO novumdesk;
\q
```

## 2. Deploy Application

### Clone Repository
```bash
# Create app directory
sudo mkdir -p /var/www/novumdesk
sudo chown $USER:$USER /var/www/novumdesk
cd /var/www/novumdesk

# Clone your repository
git clone https://github.com/yourusername/novumdesk-portal.git .

# Install dependencies
npm install
```

### Environment Configuration
```bash
# Create environment file
cp env.example .env

# Edit environment variables
nano .env
```

**Required .env variables:**
```env
# Database
DATABASE_URL="postgresql://novumdesk:your_secure_password@localhost:5432/novumdesk"

# JWT Secret
JWT_SECRET="your_super_secure_jwt_secret_key_here"

# Server
PORT=5000
NODE_ENV=production

# Optional: Email (if using SMTP)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"
```

### Build Application
```bash
# Build the application (both client and server)
npm run build

# Verify the build output
ls -la dist/

# Run database migrations (if you have them)
npm run db:push
```

## 3. Configure Nginx

### Create Nginx Configuration
```bash
sudo nano /etc/nginx/sites-available/novumdesk
```

**Nginx configuration:**
```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com www.your-domain.com;

    # SSL Configuration (use Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;

    # Main application
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Static files
    location /uploads {
        alias /var/www/novumdesk/uploads;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Enable Site
```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/novumdesk /etc/nginx/sites-enabled/

# Remove default site
sudo rm /etc/nginx/sites-enabled/default

# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

## 4. SSL Certificate (Let's Encrypt)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Get SSL certificate
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# Test auto-renewal
sudo certbot renew --dry-run
```

## 5. PM2 Process Management

### Create PM2 Configuration
```bash
# The ecosystem.config.cjs file is already included in the repository
# No need to create it manually
```

**PM2 configuration (ecosystem.config.cjs):**
```javascript
module.exports = {
  apps: [{
    name: 'novumdesk',
    script: 'dist/index.js',
    cwd: '/var/www/novumdesk',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    },
    error_file: '/var/log/pm2/novumdesk-error.log',
    out_file: '/var/log/pm2/novumdesk-out.log',
    log_file: '/var/log/pm2/novumdesk.log'
  }]
};
```

### Start Application
```bash
# Create log directory
sudo mkdir -p /var/log/pm2
sudo chown $USER:$USER /var/log/pm2

# Start with PM2
pm2 start ecosystem.config.cjs

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp $HOME
```

## 6. Firewall Configuration

```bash
# Enable UFW
sudo ufw enable

# Allow SSH
sudo ufw allow ssh

# Allow HTTP and HTTPS
sudo ufw allow 'Nginx Full'

# Allow PostgreSQL (if needed from external)
sudo ufw allow 5432
```

## 7. Database Setup

```bash
# Run database setup (if you have a setup script)
npm run db:setup

# Or manually create tables using your schema
```

## 8. Final Steps

### Test Application
```bash
# Check if application is running
pm2 status

# Check logs
pm2 logs novumdesk

# Check Nginx status
sudo systemctl status nginx
```

### Access Your Application
- Visit: `https://your-domain.com`
- Check SSL: `https://www.ssllabs.com/ssltest/`

## 9. Maintenance Commands

### Update Application
```bash
cd /var/www/novumdesk
git pull origin main
npm install
npm run build
pm2 restart novumdesk
```

### Fix Path Resolution Issues
If you encounter path resolution errors, rebuild the application:
```bash
cd /var/www/novumdesk
git pull origin main
npm run build
pm2 restart novumdesk
```

**Common Error Fix:**
If you see `TypeError [ERR_INVALID_ARG_TYPE]: The "paths[0]" argument must be of type string. Received undefined`, this is caused by `import.meta.dirname` being undefined in production builds. The latest code fixes this issue.

**Frontend Not Loading Fix:**
If you see `{"message":"Organization not found","identifier":"app"}` instead of the frontend, this is caused by the organization routing middleware. The latest code fixes this by allowing the main domain to serve the frontend without requiring an organization identifier.

**Domain Structure:**
- **Main App**: `app.novumdesk.com` - Main dashboard for organization management
- **Organization Subdomains**: `{org-subdomain}.novumdesk.com` - Organization-specific dashboards
- **Public Pages**: `{org-subdomain}.novumdesk.com/public/*` - Public help centers and contact forms

**DNS Configuration Required:**
```
app.novumdesk.com → Your server IP
*.novumdesk.com → Your server IP (wildcard for organization subdomains)
```

### View Logs
```bash
# Application logs
pm2 logs novumdesk

# Nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Restart Services
```bash
# Restart application
pm2 restart novumdesk

# Restart Nginx
sudo systemctl restart nginx

# Restart PostgreSQL
sudo systemctl restart postgresql
```

## 10. Security Checklist

- [ ] Change default PostgreSQL password
- [ ] Use strong JWT secret
- [ ] Configure firewall properly
- [ ] Enable automatic security updates
- [ ] Regular backups of database
- [ ] Monitor application logs

## Troubleshooting

### Common Issues

**Application won't start:**
```bash
pm2 logs novumdesk
# Check for missing dependencies or environment variables
```

**Database connection issues:**
```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Test connection
psql -h localhost -U novumdesk -d novumdesk
```

**Nginx issues:**
```bash
# Test configuration
sudo nginx -t

# Check error logs
sudo tail -f /var/log/nginx/error.log
```

**SSL issues:**
```bash
# Renew certificate
sudo certbot renew
```

---

**Your Novumdesk portal should now be live at `https://your-domain.com`!**
