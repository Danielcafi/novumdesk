Below is the **exact, practical guide** to implement **multi-tenant subdomains + custom domains** for your helpdesk platform (like Freshdesk, Zendesk, Intercom, etc.).

---

# ✅ **What You Want to Achieve**

### **1. Default subdomain for each customer**

Example:

* `customer1.yourdomain.com`
* `customer2.yourdomain.com`

### **2. Allow customers to connect their own domain**

Example:

* `support.customer.com` → points to → their helpdesk hosted by you

This is called **custom domain mapping** or **domain whitelabeling**.

---

# 🧱 **Overview of the Technical Requirements**

To support this properly, you need:

1. **Wildcard SSL certificate** *and/or* **on-demand SSL (via Let's Encrypt)**
2. **Wildcard DNS**: `*.yourdomain.com`
3. **Routing logic** to detect the domain/subdomain and serve the right workspace
4. **Verification system** to confirm users own their custom domain
5. **CDN or reverse-proxy** like Cloudflare, Nginx, Traefik, or AWS ALB

---

# 🎯 Step-by-Step Implementation Guide

---

# **STEP 1 — Configure Wildcard DNS for subdomains**

In your DNS provider, add:

```
Type: A / CNAME
Host: *.yourdomain.com
Value: Your server or load balancer IP
```

This allows **any tenant subdomain** to resolve without manual DNS edits.

---

# **STEP 2 — Map subdomain → workspace in your backend**

When a request comes in:

```
helpcenter = extractSubdomain(domain)
workspace = lookupWorkspace(helpcenter)
serve(workspace)
```

Example:

```
GET https://acme.yourdomain.com
→ "acme" → tenant record → load ACME helpdesk
```

If no subdomain → serve main website.

---

# **STEP 3 — Let users add their custom domain**

Inside your app dashboard:

### They enter:

```
support.theircompany.com
```

### You instruct them to add:

```
CNAME support.theircompany.com → custom.yourdomain.com
```

or if using an apex/root domain:

```
A record theircompany.com → your server IP (requires SSL)
```

---

# **STEP 4 — DNS Verification (Critical)**

Before activating their custom domain, verify they own it.

### You generate a unique token:

```
acme-xyz-12345
```

### You tell them to create a TXT record:

```
_acmechallenge.support.theircompany.com = acme-xyz-12345
```

### Your backend periodically checks (every 5–30 minutes):

* Does TXT record match?
* Does CNAME point to your domain?

When verified → mark domain as **active**.

---

# **STEP 5 — Issue SSL Certificate for the Custom Domain**

You MUST issue SSL certificates per custom domain.

### Options:

### **Option A — Use Let's Encrypt Automatically**

Use:

* Certbot
* Traefik (best for auto SSL)
* Caddy (auto SSL by default)
* Cloudflare SSL for SaaS (enterprise-level)
* AWS ACM + CloudFront

Your backend triggers:

```
request_certificate("support.theircompany.com")
```

Then store certificate → your reverse proxy serves it.

---

# **STEP 6 — Configure Reverse Proxy Routing**

### Example: NGINX

```
server {
    server_name *.yourdomain.com support.theircompany.com;

    location / {
        proxy_pass http://app:3000;
        proxy_set_header Host $host;
    }
}
```

Your app uses the `Host` header to identify the tenant.

### Example: Node.js / Express

```js
app.use((req, res, next) => {
  const host = req.headers.host;

  const workspace = findWorkspaceByDomain(host);
  if (!workspace) return res.status(404).send("Helpdesk not found");

  req.workspace = workspace;
  next();
});
```

---

# **STEP 7 — Activate the Custom Domain**

Once DNS + SSL is ready:

✔ Save domain as active
✔ Attach domain → workspace
✔ Route all traffic hitting that domain → tenant helpdesk

---

# **STEP 8 — (Optional but recommended) Use a CDN**

The best setup is:

### **Cloudflare → Your Load Balancer → App Server**

Cloudflare gives:

* Free SSL
* DNS management
* Page rules
* Automatic CNAME flattening
* Custom domain for SaaS (Enterprise feature)

---

# 🧩 Recommended Architecture (Simple & Powerful)

```
Cloudflare DNS
     ↓
Cloudflare Proxy (SSL + security)
     ↓
NGINX / Traefik (per-domain SSL)
     ↓
Your Node.js / Laravel / Django app
     ↓
Database identifies tenant by domain
```

---

# 📝 What to Store Per Workspace in DB

### Table: `domains`

| workspace_id | domain              | type      | verified | ssl_status |
| ------------ | ------------------- | --------- | -------- | ---------- |
| 1            | acme.yourdomain.com | subdomain | true     | wildcard   |
| 1            | support.acme.com    | custom    | true     | issued     |
| 2            | beta.yourdomain.com | subdomain | true     | wildcard   |
| 2            | help.beta.org       | custom    | false    | pending    |

---

# 💡 Example Platforms That Use This Same Flow

* Notion custom domains
* Shopify custom domains
* Freshdesk & Zendesk help centers
* Supabase platform project URLs
* Webflow
* Bubble.io

All follow the exact same process.

---

# 🎉 **If You Want, I Can Build This Entire Feature Blueprint for You**

Just tell me:

1. **Your backend language/framework**
   (Node.js, Laravel, Django, Go?)
2. **Your hosting provider**
   (VPS, AWS, GCP, Vercel, Render?)
3. **Do you want wildcard SSL or per-domain SSL?**

I can then give you:

* Architecture diagram
* Code samples
* DNS instructions for your users
* Verification endpoints
* SSL automation script
* Database schema
* Full setup step-by-step

Just tell me your stack.
