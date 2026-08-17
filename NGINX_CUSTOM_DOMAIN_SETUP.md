# Nginx Configuration for Custom Domains on Shared Server

Since your VPS hosts multiple applications sharing the same IP address, we need a careful approach to handle custom domains without interfering with other apps.

## 🔍 **The Challenge**

- Multiple apps share the same IP address
- Can't use `default_server` (would catch all domains)
- Need to dynamically handle Novumdesk custom domains only

## ✅ **Solution: Manual Server Blocks + Auto-Generation Script**

### **Option 1: Manual Setup (Immediate Fix)**

For immediate setup, manually add a server block for your verified custom domain:

1. **Uncomment and update the example block** in `current-vhost.txt`:

```nginx
server {
  listen 80;
  listen [::]:80;
  listen 443 ssl http2;
  listen [::]:443 ssl http2;
  {{ssl_certificate_key}}
  {{ssl_certificate}}
  server_name help.dumpvideodownloader.com;
  # ... rest of config
}
```

2. **Test nginx configuration:**
```bash
sudo nginx -t
```

3. **Reload nginx:**
```bash
sudo systemctl reload nginx
```

### **Option 2: Dynamic Generation (Recommended for Multiple Domains)**

Use the provided script to auto-generate nginx config from your database:

1. **Make the script executable:**
```bash
chmod +x scripts/generate-nginx-custom-domains.sh
```

2. **Set database connection environment variables:**
```bash
export DB_HOST=localhost
export DB_PORT=5432
export DB_NAME=novumdesk
export DB_USER=postgres
# Or use PGPASSWORD for password
export PGPASSWORD=your_password
```

3. **Generate nginx config:**
```bash
./scripts/generate-nginx-custom-domains.sh > /tmp/custom-domains-nginx.conf
```

4. **Review the generated config:**
```bash
cat /tmp/custom-domains-nginx.conf
```

5. **Append to your main nginx config:**
```bash
cat /tmp/custom-domains-nginx.conf >> /etc/nginx/sites-available/novumdesk
```

6. **Test and reload:**
```bash
sudo nginx -t && sudo systemctl reload nginx
```

### **Option 3: Automated via API Endpoint**

Create an API endpoint that generates nginx config and automatically reloads (requires nginx reload permissions):

1. **Add endpoint to generate nginx config:**
```javascript
app.get('/api/admin/nginx-config/custom-domains', async (req, res) => {
  // Query database for verified custom domains
  // Generate nginx config blocks
  // Return config
});
```

2. **Add cron job or webhook** to regenerate config when domains are verified

## 🔧 **Immediate Steps for help.dumpvideodownloader.com**

1. **Update `current-vhost.txt`** - Uncomment the example block and change domain to `help.dumpvideodownloader.com`

2. **Allow HTTP temporarily** (for verification endpoint):
```nginx
# Don't redirect HTTP to HTTPS yet - comment out the redirect:
# if ($scheme != "https") {
#   rewrite ^ https://$host$uri permanent;
# }
```

3. **Test verification endpoint:**
```bash
curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
# Should return: 37k3mspzhob4hdt1bl9j8
```

4. **After verification works, enable HTTPS redirect**

5. **Set up SSL certificate:**
```bash
sudo certbot --nginx -d help.dumpvideodownloader.com
```

## 📋 **Checklist**

- [ ] Custom domain added in Novumdesk dashboard
- [ ] DNS A record points to server IP (`45.143.196.240`)
- [ ] Nginx server block added for custom domain
- [ ] Nginx config tested (`sudo nginx -t`)
- [ ] Nginx reloaded (`sudo systemctl reload nginx`)
- [ ] Verification endpoint accessible via HTTP
- [ ] Domain verified in dashboard
- [ ] SSL certificate issued (for production)
- [ ] HTTPS redirect enabled

## ⚠️ **Important Notes**

1. **Order Matters**: Place custom domain blocks AFTER `app.novumdesk.com` and `*.novumdesk.com` blocks but BEFORE any default/catch-all blocks

2. **No Default Server**: Don't use `default_server` on the catch-all block - it will interfere with other apps

3. **SSL Certificates**: Each custom domain needs its own SSL certificate. Use Let's Encrypt:
   ```bash
   sudo certbot --nginx -d help.dumpvideodownloader.com
   ```

4. **Auto-Reload**: After adding a new custom domain and verifying it, you need to:
   - Add nginx server block (or regenerate config)
   - Reload nginx

5. **Testing**: Always test nginx config before reloading:
   ```bash
   sudo nginx -t
   ```

## 🚀 **For Production: Dynamic Config Management**

Consider implementing:

1. **Webhook endpoint** that triggers nginx config regeneration when domain is verified
2. **Systemd service** that watches for config changes and reloads nginx
3. **Integration with Certbot** to auto-issue SSL certificates for new domains

Example webhook integration:
```javascript
// After domain verification
await storage.verifyCustomDomain(organizationId);
await regenerateNginxConfig(); // Generate and update nginx config
await reloadNginx(); // Reload nginx
```

## 🔍 **Debugging**

Check nginx logs:
```bash
# Error logs
sudo tail -f /var/log/nginx/error.log

# Access logs
sudo tail -f /var/log/nginx/access.log

# Test specific domain
curl -v http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
```

Check which server block nginx uses:
```bash
# Test nginx config with verbose output
sudo nginx -T | grep -A 5 "server_name"
```

