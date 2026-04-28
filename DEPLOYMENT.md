# Deployment Guide

This service is an Express app that serves both the API and static frontend from `node server.js`.

Runtime requirements:

- binds to `process.env.PORT`
- returns `200` from `GET /api/health`
- connects to MongoDB before the server starts accepting traffic

## 1) Environment Contract

Set these before production deploys:

- `NODE_ENV=production`
- `PORT`
  Use the port assigned by the platform. `5000` is the local default.
- `MONGO_URI`
  Required. Startup fails if the value is missing or MongoDB is unavailable.
- `JWT_SECRET`
  Required. Use a long random value, ideally 32+ characters.
- `CORS_ORIGIN`
  Recommended for production. Use a comma-separated allowlist of browser origins.
  Example: `https://travelglow.vn,https://www.travelglow.vn`

Notes:

- If `CORS_ORIGIN` is unset, the app allows any origin. That is acceptable for local development, but too broad for an internet-facing deployment that serves browsers.
- Treat `CORS_ORIGIN` as a strict production setting whenever you need browser traffic limited to known frontend domains.
- Keep `PORT` aligned with the app and the platform. Do not hardcode it in application code.

## 2) Pre-Deploy Checks

1. Confirm `MONGO_URI`, `JWT_SECRET`, and `CORS_ORIGIN` are set correctly.
2. Confirm MongoDB access from the target platform and that backups are enabled.
3. Confirm the start command is `node server.js` or `npm start`.
4. Confirm `/api/health` is used as the platform health check.
5. Confirm rollback does not depend on a schema migration.

## 3) Render Deployment

The included [`render.yaml`](./render.yaml) keeps the Render setup explicit:

- build command: `npm ci --omit=dev --no-audit --no-fund`
- start command: `node server.js`
- health check path: `/api/health`

Rollout:

1. Push the branch or merge target to the connected Git provider.
2. Verify the Render service has the environment variables from section 1.
3. Deploy or wait for auto-deploy.
4. Watch logs until the service reaches `Live`.
5. Verify `https://<your-domain>/api/health` returns `200`.

Post-deploy checks:

- logs show `MongoDB connected.`
- logs show `Server running on port ...`
- health checks stay green for at least 10 to 15 minutes

## 4) Docker Deployment

The Docker image is configured for production:

- `NODE_ENV=production`
- `PORT=5000`
- `EXPOSE 5000`
- container health check against `/api/health`
- non-root `node` user

Build and run:

```bash
docker build -t travel-glow .
docker run -d \
  --name travel-glow \
  -p 5000:5000 \
  -e NODE_ENV=production \
  -e PORT=5000 \
  -e MONGO_URI="your_mongo_uri" \
  -e JWT_SECRET="your_long_secret" \
  -e CORS_ORIGIN="https://your-domain.com" \
  travel-glow
```

Quick checks:

```bash
docker ps
docker logs --tail=100 travel-glow
curl http://127.0.0.1:5000/api/health
docker inspect --format='{{json .State.Health}}' travel-glow
```

Use Nginx or Caddy in front of the container for HTTPS and domain routing.

## 4.1) Netlify Note (Frontend Only)

This repository is a fullstack Express app. Netlify can host the static frontend files, but not the long-running Node.js API server in `server.js`.

What this means:

- `netlify.toml` now sets `publish = "public"` and rewrites clean URLs (`/tours`, `/dashboard`, etc.) to their `.html` files.
- This fixes Netlify `Page not found` for frontend routes.
- API routes (`/api/*`) still require a separate backend host (Render/Railway/VPS) connected to MongoDB.

Recommended setup:

1. Deploy backend (this repo) to Render using section 3.
2. Deploy frontend to Netlify from this same repo.
3. Configure API proxy from Netlify to your backend domain (for example with a Netlify redirect rule for `/api/*`).
4. Set backend `CORS_ORIGIN` to your Netlify domain.

## 5) Post-Deploy Verification

Validate the service in this order:

1. `GET /api/health` returns `200`.
2. Startup logs do not show MongoDB failures or repeated restarts.
3. Register and login succeed.
4. Booking create/read works.
5. Community post create/like/delete works.
6. Chat works for both user support and admin thread views.
7. Notifications load, unread counts update, and mark-as-read works.
8. `/settings` loads and a changed preference persists after reload.
9. Admin pages remain restricted to admin accounts.
10. Browser requests from allowed frontend domains succeed, and blocked origins fail when `CORS_ORIGIN` is set.

Watch the service closely for the first 15 minutes after deploy. If health checks flap, the app restarts repeatedly, or critical auth/booking/chat flows fail, roll back instead of debugging in place.

## 6) Rollback Notes

Rollback is straightforward because this path does not include schema migrations.

Roll back immediately if any of these occur:

- `/api/health` fails
- the process cannot connect to MongoDB
- login, booking, chat, or notification flows break
- error rate or restart rate spikes right after release

Rollback options:

- Render: redeploy the previous successful version from the dashboard
- Docker or VPS: restart the previous image tag or container definition

After rollback:

1. Confirm `/api/health` is green again.
2. Re-check auth, booking, chat, and notification flows.
3. Review logs from the failed release before trying again.

## 7) Optional Seed in Production

Do not run the seed script against a live database unless demo data is intentional.

```bash
npm run seed
```

Use it only for staging or disposable demo environments.
