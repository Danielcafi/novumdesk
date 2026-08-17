# Fix SSL Certificate Mismatch for Custom Domain

## 🔴 **Problem**

Firefox (and other browsers) are showing a security warning because:
- The nginx config is using the SSL certificate for `novumdesk.com`
- But the domain is `help.dumpvideodownloader.com`
- This causes a **certificate mismatch** - browsers block this as a security threat

## ✅ **Solution: Issue Proper SSL Certificate**

You need to issue an SSL certificate specifically for `help.dumpvideodownloader.com`.

### **Option 1: Manual SSL Certificate (Quick Fix)**

```bash
# Install certbot if not already installed
sudo apt install certbot python3-certbot-nginx

# Issue certificate for your custom domain
sudo certbot --nginx -d help.dumpvideodownloader.com

# This will:
# 1. Issue a Let's Encrypt certificate for the domain
# 2. Automatically update nginx config with correct certificate paths
# 3. Set up auto-renewal
```

After running this, certbot will automatically update your nginx config to use:
- Certificate: `/etc/letsencrypt/live/help.dumpvideodownloader.com/fullchain.pem`
- Key: `/etc/letsencrypt/live/help.dumpvideodownloader.com/privkey.pem`

### **Option 2: Enable Automatic SSL Provisioning**

If you want automatic SSL for future domains:

1. **Add to `.env`:**
```bash
AUTO_PROVISION_SSL=true
CERTBOT_ENABLED=true
CERTBOT_EMAIL=admin@novumdesk.com
```

2. **Set up passwordless sudo for certbot:**
```bash
sudo visudo
# Add: your-user ALL=(ALL) NOPASSWD: /usr/bin/certbot
```

3. **Re-verify the domain** - SSL will be automatically provisioned

### **Option 3: Update Existing Nginx Config Manually**

If you want to manually update the nginx config:

1. **First, issue the certificate:**
```bash
sudo certbot certonly --nginx -d help.dumpvideodownloader.com
```

2. **Update your nginx config** to use the correct certificate paths:
```nginx
server {
  listen 443 ssl http2;
  server_name help.dumpvideodownloader.com;
  
  # Use domain-specific certificate
  ssl_certificate /etc/letsencrypt/live/help.dumpvideodownloader.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/help.dumpvideodownloader.com/privkey.pem;
  
  # ... rest of config
}
```

3. **Test and reload:**
```bash
sudo nginx -t
sudo systemctl reload nginx
```

## 🔍 **Verify SSL Certificate**

After fixing, verify the certificate:

```bash
# Check certificate details
sudo certbot certificates

# Test SSL connection
openssl s_client -connect help.dumpvideodownloader.com:443 -servername help.dumpvideodownloader.com

# Or visit in browser - should show green lock icon
```

## ⚠️ **Important Notes**

1. **DNS Must Be Configured**: The domain must be pointing to your server (A record) before certbot can issue a certificate
2. **Port 80 Must Be Open**: Let's Encrypt needs to access port 80 for verification
3. **Auto-Renewal**: Certbot sets up automatic renewal, but you can test it:
   ```bash
   sudo certbot renew --dry-run
   ```

## 🎯 **Recommended Action**

**For immediate fix:**
```bash
sudo certbot --nginx -d help.dumpvideodownloader.com
```

This will:
- ✅ Issue a proper SSL certificate
- ✅ Update nginx config automatically
- ✅ Set up auto-renewal
- ✅ Fix the security warning

After this, the domain should work with HTTPS without security warnings!

