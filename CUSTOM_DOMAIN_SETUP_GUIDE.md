# Custom Domain Setup Guide - Complete Fix

This guide explains how to properly set up custom domains for your Novumdesk installation and addresses the current verification issues.

## 🔍 **Current Issue Analysis**

Based on your logs, the following is happening:
1. ✅ **A Record is working**: Domain `help.dumpvideodownloader.com` resolves to your server IP (`45.143.196.240`)
2. ❌ **TXT Record not found**: The verification TXT record is missing or not propagated
3. ❌ **Verification endpoint not accessible**: HTTP verification might be failing due to SSL or nginx configuration

## 📋 **What's Missing According to the Guide**

### 1. **Nginx Configuration** (CRITICAL)

Your nginx config (`vhost-wildcard.txt`) currently only accepts:
```nginx
server_name app.novumdesk.com *.novumdesk.com;
```

But according to the guide (Step 6), you need to accept custom domains. However, you can't hardcode each custom domain. Instead, you need a **default_server** configuration that catches all domains.

### 2. **SSL Certificate per Custom Domain** (CRITICAL)

The guide (Step 5) states you MUST issue SSL certificates per custom domain. Your wildcard cert for `*.novumdesk.com` won't work for `help.dumpvideodownloader.com`.

### 3. **Verification Flexibility**

The system should accept HTTP verification if routing is already working, even without TXT record.

## ✅ **Step-by-Step Fix**

### **STEP 1: Update Nginx Configuration**

You have two options:

#### **Option A: Default Server (Recommended for Multiple Custom Domains)**

Create a catch-all server block that handles all domains:

```nginx
# Default server block for all domains (including custom domains)
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    listen 443 ssl http2 default_server;
    listen [::]:443 ssl http2 default_server;

    # Use wildcard cert as fallback (will show cert warning, but allows connection)
    ssl_certificate /etc/letsencrypt/live/novumdesk.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/novumdesk.com/privkey.pem;

    # Accept all domains
    server_name _;

    # Allow Let's Encrypt challenges (for future SSL certs)
    location ~ /.well-known {
        auth_basic off;
        allow all;
    }

    # Proxy all requests to Node.js app
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

**Note**: This will work, but users will see SSL warnings until you set up per-domain certificates.

#### **Option B: Dynamic Server Blocks (Better but Complex)**

For production, you should dynamically generate nginx configs per custom domain and reload nginx when domains are verified.

### **STEP 2: Add DNS TXT Record**

Add this TXT record to your DNS provider:

```
Name/Host: _novumdesk-verification.help
Type: TXT
Value: 37k3mspzhob4hdt1bl9j8
```

**Important Notes**:
- For subdomains, the name should be `_novumdesk-verification.help` (not the full domain)
- Some DNS providers require: `_novumdesk-verification.help.dumpvideodownloader.com`
- Wait 5-60 minutes for DNS propagation

### **STEP 3: Verify Domain Setup**

Use the "Test DNS" button in the UI to check:
1. TXT record exists
2. A record resolves correctly
3. Routing is working

### **STEP 4: Manual Verification (If TXT Record is Taking Too Long)**

If DNS propagation is slow, you can manually verify since routing is already working:

1. Ensure the verification endpoint is accessible:
   ```
   https://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
   ```
   Should return: `37k3mspzhob4hdt1bl9j8`

2. If the endpoint works, the system should automatically accept HTTP verification.

### **STEP 5: Set Up SSL Certificate (Production Requirement)**

For production, you need SSL certificates per custom domain. Options:

#### **Option A: Let's Encrypt with Certbot**

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx

# Request certificate for custom domain
sudo certbot --nginx -d help.dumpvideodownloader.com

# Auto-renewal
sudo certbot renew --dry-run
```

#### **Option B: Cloudflare SSL (Easiest)**

If using Cloudflare:
1. Add domain to Cloudflare
2. Set SSL mode to "Full (strict)"
3. Cloudflare provides SSL automatically

#### **Option C: Traefik (Best for Auto-SSL)**

Traefik can automatically issue SSL certificates via Let's Encrypt for all domains.

## 🔧 **Quick Fixes to Try Now**

### **Fix 1: Test HTTP Verification**

1. Make sure your nginx allows the verification endpoint
2. Visit: `https://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt`
3. If it returns the token, HTTP verification should work

### **Fix 2: Manual Verification Endpoint**

I'll add an admin endpoint to manually verify domains if routing is confirmed.

### **Fix 3: Better Error Messages**

The system will now show exactly what's missing in the verification process.

## 📝 **Complete Checklist**

- [ ] DNS A Record points to server IP: `45.143.196.240` ✅ (Already done)
- [ ] DNS TXT Record added: `_novumdesk-verification.help` = `37k3mspzhob4hdt1bl9j8`
- [ ] Nginx accepts custom domain (update config)
- [ ] Verification endpoint accessible: `/.well-known/novumdesk-verification.txt`
- [ ] SSL certificate issued for custom domain (for production)
- [ ] Domain verified in dashboard

## 🐛 **Debugging**

Check logs:
```bash
# Nginx error logs
sudo tail -f /var/log/nginx/error.log

# Application logs
pm2 logs novumdesk

# DNS lookup
dig +short help.dumpvideodownloader.com
dig TXT _novumdesk-verification.help.dumpvideodownloader.com
```

## 🚀 **Next Steps**

1. **Immediate**: Update nginx config to accept custom domains
2. **Short-term**: Add TXT record and wait for propagation
3. **Production**: Set up automatic SSL certificate provisioning

