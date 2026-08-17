# Novumdesk Portal - Domain Structure Guide

## 🏗️ **Domain Architecture**

### **Main App Domain**
- **URL**: `app.novumdesk.com` (or `novumdesk.com`)
- **Purpose**: Main application dashboard where users log in and manage their organizations
- **Access**: Requires authentication
- **Features**: Organization selection, user management, global settings

### **Organization Subdomains**
- **URL**: `{organization-subdomain}.novumdesk.com`
- **Purpose**: Organization-specific dashboard
- **Access**: Requires authentication + organization access
- **Features**: Organization-specific tickets, help center, team management

### **Public Pages**
- **URL**: `{organization-subdomain}.novumdesk.com/public/*`
- **Purpose**: Public help centers and contact forms
- **Access**: No authentication required
- **Features**: Help articles, contact forms, knowledge base

## 🔧 **How It Works**

### **1. Main App Domain (`app.novumdesk.com`)**
```
User visits: app.novumdesk.com
↓
Organization routing middleware: No organization identifier found
↓
Serves: Main frontend (login/organization selection)
↓
User logs in and selects organization
```

### **2. Organization Subdomain (`acme.novumdesk.com`)**
```
User visits: acme.novumdesk.com
↓
Organization routing middleware: Extracts "acme" as organization identifier
↓
Looks up organization with subdomain "acme"
↓
Serves: Organization-specific dashboard
```

### **3. Public Pages (`acme.novumdesk.com/public/help`)**
```
User visits: acme.novumdesk.com/public/help
↓
Organization routing middleware: Extracts "acme" + marks as public access
↓
Serves: Public help center for "acme" organization
```

## 📋 **Domain Configuration**

### **DNS Setup**
You need to configure your DNS to support wildcard subdomains:

```
# Main domain
app.novumdesk.com → Your server IP

# Wildcard subdomain (for organization subdomains)
*.novumdesk.com → Your server IP
```

### **Nginx Configuration**
The vhost.txt template handles all subdomains with a single configuration:

```nginx
server_name app.novumdesk.com *.novumdesk.com;
```

## 🚀 **Testing Your Setup**

### **1. Test Main App**
```bash
# Should show login page
curl -I https://app.novumdesk.com
```

### **2. Test Organization Subdomain**
```bash
# Should show organization dashboard (if authenticated)
curl -I https://your-org.novumdesk.com
```

### **3. Test Public Pages**
```bash
# Should show public help center
curl -I https://your-org.novumdesk.com/public/help
```

## 🔍 **Troubleshooting**

### **Common Issues**

**"Organization not found" error:**
- Check if the organization subdomain exists in the database
- Verify the organization is active
- Check DNS resolution for the subdomain

**Frontend not loading:**
- Ensure the main app domain is properly configured
- Check if static files are being served correctly
- Verify Nginx configuration

**Authentication issues:**
- Check if the user has access to the organization
- Verify JWT token is valid
- Check organization membership

### **Debug Commands**
```bash
# Check DNS resolution
nslookup your-org.novumdesk.com

# Test subdomain access
curl -v https://your-org.novumdesk.com

# Check application logs
pm2 logs novumdesk
```

## 📝 **Organization Setup Process**

### **1. Create Organization**
1. Visit `app.novumdesk.com`
2. Log in with your account
3. Create a new organization
4. Set the subdomain (e.g., "acme")

### **2. Access Organization Dashboard**
1. Visit `acme.novumdesk.com`
2. Log in with your account
3. You'll see the organization-specific dashboard

### **3. Set Up Public Pages**
1. In the organization dashboard, go to Help Center
2. Create help articles
3. They'll be available at `acme.novumdesk.com/public/help`

## 🌐 **Custom Domains (Advanced)**

### **Setting Up Custom Domains**
Organizations can use their own domains:

```
# Instead of: acme.novumdesk.com
# Use: help.acme.com
```

**Requirements:**
1. Organization must verify domain ownership
2. DNS must point to your server
3. SSL certificate must be configured

**Configuration:**
1. In organization settings, add custom domain
2. Verify domain ownership
3. Update DNS records
4. Configure SSL certificate

---

**Your Novumdesk portal now supports both main app and organization subdomains!**
