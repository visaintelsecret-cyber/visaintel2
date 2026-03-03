# Step-by-Step: Hosting Visaintel on Render

A complete guide to deploy the Visaintel platform on Render.

---

## Before You Start

- [ ] Render account: [Sign up](https://render.com)
- [ ] GitHub account with this repo
- [ ] Repo pushed to GitHub (e.g. `git push origin main`)

---

## Option A: One-Click Blueprint (Recommended)

### Step 1: Push Your Code to GitHub

```bash
cd /path/to/visaintel
git add .
git commit -m "Prepare for Render deployment"
git push origin main
```

### Step 2: Create a Blueprint on Render

1. Go to [dashboard.render.com](https://dashboard.render.com)
2. Click **New +** (top right)
3. Select **Blueprint**
4. Click **Connect a repository** (or connect GitHub if not already)
5. Select your `visaintel` repository
6. Render will detect `render.yaml`
7. Click **Apply**

### Step 3: Wait for Deploy

1. Render creates:
   - A **Web Service** (visaintel)
   - A **PostgreSQL** database (visaintel-db)
2. First build takes 2–5 minutes
3. Watch the **Logs** tab for progress

### Step 4: Get Your URL

1. When deploy shows **Live** (green), click your service name
2. Your app URL: `https://visaintel.onrender.com` (or similar)
3. Test: `https://visaintel.onrender.com/health`
4. Frontend: `https://visaintel.onrender.com/ds160-form/`

---

## Option B: Manual Setup

### Step 1: Create a PostgreSQL Database

1. Go to [dashboard.render.com](https://dashboard.render.com)
2. Click **New +** → **PostgreSQL**
3. Fill in:
   - **Name:** `visaintel-db`
   - **Region:** Oregon (or closest to you)
   - **PostgreSQL:** 16
   - **Plan:** Starter
4. Click **Create Database**
5. Wait 1–2 minutes for provisioning
6. In the database page, find **Connection**:
   - Copy **External Database URL** (you need this in Step 3)

### Step 2: Generate Secrets

On your computer, run:

```bash
# JWT secret (min 16 chars)
openssl rand -hex 32

# Encryption key (min 32 chars)
openssl rand -hex 32
```

Save both values; you’ll add them as environment variables.

### Step 3: Create a Web Service

1. In Render Dashboard, click **New +** → **Web Service**
2. **Connect repository:**
   - Connect GitHub if needed
   - Select the `visaintel` repo
3. Configure:

| Field | Value |
|-------|-------|
| Name | `visaintel` |
| Region | Same as database (e.g. Oregon) |
| Branch | `main` |
| Root Directory | *(leave blank)* |
| Runtime | Node |
| Build Command | `npm install && npm run build` |
| Start Command | `npm run deploy` |

4. Click **Advanced** before creating

### Step 4: Add Environment Variables

In the **Environment** section, add:

| Key | Value |
|-----|-------|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | *(paste External URL from Step 1)* |
| `DATABASE_SSL` | `true` |
| `JWT_SECRET` | *(paste first value from Step 2)* |
| `ENCRYPTION_KEY` | *(paste second value from Step 2)* |
| `CORS_ORIGIN` | `https://visaintel.onrender.com` |

> **Tip:** After the first deploy, replace `visaintel.onrender.com` with your actual Render URL.

### Step 5: Create Web Service

1. Click **Create Web Service**
2. Render will build and deploy
3. Wait for the **Live** status (2–5 min)

### Step 6: Verify

1. Open your service URL (e.g. `https://visaintel-xxxx.onrender.com`)
2. Health: `https://your-url.onrender.com/health` → should return `{"ok":true}`
3. DS-160 form: `https://your-url.onrender.com/ds160-form/`
4. Access: `https://your-url.onrender.com/access-cust/`

### Step 7: Update CORS (if needed)

1. Go to your Web Service → **Environment**
2. Edit `CORS_ORIGIN` to your exact URL (e.g. `https://visaintel-xxxx.onrender.com`)
3. Save; Render will redeploy

---

## Optional: Custom Domain

1. Web Service → **Settings** → **Custom Domains**
2. Click **Add Custom Domain**
3. Enter your domain (e.g. `app.yourdomain.com`)
4. Add the CNAME record Render shows to your DNS
5. Wait for SSL (usually a few minutes)
6. Set `CORS_ORIGIN` to `https://app.yourdomain.com`

---

## Optional: Seed Test Data

From your machine, with `DATABASE_URL` set to your Render Postgres:

```bash
export DATABASE_URL="postgres://user:pass@host.render.com:5432/dbname?sslmode=require"
npm run seed:ds160
```

Get the URL from: Render Dashboard → visaintel-db → **Connection** → **External Database URL**.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Build fails | Ensure Node ≥18. Check build logs for errors |
| "Database connection refused" | Use External URL, set `DATABASE_SSL=true` |
| "JWT_SECRET invalid" | Use a new value from `openssl rand -hex 32` |
| "ENCRYPTION_KEY invalid" | Must be ≥32 chars; use `openssl rand -hex 32` |
| CORS errors | Set `CORS_ORIGIN` to your exact app URL |
| 503 on first load | Starter plan is always on; 503 usually means deploy still in progress |

---

## Plan Reference

| Plan | Web Service | Database |
|------|-------------|----------|
| Starter | Always on | Persistent |
| Standard | Always on, more resources | Larger storage |
| Pro | Autoscaling, more instances | High availability |

Edit `plan` in `render.yaml` to change tiers.
