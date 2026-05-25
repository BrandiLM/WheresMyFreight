# Deploying "Where's My Freight?"

Three ways to deploy. Pick the one that works for you.

---

## Option 1: Railway (Easiest — Recommended)

Railway is the simplest way to get this live. It auto-detects Node.js and PostgreSQL.

### Steps
```bash
# 1. Install Railway CLI
npm install -g @railway/cli

# 2. Login
railway login

# 3. From the project directory
cd /home/team/shared/whereismyfreight

# 4. Initialize
railway init

# 5. Add PostgreSQL
railway add postgres

# 6. Set environment variables
railway env set JWT_SECRET=$(openssl rand -hex 32)
railway env set FRONTEND_URL=https://web-yourproject.up.railway.app

# 7. Deploy
railway up

# 8. Set up the database schema
railway run --service api "node src/utils/init-db.js"
```

Railway gives you a URL like `web-yourproject.up.railway.app` — done.

**Pricing:** Free tier includes PostgreSQL and 500hrs/mo of compute.

---

## Option 2: Fly.io (Good for US/EU regions)

Fly.io gives you edge-deployed apps with global regions.

### Prerequisites
- `flyctl` CLI installed (`curl -L https://fly.io/install.sh | sh`)
- Fly.io account

### Steps

```bash
# 1. Launch the app
cd /home/team/shared/whereismyfreight
fly launch

# 2. Attach PostgreSQL
fly postgres create --name wmf-db
fly postgres attach wmf-db

# 3. Generate a secure JWT secret
fly secrets set JWT_SECRET=$(openssl rand -hex 32)

# 4. Set frontend URL
fly secrets set FRONTEND_URL=https://wmf-app.fly.dev

# 5. Deploy
fly deploy

# 6. Initialize database schema
fly ssh console -C "node api/src/utils/init-db.js"
```

Your app will be at `https://wmf-app.fly.dev`.

**Pricing:** ~$5-15/mo for a basic app + small PostgreSQL.

---

## Option 3: VPS (Docker — Most Control)

For a VPS (DigitalOcean, Linode, Hetzner, etc.):

```bash
# On the VPS:
git clone <your-repo> whereismyfreight
cd whereismyfreight

# Create .env with production values
cp .env.example .env
# Edit .env:
#   NODE_ENV=production
#   DATABASE_URL=postgresql://... 
#   JWT_SECRET=<random-64-char-string>
#   FRONTEND_URL=https://yourdomain.com

# Start everything
docker compose up -d --build

# Set up a reverse proxy (nginx/caddy) pointing at port 3000
```

---

## Post-Deploy Checklist

- [ ] Visit `https://yourdomain.com/admin` and log in with `admin@whereismyfreight.com / PlatformAdmin123!`
- [ ] Create a test tenant (CFS warehouse or drayage carrier)
- [ ] Create a test customer
- [ ] Create a test shipment (both LCL and FCL types)
- [ ] Add tracking events
- [ ] Verify the public tracking page works (no login)
- [ ] Set up a custom domain for the first tenant

---

## Custom Domain Setup (White-Label)

Each tenant gets a subdomain like `track.easleytransportation.com`.

### With Railway
1. Go to Railway dashboard → your web service → Settings → Domains
2. Add a custom domain: `track.easleytransportation.com`
3. Set a CNAME record at your DNS provider pointing to Railway's domain

### With Fly.io
```bash
fly certs add track.easleytransportation.com
```
Then add a CNAME at your DNS provider pointing to `wmf-app.fly.dev`.

---

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `NODE_ENV` | Environment | `production` |
| `PORT` | API port | `3001` |
| `DATABASE_URL` | PostgreSQL connection | `postgresql://user:pass@host:5432/db` |
| `JWT_SECRET` | Token signing key | `<random-string>` |
| `FRONTEND_URL` | Frontend URL (CORS) | `https://yourdomain.com` |
| `NEXT_PUBLIC_API_URL` | API URL (from frontend) | `https://api.yourdomain.com/api/v1` |