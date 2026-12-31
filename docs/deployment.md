# Deployment (Vercel + Railway)

How to deploy trackwise.ai with the **Next.js 16 frontend on Vercel** and the **FastAPI backend (plus hosted A2A agents
and Agent Skills) on Railway**, backed by Neon PostgreSQL, Firebase Auth, Backblaze B2, and Gemini (**D231**).

## Deployment architecture

```mermaid
flowchart LR
    Browser["Browser"] -->|HTTPS| Vercel["Vercel (web/, Node 24)"]
    Vercel -->|afterFiles rewrite /api/v1/*| Railway["Railway (Dockerfile, Python 3.14)"]
    Vercel -->|Node.js SSE proxy POST /api/v1/agent| Railway
    Railway --> Neon["Neon PostgreSQL"]
    Railway --> B2["Backblaze B2 (Receipts)"]
    Railway --> Gemini["Google Gemini API"]
    Browser -->|Firebase Auth| Firebase["Firebase Auth"]
    Railway -->|RS256 JWKS check| Firebase
```

- **Same-origin API (`D184`):** Browser requests always go to `/api/v1/*` on your Vercel origin. Non-streaming API
  routes (including 5 MB receipt uploads) use `next.config.ts` `afterFiles` rewrites; `POST /api/v1/agent` streams
  AG-UI Server-Sent Events through `web/src/app/api/v1/agent/route.ts` (`maxDuration = 300`, `X-Accel-Buffering: no`)
  so Vercel does not buffer or time out assistant responses.
- **Zero-downtime container startup:** The root `Dockerfile` runs `backend/start.py`, which applies pending Alembic
  migrations (`alembic upgrade head`) and then replaces itself with `uvicorn` on `$PORT` with `--proxy-headers`.
  `railway.toml` configures `/health` readiness checks and restricts Railway rebuilds to backend/agent/skill changes.

---

## 1. Deploy the backend on Railway

1. Sign in at [railway.com](https://railway.com) and click **New Project → Deploy from GitHub repo**.
2. Select this repository. Railway automatically detects [`railway.toml`](../railway.toml) and [`Dockerfile`](../Dockerfile) at the repository root.
3. Open the service's **Variables** tab and set:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Your Neon PostgreSQL URL using `postgresql+psycopg://...?sslmode=require` |
| `GEMINI_API_KEY` | Your Google AI Studio API key |
| `GEMINI_MODEL` | Primary Gemini model (e.g. `gemini-3.5-flash-lite` on the free tier) — also accepts a comma-separated list |
| `GEMINI_FALLBACK_MODELS` | Optional comma-separated free-tier fallback models tried in order on `503`/`429` (e.g. `gemini-3.1-flash-lite,gemini-3.6-flash,gemini-3.8-flash,gemini-4-hydrogen`) |
| `AUTH_PROVIDER` | `firebase` |
| `FIREBASE_PROJECT_ID` | Your Firebase project ID (e.g. `your-firebase-project-id`) |
| `STORAGE_PROVIDER` | `b2` |
| `B2_KEY_ID` | Your Backblaze B2 application key ID |
| `B2_APPLICATION_KEY` | Your Backblaze B2 application key |
| `B2_BUCKET_NAME` | Your private Backblaze B2 bucket name |
| `B2_PREFIX` | `receipts/` |
| `PUBLIC_URL` | Your Vercel origin (e.g. `https://your-app.vercel.app` — set/update after Step 2) |

4. Under **Settings → Networking → Public Networking**, click **Generate Domain** and copy the HTTPS URL (for example
   `https://trackwise-api.up.railway.app`).
5. Wait for the deployment to go healthy and verify `https://<your-railway-domain>/health` returns `{"status":"ok"}`.
6. **Fresh Neon database only:** if your Neon database has no categories yet, seed the 8 default categories once:
   ```powershell
   railway run python backend/seed.py
   ```

---

## 2. Deploy the frontend on Vercel

1. Sign in at [vercel.com](https://vercel.com) and click **Add New → Project**, importing this repository.
2. Set **Root Directory** to `web` (Framework Preset: **Next.js**; Node.js version is pinned to `24.x` via
   `web/package.json`).
3. Add these **Environment Variables** before deploying:

| Variable | Value | Notes |
|---|---|---|
| `API_PROXY_TARGET` | `https://<your-railway-domain>` | No trailing slash; read at build time (rewrites) and runtime (SSE proxy). Never prefix with `NEXT_PUBLIC_` |
| `PUBLIC_URL` | `https://<your-vercel-domain>` | No trailing slash; also auto-detected from `VERCEL_PROJECT_PRODUCTION_URL` if unset |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | From Firebase Web app config | Public client identifier |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `<project-id>.firebaseapp.com` | Also added to CSP automatically |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `<project-id>` | Must match Railway's `FIREBASE_PROJECT_ID` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | From Firebase Web app config | Optional |

4. Click **Deploy** and copy the resulting Vercel URL (for example `https://trackwise-ai.vercel.app`).
5. Update `PUBLIC_URL` on **Railway** (and on **Vercel** if using a custom domain) to that exact `https://...` origin
   (no path or trailing slash), then redeploy so HSTS, canonical URLs, sitemap, and MCP origin checks match.

---

## 3. Allow the Vercel domain in Firebase Auth

1. Open [Firebase Console](https://console.firebase.google.com) → **Build → Authentication → Settings → Authorized domains**.
2. Click **Add domain** and add your Vercel hostname (e.g. `trackwise-ai.vercel.app`, plus your custom domain if you
   attach one).
3. Without this step, Google sign-in rejects requests from the deployed origin.
4. *(Optional, for strict third-party cookie blockers during mobile/PWA redirect sign-in)*: `web/next.config.ts`
   automatically proxies `/__/auth/*` and `/__/firebase/init.json` to `<project-id>.firebaseapp.com`. You can also set
   `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` to your Vercel hostname and add `https://<vercel-domain>/__/auth/handler` as an
   Authorized Redirect URI on your Google Cloud OAuth Web client.

---

## 4. Verify the live deployment

| Check | Expected result |
|---|---|
| `GET https://<railway-domain>/health` | `200 {"status":"ok"}` with `Cache-Control: no-store` |
| `GET https://<vercel-domain>/` and `/hi` | Server-rendered public pages with valid canonical URLs, `/sitemap.xml`, and `/robots.txt` |
| `https://<vercel-domain>/sign-in` | Email + Password and Google popup sign-in redirect to `/dashboard` |
| Add/edit/delete an expense on `/expenses` | Persists to Neon PostgreSQL; `/api/v1/*` requests succeed on the Vercel origin |
| Ask the AI assistant *"How much did I spend this month?"* | Streams tool chips, insight card, and reply live over SSE (`POST /api/v1/agent`) |
| Upload a receipt in chat | Uploads to Backblaze B2 and returns an editable extraction card |

---

## Production notes

- **Rebuilding after `API_PROXY_TARGET` or `PUBLIC_URL` changes:** `next.config.ts` compiles `afterFiles` rewrites,
  `robots.txt`, `sitemap.xml`, and HSTS headers at build time, so trigger a Vercel **Redeploy** whenever you change
  either variable.
- **Railway free-tier sleep:** On Railway's free plan, services sleep after ~5–10 minutes of inactivity and wake in
  ~1–2 seconds on the next request. `healthcheckTimeout = 60` in `railway.toml` covers cold boot + Alembic check.
- **Single-process rate limits:** Model/report/receipt/invite quotas (`D194`) are held in memory per backend process;
  keep Railway at 1 replica until a shared Redis store is added (Phase 37).
