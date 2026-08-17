# How to Update Your Existing default.conf for Custom Domain Support

## 🎯 The Situation

You already have `/etc/nginx/sites-enabled/default.conf` with a `default_server` directive. Instead of creating a duplicate, we'll **update the existing default.conf** to proxy requests to your Express app.

---

## ✅ Solution: Update Existing default.conf

### **Step 1: Check Your Current default.conf**

```bash
cat /etc/nginx/sites-enabled/default.conf
```

It probably looks something like this:

```nginx
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    
    root /var/www/html;
    index index.html index.htm;
    
    location / {
        try_files $uri $uri/ =404;
    }
}
```

---

### **Step 2: Update default.conf to Proxy to Your Express App**

Replace the content of `/etc/nginx/sites-enabled/default.conf` with this:

```nginx
# ============================================================================
# DEFAULT SERVER - Catches all unmatched domains
# ============================================================================
# This server block catches any domain that doesn't match specific blocks
# It proxies to the Express app which handles custom domain routing
# ============================================================================

# HTTP Default Server (Port 80)
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    
    # Accept all domains that don't match specific server blocks
    server_name _;
    
    # Logging
    access_log /var/log/nginx/default-access.log;
    error_log /var/log/nginx/default-error.log;
    
    # CRITICAL: Allow verification endpoint for ANY domain
    # This enables HTTP verification to work before domain is verified
    location ~ ^/.well-known {
        auth_basic off;
        allow all;
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # Proxy all other requests to Node.js app
    # Your Express app will handle routing based on hostname
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# HTTPS Default Server (Port 443)
server {
    listen 443 ssl http2 default_server;
    listen [::]:443 ssl http2 default_server;
    
    # Use your wildcard cert as fallback
    # UPDATE THESE PATHS to match your SSL certificate location
    ssl_certificate /etc/letsencrypt/live/novumdesk.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/novumdesk.com/privkey.pem;
    
    # Accept all domains
    server_name _;
    
    # Logging
    access_log /var/log/nginx/default-ssl-access.log;
    error_log /var/log/nginx/default-ssl-error.log;
    
    # Allow verification endpoint (HTTPS)
    location ~ ^/.well-known {
        auth_basic off;
        allow all;
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
    
    # Proxy all other requests
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
    }
}
```

---

### **Step 3: Update SSL Certificate Paths**

In the HTTPS server block above, update these lines with your actual SSL certificate paths:

```nginx
ssl_certificate /etc/letsencrypt/live/novumdesk.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/novumdesk.com/privkey.pem;
```

**To find your SSL cert paths:**
```bash
sudo ls -la /etc/letsencrypt/live/
```

---

### **Step 4: Test and Reload**

```bash
# Test nginx configuration
sudo nginx -t

# If test passes, reload nginx
sudo systemctl reload nginx
```

---

## 🎯 Complete Deployment Steps

### **1. Update default.conf**

```bash
# Backup existing default.conf
sudo cp /etc/nginx/sites-enabled/default.conf /etc/nginx/sites-enabled/default.conf.backup

# Edit default.conf
sudo nano /etc/nginx/sites-enabled/default.conf

# Paste the updated configuration from above
# Update SSL certificate paths
# Save and exit (Ctrl+X, Y, Enter)
```

### **2. Update Your Novumdesk Vhost**

Use the `vhost-no-default-server.txt` file I just created (without default_server keyword)

### **3. Test Configuration**

```bash
sudo nginx -t
```

**Expected output:**
```
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
```

### **4. Reload Nginx**

```bash
sudo systemctl reload nginx
```

### **5. Test Verification Endpoint**

```bash
# Test with a custom domain
curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt

# Should return the verification token from your Express app
```

---

## 📊 How It Works Together

### **Request Flow:**

1. **Request comes in:** `http://help.example.com/.well-known/novumdesk-verification.txt`

2. **Nginx checks server blocks in order:**
   - ❌ Not `app.novumdesk.com` → Skip
   - ❌ Not `*.novumdesk.com` → Skip
   - ❌ Not `help.dumpvideodownloader.com` → Skip
   - ✅ **Matches `default_server` in default.conf** → Route here!

3. **default.conf proxies to Express app:**
   ```nginx
   location ~ ^/.well-known {
       proxy_pass http://127.0.0.1:5000;
       proxy_set_header Host $host;  # Passes help.example.com
   }
   ```

4. **Express app receives request:**
   - Hostname: `help.example.com`
   - Path: `/.well-known/novumdesk-verification.txt`
   - Returns verification token

5. **Verification succeeds!** ✅

---

## ⚠️ Important Notes

### **About SSL Warnings:**

The HTTPS default_server will use your wildcard cert (`*.novumdesk.com`), which will cause SSL warnings for custom domains until they get their own certificates.

**This is expected and OK for verification!** The HTTP verification endpoint works fine without SSL.

### **About CloudPanel:**

If you're using CloudPanel:

1. **Update default.conf** through CloudPanel's file manager or SSH
2. **Update your Novumdesk vhost** through CloudPanel's vhost editor
3. Use `vhost-no-default-server.txt` (the one WITHOUT default_server keyword)

---

## 🧪 Testing Checklist

After updating both files:

- [ ] `sudo nginx -t` passes
- [ ] Nginx reloaded successfully
- [ ] `app.novumdesk.com` still works
- [ ] Org subdomains (e.g., `test.novumdesk.com`) still work
- [ ] Verification endpoint works for custom domain:
  ```bash
  curl http://newdomain.com/.well-known/novumdesk-verification.txt
  ```
- [ ] Can verify a new custom domain in dashboard

---

## 🎉 Expected Results

After this setup:

1. ✅ Your existing default.conf handles unmatched domains
2. ✅ Your Novumdesk vhost handles specific domains
3. ✅ No duplicate default_server errors
4. ✅ HTTP verification works for any custom domain
5. ✅ No circular dependency issues

---

## 🆘 Troubleshooting

### **Error: "nginx: [emerg] bind() failed"**

Another service is using port 80/443:
```bash
sudo lsof -i :80
sudo lsof -i :443
```

### **Error: "nginx: [emerg] SSL_CTX_use_PrivateKey_file() failed"**

SSL certificate paths are wrong. Check:
```bash
sudo ls -la /etc/letsencrypt/live/
```

### **Verification endpoint returns 404**

Check Express app logs:
```bash
pm2 logs novumdesk
```

Ensure the route is defined in your Express app.

---

## 📞 Summary

**Two files to update:**

1. **`/etc/nginx/sites-enabled/default.conf`** - Update to proxy to Express app
2. **Your Novumdesk vhost** - Use `vhost-no-default-server.txt` (no default_server keyword)

**Result:** HTTP verification works for all custom domains without conflicts!
