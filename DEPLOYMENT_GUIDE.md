# Step-by-Step Deployment Guide for Your Setup

## 🎯 Your Current Situation

**Current default.conf:**
- Rejects ALL unmatched domains with `return 444`
- Blocks SSL with `ssl_reject_handshake on`
- **This is preventing HTTP verification from working!**

**Available SSL Certificates:**
- ✅ `/etc/letsencrypt/live/help.dumpvideodownloader.com/`
- ❌ No wildcard cert for `*.novumdesk.com`

---

## ✅ Solution: Two Files to Update

### **File 1: `/etc/nginx/sites-enabled/default.conf`**
- Replace with content from `default.conf-updated`
- Uses `help.dumpvideodownloader.com` cert as fallback for HTTPS

### **File 2: Your Novumdesk Vhost (in CloudPanel)**
- Use content from `vhost-no-default-server.txt`
- No `default_server` keyword (avoids conflict)

---

## 🚀 Step-by-Step Deployment

### **Step 1: Backup Current Configuration**

```bash
# Backup default.conf
sudo cp /etc/nginx/sites-enabled/default.conf /etc/nginx/sites-enabled/default.conf.backup

# Backup your Novumdesk vhost (if it exists)
sudo cp /etc/nginx/sites-enabled/novumdesk.conf /etc/nginx/sites-enabled/novumdesk.conf.backup
```

---

### **Step 2: Update default.conf**

```bash
# Edit default.conf
sudo nano /etc/nginx/sites-enabled/default.conf
```

**Delete everything and replace with this:**

```nginx
# HTTP Default Server (Port 80)
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    
    access_log /var/log/nginx/default-access.log;
    error_log /var/log/nginx/default-error.log;
    
    # Allow verification endpoint for ANY domain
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
    
    # Proxy all other requests to Express app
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
    
    # Use help.dumpvideodownloader.com cert as fallback
    ssl_certificate /etc/letsencrypt/live/help.dumpvideodownloader.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/help.dumpvideodownloader.com/privkey.pem;
    
    server_name _;
    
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

**Save and exit:** `Ctrl+X`, `Y`, `Enter`

---

### **Step 3: Update Your Novumdesk Vhost in CloudPanel**

1. **Open CloudPanel** → Go to your site
2. **Click "Vhost"** editor
3. **Copy content from** `vhost-no-default-server.txt`
4. **Replace placeholders:**
   - `{{ssl_certificate}}` → `ssl_certificate /etc/letsencrypt/live/help.dumpvideodownloader.com/fullchain.pem;`
   - `{{ssl_certificate_key}}` → `ssl_certificate_key /etc/letsencrypt/live/help.dumpvideodownloader.com/privkey.pem;`
   - `{{root}}` → Leave empty or set to your web root
   - `{{nginx_access_log}}` → `access_log /var/log/nginx/novumdesk-access.log;`
   - `{{nginx_error_log}}` → `error_log /var/log/nginx/novumdesk-error.log;`
   - `{{settings}}` → Leave empty
5. **Save** in CloudPanel

---

### **Step 4: Test Configuration**

```bash
sudo nginx -t
```

**Expected output:**
```
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
```

**If you get errors:**
- Check for typos in SSL certificate paths
- Ensure port 5000 is correct for your Express app
- Check that all `{{placeholders}}` are replaced

---

### **Step 5: Reload Nginx**

```bash
sudo systemctl reload nginx
```

**Check status:**
```bash
sudo systemctl status nginx
```

Should show: `active (running)`

---

### **Step 6: Test Verification Endpoint**

```bash
# Test HTTP verification endpoint
curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt

# Should return the verification token from your Express app
```

**Expected:** Your verification token (e.g., `abc123xyz456`)

**If you get 404:**
- Check Express app is running: `pm2 status`
- Check Express app logs: `pm2 logs novumdesk`
- Ensure the verification endpoint route is defined in your Express app

---

### **Step 7: Test in Novumdesk Dashboard**

1. Go to **Settings** → **Custom Domain**
2. Add a new custom domain (or use existing)
3. Add DNS records (TXT + A record)
4. Click **"Verify Domain"**
5. **Should succeed!** ✅

---

## 🧪 Complete Testing Checklist

After deployment, test these:

- [ ] **App domain works:** `https://app.novumdesk.com`
- [ ] **Org subdomain works:** `https://test.novumdesk.com` (or any org subdomain)
- [ ] **Existing custom domain works:** `https://help.dumpvideodownloader.com`
- [ ] **HTTP verification endpoint works:**
  ```bash
  curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
  ```
- [ ] **New custom domain verification works** (test with a new domain)
- [ ] **No nginx errors:**
  ```bash
  sudo tail -f /var/log/nginx/error.log
  ```

---

## ⚠️ Important Notes

### **About SSL Warnings:**

When you access a NEW custom domain (not `help.dumpvideodownloader.com`) via HTTPS, you'll see an SSL warning because it's using the `help.dumpvideodownloader.com` certificate.

**This is EXPECTED and OK!** Because:
1. ✅ HTTP verification works fine without SSL
2. ✅ After verification, you can provision a proper SSL cert for each domain
3. ✅ Users will access via HTTP during verification anyway

### **About the `help.dumpvideodownloader.com` Certificate:**

Your specific server block for `help.dumpvideodownloader.com` will match BEFORE the default server, so it will use its own certificate correctly.

**Request matching order:**
1. `app.novumdesk.com` → Uses its own cert
2. `*.novumdesk.com` → Uses wildcard cert (if you have one)
3. `help.dumpvideodownloader.com` → Uses its own cert ✅
4. Any other domain → Uses default server (with help.dumpvideodownloader.com cert as fallback)

---

## 🔧 Provisioning SSL for New Domains

After a domain is verified, provision its SSL certificate:

```bash
# Provision SSL for new domain
sudo certbot --nginx -d newdomain.com

# Certbot will:
# 1. Request certificate from Let's Encrypt
# 2. Update your vhost with SSL paths
# 3. Reload nginx automatically
```

**Or add a specific server block** in your vhost with the new cert paths.

---

## 🆘 Troubleshooting

### **Issue: "Connection refused" when testing verification endpoint**

**Cause:** Express app not running or not listening on port 5000

**Fix:**
```bash
# Check if app is running
pm2 status

# Check what's listening on port 5000
sudo lsof -i :5000

# Restart app if needed
pm2 restart novumdesk
```

---

### **Issue: "404 Not Found" for verification endpoint**

**Cause:** Express app not handling the route

**Fix:** Check your Express app has this route:
```javascript
app.get('/.well-known/novumdesk-verification.txt', async (req, res) => {
  const hostname = req.hostname;
  const organization = await storage.getOrganizationByCustomDomain(hostname);
  
  if (organization && organization.customDomainVerificationToken) {
    res.send(organization.customDomainVerificationToken);
  } else {
    res.status(404).send('Not found');
  }
});
```

---

### **Issue: "SSL certificate problem" errors**

**Cause:** Certificate paths are wrong

**Fix:** Verify paths exist:
```bash
sudo ls -la /etc/letsencrypt/live/help.dumpvideodownloader.com/
```

Should show:
- `fullchain.pem` → symlink
- `privkey.pem` → symlink

---

## 📊 Before vs After

### **Before (Current):**
```nginx
server {
  listen 80 default_server;
  listen 443 default_server;
  ssl_reject_handshake on;  # Rejects SSL
  server_name _;
  return 444;  # Closes connection
}
```
- ❌ Blocks all unmatched domains
- ❌ HTTP verification can't work
- ❌ New domains can't be verified

### **After (Updated):**
```nginx
server {
  listen 80 default_server;
  server_name _;
  
  location ~ ^/.well-known {
    proxy_pass http://127.0.0.1:5000;  # Proxies to Express
  }
  
  location / {
    proxy_pass http://127.0.0.1:5000;  # Proxies to Express
  }
}
```
- ✅ Proxies to Express app
- ✅ HTTP verification works
- ✅ New domains can be verified

---

## 🎉 Expected Results

After this deployment:

1. ✅ All existing domains continue to work
2. ✅ HTTP verification endpoint accessible for ANY domain
3. ✅ New custom domains can be verified without nginx changes
4. ✅ No more "return 444" blocking requests
5. ✅ Scalable for unlimited custom domains

---

## 📞 Need Help?

If you encounter issues:

1. **Check nginx error logs:**
   ```bash
   sudo tail -50 /var/log/nginx/error.log
   ```

2. **Check Express app logs:**
   ```bash
   pm2 logs novumdesk --lines 50
   ```

3. **Test nginx config:**
   ```bash
   sudo nginx -t
   ```

4. **Check what's listening on ports:**
   ```bash
   sudo lsof -i :80
   sudo lsof -i :443
   sudo lsof -i :5000
   ```

Let me know if you hit any issues during deployment!
