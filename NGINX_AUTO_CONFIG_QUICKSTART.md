# Quick Start: Automatic Nginx Configuration

## 🚀 5-Minute Setup

### 1. Set Environment Variables

```bash
echo "AUTO_CONFIGURE_NGINX=true" >> .env
echo "NGINX_CUSTOM_DOMAINS_DIR=/etc/nginx/sites-available/novumdesk-custom-domains" >> .env
```

### 2. Create Directory

```bash
sudo mkdir -p /etc/nginx/sites-available/novumdesk-custom-domains
sudo chown $USER:www-data /etc/nginx/sites-available/novumdesk-custom-domains
sudo chmod 775 /etc/nginx/sites-available/novumdesk-custom-domains
```

### 3. Update Nginx Config

Add this line to your main nginx config file (before any default server blocks):

```nginx
include /etc/nginx/sites-available/novumdesk-custom-domains/*.conf;
```

### 4. Set Up Sudo (Passwordless Nginx Commands)

```bash
sudo visudo
```

Add this line (replace `your-user` with your actual username):

```
your-user ALL=(ALL) NOPASSWD: /usr/sbin/nginx -t, /bin/systemctl reload nginx
```

### 5. Restart Your App

```bash
# Restart your Node.js application
pm2 restart novumdesk
# or
sudo systemctl restart novumdesk
```

## ✅ Test It

1. Go to your dashboard
2. Verify a custom domain
3. Check if nginx config was generated:
   ```bash
   ls -la /etc/nginx/sites-available/novumdesk-custom-domains/
   ```
4. Verify nginx reloaded:
   ```bash
   sudo nginx -t
   ```

## 🎉 Done!

New custom domains will now automatically get nginx configurations!

For optional SSL automation, see `NGINX_AUTO_CONFIGURATION_SETUP.md`

