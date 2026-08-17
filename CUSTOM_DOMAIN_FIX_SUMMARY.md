# Custom Domain Setup - Complete Fix Summary

## 🎯 **The Problem**

Your custom domain `help.dumpvideodownloader.com` isn't working because:
1. ✅ DNS A record is configured correctly (points to `45.143.196.240`)
2. ❌ Nginx doesn't accept requests for the custom domain
3. ❌ Verification TXT record not found (or not propagated)
4. ⚠️ Multiple apps share the same VPS server

## ✅ **The Solution**

Since multiple apps share your VPS, we can't use a catch-all `default_server`. Instead, we'll add **specific server blocks for each custom domain**.

## 📋 **Immediate Steps to Fix**

### **Step 1: Add Nginx Server Block**

Add this server block to your nginx configuration file (e.g., `/etc/nginx/sites-available/novumdesk` or wherever your main config is):

```nginx
# Custom domain: help.dumpvideodownloader.com
server {
  listen 80;
  listen [::]:80;
  listen 443 ssl http2;
  listen [::]:443 ssl http2;
  ssl_certificate /etc/letsencrypt/live/novumdesk.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/novumdesk.com/privkey.pem;
  server_name help.dumpvideodownloader.com;
  
  # Allow HTTP temporarily (for verification endpoint)
  # Comment out HTTPS redirect until verification works:
  # if ($scheme != "https") {
  #   rewrite ^ https://$host$uri permanent;
  # }

  location ~ /.well-known {
    auth_basic off;
    allow all;
  }

  location / {
    proxy_pass http://127.0.0.1:5000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location /api {
    proxy_pass http://127.0.0.1:5000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

**Place this block AFTER** your `app.novumdesk.com` and `*.novumdesk.com` blocks but BEFORE any default/catch-all blocks.

### **Step 2: Test Nginx Configuration**

```bash
sudo nginx -t
```

### **Step 3: Reload Nginx**

```bash
sudo systemctl reload nginx
```

### **Step 4: Test Verification Endpoint**

```bash
curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
```

Should return: `37k3mspzhob4hdt1bl9j8`

### **Step 5: Verify Domain in Dashboard**

1. Go to Novumdesk dashboard → Settings → Custom Domain
2. Click "Test DNS" to check configuration
3. Click "Verify Domain" to verify
   - OR use "Manual Verify" if routing is confirmed working

### **Step 6: Add TXT Record (Optional but Recommended)**

Add this DNS record to prove domain ownership:

```
Name/Host: _novumdesk-verification.help
Type: TXT
Value: 37k3mspzhob4hdt1bl9j8
```

Wait 5-60 minutes for DNS propagation, then verify.

### **Step 7: Enable HTTPS Redirect**

After verification works, uncomment the HTTPS redirect in nginx config:

```nginx
if ($scheme != "https") {
  rewrite ^ https://$host$uri permanent;
}
```

Then reload nginx: `sudo systemctl reload nginx`

### **Step 8: Set Up SSL Certificate (Production)**

For production, issue a proper SSL certificate:

```bash
sudo certbot --nginx -d help.dumpvideodownloader.com
```

This will:
- Issue a Let's Encrypt certificate
- Update nginx config automatically
- Enable HTTPS redirect

## 🔧 **For Future Custom Domains**

### **Option A: Manual (Simple)**

For each new custom domain:
1. Add a server block like above
2. Change `server_name` to the new domain
3. Reload nginx

### **Option B: Auto-Generated (Better for Multiple Domains)**

Use the provided script:

```bash
# Generate nginx config for all verified custom domains
./scripts/generate-nginx-custom-domains.sh

# Review and append to your config
./scripts/generate-nginx-custom-domains.sh >> /etc/nginx/sites-available/novumdesk

# Test and reload
sudo nginx -t && sudo systemctl reload nginx
```

See `NGINX_CUSTOM_DOMAIN_SETUP.md` for full details.

## ✅ **What Changed**

1. **Improved verification logic** - Now tries HTTP and HTTPS
2. **Manual verification endpoint** - Bypass DNS checks if routing works
3. **Better error messages** - Shows exactly what's missing
4. **Nginx configuration guide** - Safe for shared servers
5. **Auto-generation script** - For managing multiple domains

## 📝 **Files Created/Updated**

- `current-vhost.txt` - Updated with instructions for custom domains
- `custom-domain-help.dumpvideodownloader.com.conf` - Ready-to-use config
- `scripts/generate-nginx-custom-domains.sh` - Auto-generation script
- `NGINX_CUSTOM_DOMAIN_SETUP.md` - Complete setup guide
- `CUSTOM_DOMAIN_SETUP_GUIDE.md` - General troubleshooting guide
- `server/routes.ts` - Improved verification logic
- `client/src/components/organization/CustomDomainManager.tsx` - Better UI

## 🚀 **Quick Start**

1. **Add nginx server block** (see Step 1 above)
2. **Reload nginx**: `sudo systemctl reload nginx`
3. **Test verification endpoint**: `curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt`
4. **Verify in dashboard** - Use "Manual Verify" button since routing is working
5. **Set up SSL**: `sudo certbot --nginx -d help.dumpvideodownloader.com`

That's it! Your custom domain should now work.

