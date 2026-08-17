# Wildcard SSL Certificate Setup for Novumdesk Portal

This guide covers setting up HTTPS for wildcard subdomains like `oreo-novum.novumdesk.com`, `acme.novumdesk.com`, etc.

## Prerequisites
- Domain control over `novumdesk.com`
- Server with root/administrator access
- Nginx or Apache web server
- Let's Encrypt or commercial SSL provider

## Option 1: Let's Encrypt Wildcard Certificate (Recommended - Free)

### Step 1: Install Certbot
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install certbot python3-certbot-nginx

# CentOS/RHEL
sudo yum install certbot python3-certbot-nginx

# Or using snap (universal)
sudo snap install --classic certbot
sudo ln -s /snap/bin/certbot /usr/bin/certbot
```

### Step 2: DNS Challenge Setup
Wildcard certificates require DNS validation. You'll need to add a TXT record to your domain.

```bash
# Request wildcard certificate
sudo certbot certonly --manual --preferred-challenges dns -d "*.novumdesk.com" -d "novumdesk.com"
```

**During the process, Certbot will ask you to add a TXT record like:**
```
_acme-challenge.novumdesk.com. TXT "abc123def456..."
```

### Step 3: Add DNS Record
1. Go to your domain registrar (GoDaddy, Namecheap, Cloudflare, etc.)
2. Add the TXT record provided by Certbot
3. Wait for DNS propagation (5-10 minutes)
4. Press Enter in the terminal to continue

### Step 4: Verify Certificate
```bash
# Check certificate files
sudo ls -la /etc/letsencrypt/live/novumdesk.com/
# Should show: fullchain.pem, privkey.pem, cert.pem, chain.pem

# Test certificate
sudo certbot certificates
```

## Option 2: Commercial Wildcard Certificate

### Popular Providers:
- **Cloudflare** (Free with their DNS)
- **DigiCert** ($200-400/year)
- **Sectigo** ($150-300/year)
- **GoDaddy** ($100-200/year)

### Cloudflare Setup (Recommended - Free)
1. **Move DNS to Cloudflare:**
   - Sign up at cloudflare.com
   - Add your domain `novumdesk.com`
   - Update nameservers at your registrar

2. **Enable Universal SSL:**
   - Go to SSL/TLS → Overview
   - Set encryption mode to "Full (strict)"
   - Universal SSL will automatically cover `*.novumdesk.com`

3. **Configure Origin Certificate (Optional):**
   - Go to SSL/TLS → Origin Server
   - Create certificate for your server
   - Download and install on your server

## Nginx Configuration

### Update your vhost-wildcard.txt:
```nginx
server {
  listen 80;
  listen [::]:80;
  listen 443 ssl http2;
  listen [::]:443 ssl http2;

  # Wildcard SSL Certificate
  ssl_certificate /etc/letsencrypt/live/novumdesk.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/novumdesk.com/privkey.pem;

  # Support all subdomains
  server_name app.novumdesk.com *.novumdesk.com;

  # SSL Configuration
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
  ssl_prefer_server_ciphers off;
  ssl_session_cache shared:SSL:10m;
  ssl_session_timeout 10m;

  # HSTS (Optional but recommended)
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

  # Redirect HTTP to HTTPS
  if ($scheme != "https") {
    rewrite ^ https://$host$uri permanent;
  }

  # Allow Let's Encrypt challenges
  location ~ /.well-known {
    auth_basic off;
    allow all;
  }

  # Security headers
  add_header X-Frame-Options "SAMEORIGIN" always;
  add_header X-XSS-Protection "1; mode=block" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "no-referrer-when-downgrade" always;
  add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;

  # Static files
  location /uploads {
    alias /var/www/novumdesk/uploads;
    expires 1y;
    add_header Cache-Control "public, immutable";
    try_files $uri =404;
  }

  # API routes
  location /api {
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

  # Main application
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

## Automatic Renewal

### Let's Encrypt Auto-Renewal:
```bash
# Test renewal
sudo certbot renew --dry-run

# Add to crontab for automatic renewal
sudo crontab -e
# Add this line:
0 12 * * * /usr/bin/certbot renew --quiet
```

### Cloudflare Auto-Renewal:
Cloudflare handles renewal automatically for Universal SSL certificates.

## Testing Your Setup

### 1. Test SSL Certificate:
```bash
# Test main domain
curl -I https://app.novumdesk.com

# Test wildcard subdomain
curl -I https://oreo-novum.novumdesk.com

# Check certificate details
openssl s_client -connect app.novumdesk.com:443 -servername app.novumdesk.com
```

### 2. Online SSL Checkers:
- [SSL Labs](https://www.ssllabs.com/ssltest/)
- [SSL Checker](https://www.sslchecker.com/)
- [SSL Shopper](https://www.sslshopper.com/ssl-checker.html)

### 3. Browser Testing:
- Visit `https://oreo-novum.novumdesk.com`
- Check for green lock icon
- Verify certificate covers `*.novumdesk.com`

## DNS Configuration

### Required DNS Records:
```
# A record for main domain
app.novumdesk.com.    A    YOUR_SERVER_IP

# Wildcard A record for all subdomains
*.novumdesk.com.      A    YOUR_SERVER_IP

# Optional: CNAME for www
www.novumdesk.com.    CNAME app.novumdesk.com.
```

## Troubleshooting

### Common Issues:

1. **Certificate not covering subdomains:**
   ```bash
   # Check certificate details
   openssl x509 -in /etc/letsencrypt/live/novumdesk.com/fullchain.pem -text -noout | grep -A 5 "Subject Alternative Name"
   ```

2. **DNS not resolving:**
   ```bash
   # Test DNS resolution
   nslookup oreo-novum.novumdesk.com
   dig *.novumdesk.com
   ```

3. **Nginx not reloading:**
   ```bash
   # Test configuration
   sudo nginx -t
   
   # Reload Nginx
   sudo systemctl reload nginx
   ```

4. **Mixed content errors:**
   - Ensure all resources use HTTPS
   - Update hardcoded HTTP URLs in your application
   - Check browser console for mixed content warnings

## Security Best Practices

### 1. SSL Configuration:
```nginx
# Strong SSL configuration
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
ssl_prefer_server_ciphers off;
ssl_session_cache shared:SSL:10m;
ssl_session_timeout 10m;
```

### 2. Security Headers:
```nginx
# HSTS
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

# Content Security Policy
add_header Content-Security-Policy "default-src 'self' https: data: blob: 'unsafe-inline'" always;
```

### 3. Certificate Monitoring:
```bash
# Check certificate expiration
echo | openssl s_client -connect app.novumdesk.com:443 2>/dev/null | openssl x509 -noout -dates
```

## Cost Comparison

| Provider | Cost/Year | Wildcard Support | Auto-Renewal |
|----------|-----------|------------------|--------------|
| Let's Encrypt | Free | ✅ | ✅ |
| Cloudflare | Free | ✅ | ✅ |
| DigiCert | $200-400 | ✅ | ✅ |
| Sectigo | $150-300 | ✅ | ✅ |
| GoDaddy | $100-200 | ✅ | ✅ |

## Next Steps

1. **Choose your SSL provider** (Let's Encrypt recommended)
2. **Set up DNS records** for wildcard support
3. **Install and configure SSL certificate**
4. **Update Nginx configuration**
5. **Test all subdomains**
6. **Set up automatic renewal**

Your wildcard SSL certificate will then cover:
- `app.novumdesk.com` ✅
- `oreo-novum.novumdesk.com` ✅
- `acme.novumdesk.com` ✅
- `any-organization.novumdesk.com` ✅
