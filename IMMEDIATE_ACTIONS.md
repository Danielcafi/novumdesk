# Immediate Actions to Fix Custom Domain

## 🔧 **Step 1: Update Nginx Config**

Your `current-vhost.txt` has been updated. The key change is that `.well-known` paths are handled BEFORE the HTTPS redirect, allowing HTTP verification.

**Action**: Copy the updated server block from `current-vhost.txt` to your actual nginx config file and reload:

```bash
# Edit your nginx config (replace with your actual config file path)
sudo nano /etc/nginx/sites-available/novumdesk

# Copy the server block for help.dumpvideodownloader.com from current-vhost.txt

# Test config
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx
```

**Important**: Make sure the `.well-known` location block comes BEFORE the HTTPS redirect block.

## 🔍 **Step 2: Check Database**

The domain might not be stored correctly in the database. Check:

```sql
SELECT id, name, custom_domain, custom_domain_verified, custom_domain_verification_token 
FROM organizations 
WHERE custom_domain IS NOT NULL;
```

**Expected**: Should see `help.dumpvideodownloader.com` with token `zsbv9k3xpsl1vm7he4cstd`

If domain is stored differently (different casing, extra spaces), update it:

```sql
UPDATE organizations 
SET custom_domain = 'help.dumpvideodownloader.com' 
WHERE custom_domain IS NOT NULL 
AND LOWER(TRIM(custom_domain)) = 'help.dumpvideodownloader.com';
```

## ✅ **Step 3: Test Verification Endpoint**

After reloading nginx and restarting the app:

```bash
# Test HTTP endpoint (should work now)
curl -v http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt

# Expected output: zsbv9k3xpsl1vm7he4cstd
```

If this works, verification should succeed in the dashboard.

## 🚀 **Step 4: Restart Application**

After code changes, restart your Node.js app:

```bash
# If using PM2
pm2 restart novumdesk

# Or your process manager
sudo systemctl restart novumdesk
```

## 📊 **Step 5: Verify in Dashboard**

1. Go to Settings → Custom Domain
2. Click "Test DNS" - should show routing is verified ✅
3. Click "Verify Domain" - should now work via HTTP endpoint
4. OR use "Manual Verify" button if you're confident routing works

## 🐛 **Debugging**

If still not working:

1. **Check nginx logs**:
   ```bash
   sudo tail -f /var/log/nginx/error.log
   sudo tail -f /var/log/nginx/access.log
   ```

2. **Check app logs** for:
   - `[Custom Domain Check]` messages
   - `[Verification Endpoint]` messages
   - Database lookup results

3. **Test verification endpoint directly**:
   ```bash
   # Should return token
   curl http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
   
   # Should NOT redirect (check with -v flag)
   curl -v http://help.dumpvideodownloader.com/.well-known/novumdesk-verification.txt
   ```

## ✅ **Expected Outcome**

After all fixes:
- ✅ Domain routes correctly (already working)
- ✅ HTTP verification endpoint accessible
- ✅ Verification succeeds in dashboard
- ✅ Domain serves help center after verification

