# Automatic Nginx Configuration for Custom Domains

This system automatically generates and manages nginx server blocks for custom domains when they are verified.

## 🎯 Features

- ✅ **Automatic nginx config generation** when a domain is verified
- ✅ **Automatic nginx reload** after configuration changes
- ✅ **Automatic SSL certificate provisioning** (optional, via Certbot)
- ✅ **Automatic cleanup** when domains are removed
- ✅ **Safe configuration testing** before reloading nginx

## 📋 Prerequisites

1. **Nginx installed** on your server
2. **Sudo access** for nginx commands (or passwordless sudo for nginx commands)
3. **Node.js app running** with proper permissions
4. **Nginx config directory structure** set up correctly

## 🚀 Setup Instructions

### **Step 1: Configure Environment Variables**

Add these to your `.env` file:

```bash
# Enable automatic nginx configuration
AUTO_CONFIGURE_NGINX=true

# Directory where nginx config files will be stored
NGINX_CUSTOM_DOMAINS_DIR=/etc/nginx/sites-available/novumdesk-custom-domains

# Optional: Path to nginx sites-available directory (for symlinks)
NGINX_SITES_AVAILABLE=/etc/nginx/sites-available

# Optional: Enable automatic SSL certificate provisioning
AUTO_PROVISION_SSL=true
CERTBOT_ENABLED=true
CERTBOT_EMAIL=admin@novumdesk.com

# Your application port
PORT=5000
```

### **Step 2: Create Nginx Config Directory**

```bash
# Create directory for custom domain configs
sudo mkdir -p /etc/nginx/sites-available/novumdesk-custom-domains

# Ensure your app user can write to this directory
# Option 1: Give ownership to your app user
sudo chown $USER:www-data /etc/nginx/sites-available/novumdesk-custom-domains

# Option 2: Give group write access
sudo chmod 775 /etc/nginx/sites-available/novumdesk-custom-domains

# Create sites-enabled directory if it doesn't exist
sudo mkdir -p /etc/nginx/sites-enabled
```

### **Step 3: Update Main Nginx Config**

Add an include directive to your main nginx config file (usually `/etc/nginx/nginx.conf` or `/etc/nginx/sites-enabled/default`):

```nginx
# Include custom domain configurations
include /etc/nginx/sites-available/novumdesk-custom-domains/*.conf;
```

**Important**: Place this include **AFTER** your main app blocks but **BEFORE** any default/catch-all blocks.

Example structure:
```nginx
# Main app (app.novumdesk.com)
server {
  server_name app.novumdesk.com;
  # ...
}

# Org subdomains (*.novumdesk.com)
server {
  server_name ~^(?<sub>[^.]+)\.novumdesk\.com$;
  # ...
}

# Include custom domain configurations (ADD THIS)
include /etc/nginx/sites-available/novumdesk-custom-domains/*.conf;

# Default server block (if any)
server {
  server_name _;
  # ...
}
```

### **Step 4: Set Up Passwordless Sudo for Nginx Commands**

Your Node.js app needs to run `sudo nginx -t` and `sudo systemctl reload nginx`. Set up passwordless sudo:

```bash
# Edit sudoers file
sudo visudo

# Add this line (replace 'your-app-user' with your actual user)
your-app-user ALL=(ALL) NOPASSWD: /usr/sbin/nginx -t, /bin/systemctl reload nginx

# If using certbot for SSL
your-app-user ALL=(ALL) NOPASSWD: /usr/bin/certbot
```

**Alternative**: If you don't want to use sudo, you can run the Node.js app as root or configure nginx differently. However, using sudo with limited commands is the safest approach.

### **Step 5: Test the Configuration**

1. **Test nginx config manually**:
   ```bash
   sudo nginx -t
   ```

2. **Verify directory permissions**:
   ```bash
   ls -la /etc/nginx/sites-available/novumdesk-custom-domains
   ```

3. **Restart your Node.js application** to load the new environment variables

## 🔄 How It Works

### **When a Domain is Verified:**

1. Domain verification completes successfully
2. System automatically generates nginx server block configuration
3. Config file is saved to `NGINX_CUSTOM_DOMAINS_DIR`
4. Nginx configuration is tested (`sudo nginx -t`)
5. If test passes, nginx is reloaded (`sudo systemctl reload nginx`)
6. (Optional) SSL certificate is provisioned via Certbot

### **When a Domain is Removed:**

1. Domain is removed from database
2. Nginx config file is deleted
3. Nginx configuration is tested
4. Nginx is reloaded

## 📁 Generated Config Files

Config files are saved as:
```
/etc/nginx/sites-available/novumdesk-custom-domains/help.dumpvideodownloader.com.conf
```

Each file contains a complete nginx server block for that domain.

## 🔐 SSL Certificate Provisioning

If `AUTO_PROVISION_SSL=true` and `CERTBOT_ENABLED=true`:

- System will automatically request Let's Encrypt SSL certificates
- Certificates are issued via Certbot
- Nginx config is automatically updated with certificate paths
- Requires:
  - Certbot installed: `sudo apt install certbot python3-certbot-nginx`
  - Domain must be accessible (DNS must be configured)
  - Port 80 and 443 must be open

## 🛠️ Manual Operations

### **Generate Config for Existing Domain**

You can manually trigger nginx configuration via API (if you add an endpoint) or by re-verifying the domain.

### **View Generated Config**

```bash
# List all custom domain configs
ls -la /etc/nginx/sites-available/novumdesk-custom-domains/

# View a specific config
cat /etc/nginx/sites-available/novumdesk-custom-domains/help.dumpvideodownloader.com.conf
```

### **Manual Nginx Reload**

```bash
sudo nginx -t && sudo systemctl reload nginx
```

## ⚠️ Important Notes

1. **Config File Location**: Config files are generated in the directory specified by `NGINX_CUSTOM_DOMAINS_DIR`. Make sure this directory is included in your main nginx config.

2. **Permission Issues**: If you see permission errors, check:
   - Directory ownership and permissions
   - Sudo configuration for nginx commands
   - File system permissions

3. **SSL Certificates**: Automatic SSL provisioning requires:
   - Valid DNS records pointing to your server
   - Ports 80 and 443 accessible
   - Certbot installed and configured

4. **Nginx Reload Safety**: The system always tests nginx config before reloading. If the test fails, nginx is NOT reloaded, preventing service interruption.

5. **Fallback SSL Certificates**: Initially, custom domains will use the default SSL certificate. After automatic SSL provisioning, they'll get their own certificates.

## 🐛 Troubleshooting

### **Nginx Config Not Generated**

- Check `AUTO_CONFIGURE_NGINX` environment variable is set to `true`
- Check application logs for errors
- Verify directory permissions

### **Nginx Reload Fails**

- Check nginx config manually: `sudo nginx -t`
- Verify sudo configuration for nginx commands
- Check system logs: `sudo journalctl -u nginx`

### **SSL Certificate Not Provisioned**

- Check DNS is pointing to your server
- Verify ports 80 and 443 are open
- Check Certbot logs: `sudo certbot certificates`
- Ensure `CERTBOT_ENABLED=true` and `AUTO_PROVISION_SSL=true`

### **Permission Denied Errors**

- Verify directory permissions
- Check sudo configuration
- Ensure app user has write access to config directory

## 📚 Production Checklist

- [ ] Environment variables configured
- [ ] Nginx config directory created with correct permissions
- [ ] Main nginx config includes custom domains directory
- [ ] Passwordless sudo configured for nginx commands
- [ ] Certbot installed (if using automatic SSL)
- [ ] Tested with one custom domain
- [ ] SSL certificate provisioning tested
- [ ] Monitoring/logging set up for nginx operations

## 🎉 Next Steps

After setup:

1. **Verify a custom domain** in the dashboard
2. **Check nginx config** is generated automatically
3. **Verify SSL certificate** is provisioned (if enabled)
4. **Test the domain** to ensure it works correctly

The system will now automatically handle all nginx configuration for new custom domains!

