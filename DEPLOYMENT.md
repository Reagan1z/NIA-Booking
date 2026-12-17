# Hosting Guide: Vercel (Frontend) + Render (Backend) + Neon (PostgreSQL)

This setup runs completely free with **no WSL** required and no 30-day database expiration.

---

## 1. Database Setup on Neon (PostgreSQL)

1. Create a free account and project at **https://neon.tech** (select **PostgreSQL 16/17**, region closest to your Render region).
2. Copy the **Connection String** (use the pooled or direct `postgresql://...?sslmode=require` URL; keep a **direct** URL handy for `prisma migrate deploy` if you use pooling).
3. Push migrations & seed initial roles, `ACC-CENTRAL` office, categories, capacity slots, and admin account (`ADM-0042` / `AdminPass123!`) once from your local machine:
   ```powershell
   cd backend
   $env:DATABASE_URL="postgresql://YOUR_NEON_CONNECTION_STRING?sslmode=require"
   npx prisma migrate deploy
   npm run prisma:seed
   ```
   *(Change the seeded admin password immediately after first production login.)*

---

## 2. Backend Deployment on Render (Free Web Service)

1. Push this repository to **GitHub**.
2. In **https://render.com**, choose **New → Blueprint** (uses [`render.yaml`](render.yaml)) or **New → Web Service** connected to your repo:
   - **Root Directory:** `backend`
   - **Build Command:** `npm ci && npx prisma generate`
   - **Start Command:** `npm run prisma:deploy && npm start`
   - **Health Check Path:** `/health`
   - **Instance Type:** `Free`
3. Set the prompted environment variables in Render:
   - `DATABASE_URL` = your Neon connection string (`?sslmode=require`)
   - `CORS_ORIGIN` = your Vercel URL once deployed (e.g. `https://nia-aams.vercel.app`)
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` = auto-generated strong secrets (already handled by `render.yaml`)
4. Deploy and verify `https://<your-render-service>.onrender.com/ready` returns `{"status":"ready","checks":{"database":"up",...}}`.

---

## 3. Frontend Deployment on Vercel (Free Hobby)

1. In **https://vercel.com**, click **Add New → Project** and import your GitHub repository.
2. Vercel auto-detects Vite using [`vercel.json`](vercel.json) (`npm run build` → `dist`).
3. Add the Environment Variable in Vercel **Settings → Environment Variables**:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com` *(no trailing slash)*
4. Deploy!
5. Copy your final Vercel URL (e.g. `https://nia-aams.vercel.app`) back into Render's `CORS_ORIGIN` environment variable and save (Render auto-restarts with the updated CORS allowlist).

---

## Notes on Free-Tier Behavior

- **Render Free Web Service** spins down after 15 minutes of inactivity; the first request after idle takes ~30–50 seconds to wake.
- **Neon Free Database** scales to zero after 5 minutes of inactivity (`DB_POOL_MIN=0` is configured in `render.yaml` so idle connections close cleanly) and wakes in under a second.
- **Swagger / OpenAPI docs** remain accessible on the backend at `https://<your-render-service>.onrender.com/api/docs`.
