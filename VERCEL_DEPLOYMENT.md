# Vercel Deployment Guide

## Prerequisites
1. Install Vercel CLI: `npm i -g vercel`
2. Login to Vercel: `vercel login`

## Environment Variables
Set these in your Vercel dashboard (Project Settings > Environment Variables):

### Required Variables:
- `DATABASE_URL` - Your PostgreSQL database connection string
- `SESSION_SECRET` - A secure random string for session encryption
- `NODE_ENV` - Set to `production`

### Optional Variables:
- `SENDGRID_API_KEY` - For email functionality
- `REPL_ID` - If using Replit authentication
- `REPLIT_DOMAINS` - Comma-separated list of allowed domains
- `ISSUER_URL` - OIDC issuer URL (default: https://replit.com/oidc)

## Deployment Steps

### 1. Build the Project
```bash
npm run build
```

### 2. Deploy to Vercel
```bash
vercel
```

### 3. Set Environment Variables
In your Vercel dashboard:
1. Go to your project
2. Click "Settings" > "Environment Variables"
3. Add all required variables listed above

### 4. Redeploy
After setting environment variables:
```bash
vercel --prod
```

## Widget Integration
Your widget will be available at:
- `https://your-domain.vercel.app/widget.js`
- `https://your-domain.vercel.app/widget-demo.html`

Update your test-widget.html to use the production URL:
```html
<script src="https://your-domain.vercel.app/widget.js" 
        data-form-id="demo-form-123" 
        data-org="demo-org">
</script>
```

## Troubleshooting

### Common Issues:
1. **Build Failures**: Ensure all dependencies are in `package.json`
2. **Database Connection**: Verify `DATABASE_URL` is correctly set
3. **Widget Not Loading**: Check that static files are properly served
4. **Session Issues**: Ensure `SESSION_SECRET` is set and secure

### Debug Commands:
```bash
# Check build locally
npm run build
npm start

# Check Vercel logs
vercel logs

# Test deployment
vercel dev
```
