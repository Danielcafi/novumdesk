# FINAL DEPLOYMENT GUIDE - Ready to Deploy!

## ✅ Your SSL Certificate Paths (Confirmed)

**app.novumdesk.com certificate:**
- Certificate: `/etc/nginx/ssl-certificates/app.novumdesk.com.crt`
- Private Key: `/etc/nginx/ssl-certificates/app.novumdesk.com.key`

These will be used for the default server HTTPS fallback.

---

## 🚀 Deployment Steps

### **Step 1: Backup Current Configuration**

```bash
# Backup default.conf
sudo cp /etc/nginx/sites-enabled/default.conf /etc/nginx/sites-enabled/default.conf.backup

# Backup app.novumdesk.com.conf (if you want)
sudo cp /etc/nginx/sites-enabled/app.novumdesk.com.conf /etc/nginx/sites-enabled/app.novumdesk.com.conf.backup
```

---

### **Step 2: Update /etc/nginx/sites-enabled/default.conf**

```bash
sudo nano /etc/nginx/sites-enabled/default.conf
```

**Delete everything and paste this:**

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
    
    # Use app.novumdesk.com cert as fallback
    ssl_certificate /etc/nginx/ssl-certificates/app.novumdesk.com.crt;
    ssl_certificate_key /etc/nginx/ssl-certificates/app.novumdesk.com.key;
    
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

**Save:** `Ctrl+X`, `Y`, `Enter`

---

### **Step 3: Update Your Novumdesk Vhost in CloudPanel**

1. **Open CloudPanel** → Go to your Novumdesk site
2. **Click "Vhost"** editor
3. **Use the content from** `vhost-no-default-server.txt`
4. **Replace ALL placeholders with these values:**

```nginx
# Replace {{ssl_certificate_key}} with:
ssl_certificate_key /etc/nginx/ssl-certificates/app.novumdesk.com.key;

# Replace {{ssl_certificate}} with:
ssl_certificate /etc/nginx/ssl-certificates/app.novumdesk.com.crt;

# Replace {{root}} with:
# (leave empty or remove the line)

# Replace {{nginx_access_log}} with:
access_log /var/log/nginx/novumdesk-access.log;

# Replace {{nginx_error_log}} with:
error_log /var/log/nginx/novumdesk-error.log;

# Replace {{settings}} with:
# (leave empty or remove the line)
```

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

**If you get errors, check:**
- SSL certificate paths are correct
- Port 5000 is correct for your Express app
- All `{{placeholders}}` are replaced

---

### **Step 5: Reload Nginx**

```bash
sudo systemctl reload nginx
```

**Verify it's running:**
```bash
sudo systemctl status nginx
```

Should show: `active (running)`

---

### **Step 6: Test Everything**

#### **Test 1: Verification Endpoint**
```bash
curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
```
**Expected:** Your verification token (e.g., `abc123xyz456`)

#### **Test 2: App Domain**
```bash
curl -I https://app.novumdesk.com
```
**Expected:** `HTTP/2 200` or `HTTP/2 301` (redirect)

#### **Test 3: Org Subdomain**
```bash
curl -I https://test.novumdesk.com
```
**Expected:** `HTTP/2 200` or similar

#### **Test 4: Custom Domain**
```bash
curl -I https://help.dumpvideodownloader.com
```
**Expected:** `HTTP/2 200`

---

### **Step 7: Test Domain Verification in Dashboard**

1. Go to **Novumdesk Dashboard** → **Settings** → **Custom Domain**
2. Add a test custom domain (or use existing)
3. Add DNS records:
   - **TXT:** `_novumdesk-verification` = `{your_token}`
   - **A:** `yourdomain` → `YOUR_SERVER_IP`
4. Wait 5-10 minutes for DNS propagation
5. Click **"Verify Domain"**
6. **Should succeed!** ✅

---

## 🧪 Complete Testing Checklist

- [ ] Nginx config test passes: `sudo nginx -t`
- [ ] Nginx reloaded successfully
- [ ] `app.novumdesk.com` works (HTTPS)
- [ ] Org subdomains work (e.g., `test.novumdesk.com`)
- [ ] `help.dumpvideodownloader.com` works
- [ ] Verification endpoint returns token:
  ```bash
  curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
  ```
- [ ] Can verify a new custom domain in dashboard
- [ ] No errors in nginx logs:
  ```bash
  sudo tail -f /var/log/nginx/error.log
  ```
- [ ] Express app is running:
  ```bash
  pm2 status
  ```

---

## 📊 What Changed

### **Before:**
```nginx
server {
  listen 80 default_server;
  listen 443 default_server;
  ssl_reject_handshake on;  # ❌ Rejects all SSL
  server_name _;
  return 444;  # ❌ Closes all connections
}
```

### **After:**
```nginx
# HTTP Default Server
server {
  listen 80 default_server;
  server_name _;
  
  location ~ ^/.well-known {
    proxy_pass http://127.0.0.1:5000;  # ✅ Proxies to Express
  }
  
  location / {
    proxy_pass http://127.0.0.1:5000;  # ✅ Proxies to Express
  }
}

# HTTPS Default Server
server {
  listen 443 ssl http2 default_server;
  server_name _;
  
  # ✅ Uses app.novumdesk.com cert
  ssl_certificate /etc/nginx/ssl-certificates/app.novumdesk.com.crt;
  ssl_certificate_key /etc/nginx/ssl-certificates/app.novumdesk.com.key;
  
  location ~ ^/.well-known {
    proxy_pass http://127.0.0.1:5000;  # ✅ Proxies to Express
  }
  
  location / {
    proxy_pass http://127.0.0.1:5000;  # ✅ Proxies to Express
  }
}
```

---

## ⚠️ Important Notes

### **About SSL Warnings:**

When customers access their NEW custom domain via HTTPS (before they get their own SSL cert), they'll see a warning because it's using the `app.novumdesk.com` certificate.

**This is EXPECTED and OK because:**
1. ✅ HTTP verification works fine without SSL
2. ✅ After verification, you provision SSL cert for each domain
3. ✅ During verification, users access via HTTP anyway
4. ✅ Your infrastructure cert (app.novumdesk.com) is separate from customer certs

### **SSL Certificate Hierarchy:**

**Request matching order:**
1. `app.novumdesk.com` → Uses its own cert ✅
2. `*.novumdesk.com` → Uses wildcard cert (if you have one)
3. `help.dumpvideodownloader.com` → Uses its own cert ✅
4. **Any other domain** → Uses default server (with app.novumdesk.com cert) ⚠️ Shows warning

---

## 🔧 Provisioning SSL for New Custom Domains

After a domain is verified:

```bash
# Provision SSL certificate
sudo certbot --nginx -d newdomain.com

# Certbot will:
# 1. Request certificate from Let's Encrypt
# 2. Create /etc/letsencrypt/live/newdomain.com/
# 3. Update your vhost with SSL paths
# 4. Reload nginx
```

**Or manually add to your vhost:**
```nginx
server {
  listen 443 ssl http2;
  server_name newdomain.com;
  
  ssl_certificate /etc/letsencrypt/live/newdomain.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/newdomain.com/privkey.pem;
  
  # ... rest of config
}
```

---

## 🆘 Troubleshooting

### **Issue: "nginx: [emerg] bind() failed"**
**Cause:** Another process using port 80/443

**Fix:**
```bash
sudo lsof -i :80
sudo lsof -i :443
# Stop conflicting service
sudo systemctl stop apache2  # if Apache is running
```

---

### **Issue: "404 Not Found" for verification endpoint**
**Cause:** Express app not handling the route

**Fix:** Check Express app logs:
```bash
pm2 logs novumdesk --lines 50
```

Ensure route exists in your Express app:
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

### **Issue: "Connection refused"**
**Cause:** Express app not running

**Fix:**
```bash
pm2 status
pm2 restart novumdesk
pm2 logs novumdesk
```

---

## 🎉 Expected Results

After deployment:

1. ✅ All existing domains work (app, subdomains, custom domains)
2. ✅ HTTP verification endpoint accessible for ANY domain
3. ✅ New custom domains can be verified without nginx changes
4. ✅ Uses professional app.novumdesk.com cert for default server
5. ✅ Scalable for unlimited custom domains
6. ✅ No more "return 444" blocking requests

---

## 📞 Ready to Deploy!

You now have everything you need:

1. ✅ Correct SSL certificate paths
2. ✅ Updated default.conf (in `default.conf-with-app-cert`)
3. ✅ Novumdesk vhost without default_server keyword
4. ✅ Complete testing checklist

**Follow the steps above and you're good to go!**

Let me know if you hit any issues during deployment.
