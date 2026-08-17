# SSL Certificate Installation Feature

## ✅ **What Was Added**

The domain manager now:
1. **Detects if a domain-specific SSL certificate is installed** (not just any certificate)
2. **Shows SSL certificate status** with clear indicators
3. **Provides an "Install SSL" button** to install certificates from the UI
4. **Distinguishes between** domain-specific certificates and default certificates

## 🔍 **SSL Certificate Detection**

The system now checks:
- ✅ If a domain-specific certificate file exists (`/etc/letsencrypt/live/{domain}/fullchain.pem`)
- ✅ If the certificate matches the domain name
- ✅ Certificate validity and expiration
- ✅ Whether using default certificate (which causes browser warnings)

## 📊 **Status Display**

### **1. Domain-Specific Certificate Installed** ✅
- Shows: "Installed & Valid" badge
- Displays certificate issuer
- Shows expiration date
- Green shield icon

### **2. Using Default Certificate** ⚠️
- Shows: "Using Default Certificate" badge
- Warning message about browser security warnings
- "Install SSL Certificate" button available
- Yellow shield icon

### **3. No Certificate** ❌
- Shows: "Not Installed" badge
- Warning message
- "Install SSL Certificate" button available
- Gray shield icon

## 🔧 **Install SSL Button**

When a domain-specific certificate is not installed:
1. Click "Install SSL Certificate" button
2. Confirmation dialog appears
3. System installs certificate using Certbot (Let's Encrypt)
4. Updates nginx configuration automatically
5. Reloads nginx
6. Status updates to show installed certificate

## 📋 **API Endpoint**

**POST** `/api/organizations/:id/install-ssl`

**Requirements:**
- Domain must be verified first
- Certbot must be installed and configured
- Sudo access for certbot commands

**Response:**
```json
{
  "message": "SSL certificate installed successfully",
  "success": true,
  "sslCertificateInfo": {
    "isValid": true,
    "hasDomainSpecificCertificate": true,
    "issuer": "Let's Encrypt",
    "validTo": "2024-12-25T00:00:00.000Z",
    "daysUntilExpiry": 45
  },
  "nginxConfigured": true
}
```

## ⚙️ **Configuration**

For SSL installation to work, you need:

1. **Certbot installed:**
   ```bash
   sudo apt install certbot python3-certbot-nginx
   ```

2. **Passwordless sudo for certbot:**
   ```bash
   sudo visudo
   # Add: your-user ALL=(ALL) NOPASSWD: /usr/bin/certbot
   ```

3. **Environment variables (optional):**
   ```bash
   CERTBOT_ENABLED=true
   CERTBOT_EMAIL=admin@novumdesk.com
   ```

## 🎯 **User Experience**

### **Before SSL Installation:**
```
┌─────────────────────────────────────────┐
│ ⚠️ HTTPS/SSL Certificate                │
│    Using Default Certificate            │
│    [Install SSL Certificate] ← Button   │
└─────────────────────────────────────────┘
```

### **After SSL Installation:**
```
┌─────────────────────────────────────────┐
│ ✅ HTTPS/SSL Certificate                │
│    Installed & Valid                    │
│    Issued by: Let's Encrypt             │
│    Expires: 12/25/2024 (45 days)       │
└─────────────────────────────────────────┘
```

## 🔄 **How It Works**

1. **Domain Verification** → Domain is verified (DNS/ownership)
2. **SSL Check** → System checks if domain-specific certificate exists
3. **Status Display** → UI shows current SSL status
4. **Install Button** → User clicks "Install SSL Certificate"
5. **Certificate Installation** → Certbot issues certificate
6. **Nginx Update** → Config updated with certificate paths
7. **Status Update** → UI shows installed certificate

## ⚠️ **Important Notes**

1. **Domain must be verified** before SSL installation
2. **DNS must point to server** for Let's Encrypt verification
3. **Port 80 must be accessible** for HTTP-01 challenge
4. **Browser cache** may need to be cleared after installation

## 🎉 **Result**

Users can now:
- ✅ See SSL certificate status at a glance
- ✅ Know if they're using a default certificate (which causes warnings)
- ✅ Install SSL certificates with one click
- ✅ No need for manual certbot commands

