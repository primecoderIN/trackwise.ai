# Configuration

Every setting trackwise.ai reads, where it comes from, and its default. Secrets never live in code: they go in `.env`
(git-ignored), and `.env.example` (committed) lists every name with no real values.

## How the backend reads settings

All backend settings are one Pydantic `Settings` class in `backend/app/infrastructure/config.py` (pydantic-settings):

- read from the **environment**, then from **`.env` in the project folder**; a real environment variable wins;
- names are case-insensitive (`GEMINI_MODEL` → `get_settings().gemini_model`);
- an empty value (`GEMINI_MODEL=`) counts as **not set**, so the default applies;
- unknown names in `.env` are ignored (it may hold settings for other tools);
- secrets are `SecretStr`, so printing the settings never shows the key;
- read **once**, by `get_settings()` on its first call (when the app is built, not when a file is imported), and
  kept for the process: after changing `.env`, restart the server.

## Backend settings (`.env`)

| Setting | Default | Used for |
|---|---|---|
| `GEMINI_API_KEY` | not set | The assistant (`/chat`, `/agent`) and `/parse`. Without it, those routes fail with a message saying the key is missing; everything else works. Get one at https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | not set | Primary Gemini model id (e.g. `gemini-3.5-flash-lite`), or a comma-separated ordered list. Changing it requires an app restart; free-tier quotas apply per Google AI Studio project |
| `GEMINI_FALLBACK_MODELS` | not set | Optional comma-separated ordered fallback Gemini model ids tried when `GEMINI_MODEL` fails (e.g. `503` high demand, `429` quota, 5xx, or a stream error before any text is sent). Deduplicated in order (up to 10 models total). `401` invalid-key errors fail immediately without failover, and mid-response errors after text has already streamed are not masked |
| `DATABASE_URL` | required | Neon PostgreSQL connection URL. The running app does not fall back to a local SQLite file |
| `MODEL_REQUESTS_PER_MINUTE`, `MODEL_REQUESTS_PER_DAY` | `10`, `300` | How many requests to the routes that call the model (`/agent`, `/chat`, `/parse`; a receipt is read through `/agent`) each person may make per minute and per day (UTC); one more is a 429 (D194). Counted in memory, per server process |
| `SKILLS_DIR` | `<project>/skills` | The Agent Skills folder (D208): one folder per skill with its `SKILL.md`, read once, at the first turn (restart to pick up an edited skill). A skill's `scripts/*.py` are run by the server with the backend's own Python (D209) |
| `STORAGE_PROVIDER` | `b2` | Which `FileStore` adapter `bootstrap.py` builds for uploaded receipts (currently `b2`, Backblaze B2; D221) |
| `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET_NAME` | not set | Backblaze B2 storage for uploaded receipts when `STORAGE_PROVIDER=b2` (required for receipt uploads and reads, D221). Until all three are set, receipt operations fail closed (no local fallback). Keep the bucket **private** and scope the application key to `readFiles`, `writeFiles`, `listFiles`, `deleteFiles` (and `listBuckets`, unless `B2_BUCKET_ID` is set or the key is restricted to that single bucket) |
| `B2_BUCKET_ID` | not set | Optional Backblaze B2 bucket id; avoids a `b2_list_buckets` lookup when using a multi-bucket key |
| `B2_PREFIX` | `receipts/` | Optional object-name prefix inside the Backblaze B2 bucket (normalized with trailing `/`, or empty for bucket root); stored `receipt_file.storage_key` values remain 32-hex UUIDs |
| `FX_PROVIDER` | `frankfurter` | Which `RateProvider` the currency agent builds (`frankfurter` for live historical rates via Frankfurter v2, or `mock` for offline dev/checks; D235) |
| `FX_API_BASE_URL` | `https://api.frankfurter.dev/v2` | Base URL for `FrankfurterRateProvider` (no API key needed; supports all 9 `SUPPORTED_CURRENCIES` including `AED`) |
| `FX_TIMEOUT_SECONDS` | `5.0` | HTTP timeout (1–30 s) for live exchange-rate lookups |

### Sign-in

Authentication is decoupled behind `AUTH_PROVIDER` (default `firebase`, **D229**). Until `FIREBASE_PROJECT_ID` is set,
**nobody can sign in and every API route answers 401** (fail closed). Step-by-step setup (enabling Email/Password and
Google sign-in in Firebase Console): [identity_provider.md](identity_provider.md).

| Setting | Default | Used for |
|---|---|---|
| `AUTH_PROVIDER` | `firebase` | Which `IdentityProvider` adapter `bootstrap.py` builds (`_IDENTITY_PROVIDERS`, currently `firebase`, D229) |
| `FIREBASE_PROJECT_ID` | not set | Firebase project ID; the backend verifies Firebase ID tokens (`aud`, `iss = https://securetoken.google.com/<project-id>`) locally against Google's Secure Token JWKS without requiring any backend secret key |
| `FIREBASE_ISSUER`, `FIREBASE_JWKS_URL` | derived | Optional explicit overrides for the Firebase JWT issuer and JWKS endpoint |
| `AUTH_ROLE_CLAIM`, `AUTH_REQUIRED_ROLE` | not set | Optional custom JWT claim name/dotted path and required role name to restrict access to a subset of users |
| `PUBLIC_URL` | `http://localhost:5173` | The origin people open the web app at (no path). Used for MCP Origin checks; when `https://`, backend responses also carry HSTS (D193) |

Example `.env`:

```ini
GEMINI_API_KEY=AIza...your key...
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODELS=gemini-3.1-flash-lite,gemini-3.6-flash,gemini-3.8-flash,gemini-4-hydrogen
DATABASE_URL=postgresql+psycopg://<user>:<password>@<host>/<database>?sslmode=require
AUTH_PROVIDER=firebase
FIREBASE_PROJECT_ID=your-firebase-project-id
PUBLIC_URL=http://localhost:5173
```

Get the connection string from the Neon Console. Change its scheme from `postgresql://` to
`postgresql+psycopg://` for the pinned Psycopg driver. The URL contains database credentials: keep it in `.env` or
the deployment's secret settings, never in source control. The app applies migrations to this database; a new Neon
database starts empty, so run `.\.venv\Scripts\python.exe backend\seed.py` once to add the default categories.

## Fixed in code (change the constant, not `.env`)

These are deliberate design values, each defined once, next to the code it governs.

| Value | Where | What it controls |
|---|---|---|
| `API_PREFIX = "/api/v1"`, `API_VERSION = "1.0.0"`, `MCP_PATH = "/mcp"` | `infrastructure/config.py` | URLs and the OpenAPI version |
| Gemini timeout 60 s, 2 attempts on 500/502/504, immediate multi-model failover (up to `MAX_MODELS = 10`) | `infrastructure/llm/gemini.py`, `gemini_models.py` | how long a model call may hang and how 503/429/pre-output errors fail over across configured models before raising `ExternalServiceError` |
| `MAX_STEPS = 5` | `assistant/agent/agent.py` | model round trips per message |
| `REASONING_EFFORT = low` | `assistant/agent/agent.py` | how hard the model thinks (deeper is slower) |
| `MAX_HISTORY_TURNS = 10` | `assistant/application/assistant.py` | earlier turns resent with each message (cost vs memory) |
| `TTL_MINUTES = 15`, `MAX_PENDING = 200` | `assistant/approvals/models.py` | how long a delete card works, and how many are kept |
| `TIMEOUT_SECONDS = 15` | `assistant/tools/mcp_adapter.py` | how long a tool call may take |
| `MAX_ROWS = 50`, `RECENT_ROWS = 20` | `mcp/tools/list_expenses.py`, `mcp/resources.py` | rows an MCP list returns (each costs tokens) |
| `DEFAULT_LIST_LIMIT = 100`, `MAX_LIST_LIMIT = 500` | `expenses/values.py` | `GET /expenses` page size |
| `DEFAULT_TREND_MONTHS = 6`, `MAX_TREND_MONTHS = 24` | `expenses/values.py` | the trend's length |
| `MAX_MESSAGE_LENGTH = 2000` | `assistant/api/schemas.py` | one chat message (also the web text box's limit) |
| `MAX_RECEIPT_MB = 5`, `ReceiptMediaType` (JPEG, PNG, WEBP, PDF), `MAX_LINE_ITEMS = 50` | `receipts/values.py` | what may be uploaded as a receipt, and how many lines the model may list |
| `DEFAULT_CURRENCY = "USD"`, `BASE_CURRENCY`, `DEFAULT_USER_CURRENCY`, `SUPPORTED_CURRENCIES`, `CURRENCY_SYMBOLS` (a chart's unit) | `core/money.py` | the default/base currency (`USD`) and supported 2-decimal currencies; amounts are written in their currency's CLDR format (Babel) |
| the server's languages (English, Hindi), each one's CLDR locale and English name (for the model) | `core/i18n/languages.py` | which `Accept-Language` the server answers in; the web app's table is typed against them |
| Log level `INFO` for `app.*` | `infrastructure/logging.py` | message text and tool arguments appear only at `DEBUG` |
| `PROFILE_REFRESH_AFTER = 5 min` | `accounts/values.py` | how often `GET /api/v1/auth/user` syncs profile changes from the identity provider |
| `SIGN_IN_PAGE = "/sign-in"`, `SIGN_UP_PAGE = "/sign-up"`, `DASHBOARD_PAGE = "/dashboard"` | `accounts/values.py` | shared web auth & landing paths (exported to `contracts.gen.ts`) |
| `CSRF_HEADER = "X-CSRF"`, `CSRF_VALUE = "1"` | `web/auth.py` | the header every API call carries alongside the session JWT |
| `CLOCK_SKEW = 60 s`, `ALLOWED_ALGORITHMS` (`RS256`) | `infrastructure/identity/firebase.py` | clock tolerance and allowed asymmetric JWT signature algorithm |
| `KEYS_TTL = 1 h`, `KEYS_REFETCH_INTERVAL = 1 min`, `HTTP_TIMEOUT_SECONDS = 10` | `infrastructure/identity/` | JWKS cache lifetime, key-rotation refetch interval, and provider HTTP timeout |

## Web settings (`web/.env`)

Next.js reads `web/.env` (a real environment variable wins). Never put a secret in a `NEXT_PUBLIC_` variable (only
non-secret publishable identifiers may be prefixed with `NEXT_PUBLIC_`).

| Setting | Default | Used for |
|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | not set | Public Firebase Web App config read by `features/auth/providers/firebase/` and `security-headers.ts` (CSP auth-domain origin). Leave unset in CI builds; sign-in fails closed until all three are set |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | not set | Optional Firebase Web App ID passed to `initializeApp()` when set |
| `API_PROXY_TARGET` | `http://127.0.0.1:8000` | Where Next.js forwards `/api/v1/...`: the backend (e.g. your Railway URL on Vercel). Read by `next.config.ts` (`afterFiles` rewrites, compiled at build time) and at runtime by `src/app/api/v1/agent/route.ts` (SSE streaming proxy, D231). For production, set it before building |
| `PUBLIC_URL` | `http://localhost:5173` (or Vercel URL) | The address people open the app at: link previews, the sitemap and robots.txt are built on it (`app/_seo/seo.ts`). On Vercel, falls back automatically to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` when omitted (`shared/config/site.ts`). Keep the backend's `PUBLIC_URL` equal to it; when `https://`, pages get HSTS and `upgrade-insecure-requests` (D193) |

Restart `npm run dev` after changing `web/.env`, and rebuild for production.

App-wide constants, each defined once:

| Value | Where |
|---|---|
| the app's name and one-line description | `src/shared/config/app.ts` (also the pages' metadata, `app/_seo/seo.ts`) |
| page addresses | `src/shared/config/routes.ts` |
| the languages (English, Hindi), each one's locale for numbers and dates, writing direction and date picker locale, the default (and fallback) language, where the choice is saved (`spendwise-language`) | `src/shared/i18n/languages.ts` |
| theme & accent storage keys (`spendwise-theme`, `spendwise-accent`), the 6 `createTheme` palettes, `data-theme` / `<style id="fast-theme">`, the boot script | `src/shared/theme/theme-constants.ts` (the root layouts put `THEME_BOOT_SCRIPT` into `<head>`) |
| the proxy's timeout (`PROXY_TIMEOUT_MS = 180 s`), no compression | `next.config.ts` (D188) |
| what kinds of data a change touches | `src/shared/config/data-scopes.ts` |

## The generated contract

Values the backend and the web app must agree on are **generated from the backend**, never typed twice:

| File | Holds | Regenerate with |
|---|---|---|
| `web/openapi.json` | the REST API's OpenAPI document | `.\.venv\Scripts\python.exe backend\scripts\export_contracts.py` |
| `web/src/shared/api/contracts.gen.ts` | API prefix, problem media type, currencies (`DEFAULT_CURRENCY`, `BASE_CURRENCY`, `DEFAULT_USER_CURRENCY`, `SUPPORTED_CURRENCIES`), `DEFAULT_TIMEZONE`, languages, payment-method labels, limits, budget states, A2UI catalogs / components / chart types / actions / client functions, AG-UI event names and keys, sign-in's header, page, query parameters and failure codes (`AUTH`), access token limits (`ACCOUNT`) | the same script |
| `web/src/shared/api/schema.gen.ts` | TypeScript types for every route, plus enum value lists | `npm run gen:api` in `web/` (openapi-typescript 7.13, run through `npx`) |

Run both after changing an API, a label or a limit, and commit the results with the change. A forgotten
regeneration shows up as a TypeScript error, or a value that doesn't match.

## The agents' settings (`.env`)

**On `main`, nothing:** the backend hosts the three A2A agents in its own process (D207), with its own model and
clock, and gives each a random key at startup. The settings below matter only to run an agent **on its own**
(`run-agent.ps1`), each with its own `AgentSettings` built on the agent kit's configuration
(`agents/agent_kit/settings.py`), read from the same `.env`. (On the `multi-server` branch the backend reaches the
agents as services, and also reads `RECEIPT_AGENT_URL`/`KEY`, `INSIGHTS_AGENT_URL`/`KEY` and `CURRENCY_AGENT_URL`/
`KEY`.)

| Setting | Default | Used for |
|---|---|---|
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS` | not set | The same as the backend's: the receipt and insights agents use the configured model chain with automatic failover |
| `RECEIPT_AGENT_KEY` | **required** | The key a client must send as `Authorization: Bearer <key>` (D197). At least 32 characters; the agent won't start without it, so it never runs open. It's yours to make: `python -c "import secrets; print(secrets.token_urlsafe(32))"` |
| `RECEIPT_AGENT_PORT` | `9001` | The port it listens on. The host is fixed: `127.0.0.1` only, so nothing outside this machine can reach it |
| `INSIGHTS_AGENT_KEY` | **required** (insights agent) | As above, for the insights agent (Phase 25), which uses the Gemini settings too |
| `INSIGHTS_AGENT_PORT` | `9002` | The insights agent's port |
| `CURRENCY_AGENT_KEY` | **required** (currency agent) | As above, for the currency agent; at least 32 characters |
| `CURRENCY_AGENT_PORT` | `9003` | The currency agent's port (keep `CURRENCY_AGENT_URL` in step). It needs no Gemini settings |

Fixed in code: the host (`agent_kit/settings.HOST`), the receipt agent's largest file (5 MB,
`contract.MAX_RECEIPT_BYTES`) and request (`agent_kit/http.request_limit`), how many tasks an agent remembers
(`agent_kit/task_store.MAX_KEPT_TASKS`, 20), and the currency agent's mock rates (`currency/rates.MOCK_BASE_RATES`:
made-up values, D203/D223).

## Run-time options

| | |
|---|---|
| `.\run-agent.ps1 receipt`, `insights`, `currency` | optional: runs one agent on its own, on `:9001`, `:9002` or `:9003` (the backend doesn't use it: it hosts its own); it needs its key |
| `.\run.ps1 --port 8001` | extra arguments go to uvicorn (then set `API_PROXY_TARGET=http://127.0.0.1:8001` in `web/.env`) |
| `npx next dev --port 5175` | the web dev server on another port (then set `PUBLIC_URL` on both sides, since sign-in sends people back to it) |
| `npm run build`, then `npm run start` | the production build, served on :5173 (`API_PROXY_TARGET` and `PUBLIC_URL` are taken when building) |

## MCP clients

MCP over HTTP (`/mcp/`) needs no setting: every request carries a **personal access token**, made on the Settings
page, and acts for its owner (D191). The stdio server (`backend\mcp_stdio.py`) reads its token from the environment
the MCP client starts it with, not from `.env`:

| Variable | Where | Used for |
|---|---|---|
| `SPENDWISE_TOKEN` | the MCP client's config for the stdio server (e.g. Claude Desktop's `env`) | the person the stdio server acts for; checked on every tool call, so a revoked or expired token stops it at once |

`MCP_TOKEN` and `MCP_URL` are gone (Phase 23): a line left in `.env` is ignored.
