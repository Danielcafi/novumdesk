# 🚀 NovumDesk Deployment Guide

This guide covers deploying NovumDesk to various platforms, from localhost to production.

## 🏠 Localhost Development

### Quick Start
```bash
# 1. Install dependencies
npm install

# 2. Create environment file
echo "NODE_ENV=development" > .env
echo "USE_DEV_AUTH=true" >> .env
echo "SESSION_SECRET=dev-secret-key-12345" >> .env
echo "PORT=5000" >> .env

# 3. Start development server
npm run dev
```

### With Database (Optional)
```bash
# 1. Set up PostgreSQL
createdb novumdesk

# 2. Add to .env
echo "DATABASE_URL=postgresql://username:password@localhost:5432/novumdesk" >> .env

# 3. Push schema
npm run db:push

# 4. Start server
npm run dev
```

**Access:** `http://localhost:5000`

## 🌐 Production Deployment Options

### Option 1: Vercel (Recommended for Frontend + API)

**Pros:** Easy setup, great for React apps, automatic deployments
**Cons:** Serverless functions have time limits

#### Setup:
1. **Install Vercel CLI:**
   ```bash
   npm i -g vercel
   ```

2. **Deploy:**
   ```bash
   vercel
   ```

3. **Set Environment Variables in Vercel Dashboard:**
   ```
   DATABASE_URL=your-production-database-url
   SESSION_SECRET=your-production-session-secret
   NODE_ENV=production
   SENDGRID_API_KEY=your-sendgrid-key
   ```

4. **Database Setup:**
   - Use Neon, Supabase, or Railway for PostgreSQL
   - Run `npm run db:push` after deployment

### Option 2: Railway (Recommended for Full-Stack)

**Pros:** Simple deployment, built-in database, great for Node.js
**Cons:** Paid plans for production

#### Setup:
1. **Connect GitHub:**
   - Go to [Railway.app](https://railway.app)
   - Connect your GitHub repository

2. **Add Database:**
   - Click "New" → "Database" → "PostgreSQL"
   - Copy the connection string

3. **Set Environment Variables:**
   ```
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   SESSION_SECRET=your-production-session-secret
   NODE_ENV=production
   SENDGRID_API_KEY=your-sendgrid-key
   ```

4. **Deploy:**
   - Railway auto-deploys on git push
   - Access your app at the provided URL

### Option 3: Render (Good Alternative)

**Pros:** Free tier available, easy setup
**Cons:** Slower cold starts

#### Setup:
1. **Connect Repository:**
   - Go to [Render.com](https://render.com)
   - Connect your GitHub repository

2. **Create Web Service:**
   - Choose "Web Service"
   - Set build command: `npm install && npm run build`
   - Set start command: `npm start`

3. **Add Database:**
   - Create PostgreSQL database
   - Copy connection string

4. **Set Environment Variables:**
   ```
   DATABASE_URL=your-render-database-url
   SESSION_SECRET=your-production-session-secret
   NODE_ENV=production
   SENDGRID_API_KEY=your-sendgrid-key
   ```

### Option 4: DigitalOcean App Platform

**Pros:** Full control, scalable
**Cons:** More complex setup

#### Setup:
1. **Create App:**
   - Go to DigitalOcean App Platform
   - Connect your GitHub repository

2. **Configure Build:**
   - Build command: `npm install && npm run build`
   - Run command: `npm start`

3. **Add Database:**
   - Create managed PostgreSQL database
   - Set connection string

### Option 5: Docker Deployment

**For any VPS or cloud provider:**

```bash
# 1. Build Docker image
docker build -t novumdesk .

# 2. Run with environment variables
docker run -p 5000:5000 \
  -e DATABASE_URL=your-database-url \
  -e SESSION_SECRET=your-session-secret \
  -e NODE_ENV=production \
  novumdesk
```

## 🔧 Production Environment Variables

Create a `.env.production` file with:

```env
# Required
NODE_ENV=production
DATABASE_URL=postgresql://username:password@host:port/database
SESSION_SECRET=your-super-secure-session-secret-here

# Optional but recommended
SENDGRID_API_KEY=your-sendgrid-api-key
REPL_ID=your-replit-id
REPLIT_DOMAINS=your-domain.com

# Server
PORT=5000
```

## 🗄️ Database Setup for Production

### Option 1: Neon (Recommended)
1. Go to [Neon.tech](https://neon.tech)
2. Create a new project
3. Copy the connection string
4. Run `npm run db:push` to create tables

### Option 2: Supabase
1. Go to [Supabase.com](https://supabase.com)
2. Create a new project
3. Go to Settings → Database
4. Copy the connection string
5. Run `npm run db:push` to create tables

### Option 3: Railway Database
1. In Railway dashboard
2. Add PostgreSQL database
3. Copy the connection string
4. Run `npm run db:push` to create tables

## 🚀 Deployment Checklist

### Before Deployment:
- [ ] Set up production database
- [ ] Configure environment variables
- [ ] Test locally with production settings
- [ ] Set up domain (optional)
- [ ] Configure email service (SendGrid)

### After Deployment:
- [ ] Run database migrations: `npm run db:push`
- [ ] Test all functionality
- [ ] Set up monitoring
- [ ] Configure backups
- [ ] Set up SSL certificate (usually automatic)

## 🔍 Troubleshooting

### Common Issues:

**Database Connection Errors:**
- Check DATABASE_URL format
- Ensure database is accessible from your deployment platform
- Run `npm run db:push` after deployment

**Build Errors:**
- Check Node.js version (requires 18+)
- Ensure all dependencies are in package.json
- Check for TypeScript errors: `npm run check`

**Environment Variables:**
- Ensure all required variables are set
- Check variable names match exactly
- Restart the application after changing variables

**Port Issues:**
- Most platforms use PORT environment variable
- Check your platform's port requirements

## 📊 Monitoring & Maintenance

### Health Checks:
- API Health: `https://your-domain.com/api/v1/health`
- Database: Check connection in dashboard

### Logs:
- Most platforms provide log access
- Check for errors and performance issues

### Updates:
- Deploy updates by pushing to your repository
- Most platforms auto-deploy on push
- Test in staging environment first

## 🎯 Recommended Deployment Flow

1. **Start with Railway** (easiest for beginners)
2. **Set up Neon database** (free tier available)
3. **Configure environment variables**
4. **Deploy and test**
5. **Set up custom domain** (optional)
6. **Configure email service**
7. **Set up monitoring**

This gives you a production-ready NovumDesk portal that can handle real users and support tickets!
