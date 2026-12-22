# Getting Started

From an empty machine to the app running with default categories. Commands are for Windows PowerShell; macOS/Linux
equivalents are noted where they differ.

## 1. Prerequisites

| Tool | Version | Check | Get it |
|---|---|---|---|
| Python | 3.11+ (Python CI: 3.14, 3.15; developed on 3.14) | `py -3 --version` | https://www.python.org/downloads/ |
| Node.js | 20 or newer (developed on 24) | `node --version` | https://nodejs.org/ |
| Git | any recent | `git --version` | https://git-scm.com/ |
| Neon PostgreSQL | a Neon project and database | | https://neon.tech/ |
| A Gemini API key | free tier is enough | | https://aistudio.google.com/apikey (only for the assistant) |

Optional: **uv** (for `mcp dev`, the MCP Inspector launcher).

## 2. Get the code and your settings

```powershell
git clone https://github.com/primecoderIN/trackwise.ai.git
cd trackwise.ai
Copy-Item .env.example .env       # macOS/Linux: cp .env.example .env
Copy-Item web\.env.example web\.env
```

Open `.env` and set at least:

```ini
GEMINI_API_KEY=<your key>
GEMINI_MODEL=gemini-3.5-flash-lite
DATABASE_URL=postgresql+psycopg://<user>:<password>@<host>/<database>?sslmode=require
AUTH_PROVIDER=firebase
FIREBASE_PROJECT_ID=<your-firebase-project-id>
PUBLIC_URL=http://localhost:5173
```

And in `web/.env`, set your Firebase Web App config (`NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`,
and `NEXT_PUBLIC_FIREBASE_PROJECT_ID`).

Set `DATABASE_URL` to the connection string from your Neon Console, using the `postgresql+psycopg://` scheme.
The app applies migrations to that database and does not create or use a local SQLite database. Keep the URL private.

The `FIREBASE_*` settings are for signing in: set up Email/Password and Google sign-in in Firebase Console first with
[identity_provider.md](identity_provider.md). Without them the app starts, but nobody can sign in and every API
route answers 401. For receipt uploads, also set `B2_KEY_ID`, `B2_APPLICATION_KEY`, and `B2_BUCKET_NAME` for a private
Backblaze B2 bucket ([configuration.md](configuration.md)); without them, receipt uploads and reads refuse fail-closed.

`.env` is git-ignored: your secrets never get committed. Most other settings have a working default; see
[configuration.md](configuration.md).

## 3. Start the backend

```powershell
.\run.ps1
```

What it does, in order:

1. **Creates `.venv`** the first time (`py -3 -m venv .venv`).
2. **Installs `requirements.txt`** whenever that file changed since the last install.
3. **Runs the database migrations** (`alembic upgrade head`) against the required Neon database.
4. **Starts the server** with auto-reload on http://127.0.0.1:8000.

Extra arguments go to uvicorn, e.g. `.\run.ps1 --port 8001`. If PowerShell refuses to run the script, allow local
scripts once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

**The A2A agents** (receipt, insights, currency) run inside the backend (D207): `.\run.ps1` starts them too, with no
extra terminals, ports or keys. (`.\run-agent.ps1 <name>` can still run one on its own, to try it with another A2A
client; the `multi-server` branch runs each as its own service.)

### The same, by hand (any OS)

```powershell
py -3 -m venv .venv                                   # macOS/Linux: python3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m alembic -c backend\alembic.ini upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:create_app --factory --app-dir backend --reload --reload-dir backend --reload-dir agents --reload-dir skills
```

(On macOS/Linux the venv's Python is `.venv/bin/python`.) `--app-dir backend` is needed because the code imports
itself as `app.…`, and the `app` package lives inside `backend/`.

**To change the code**, install the development tools too, then run every check with one command (what CI runs):

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt   # Ruff and Pyright, pinned
cd web; npm ci; cd ..
.\.venv\Scripts\python.exe backend\scripts\check.py                 # --python or --web for one half only
```

## 4. Add sample data (optional)

In a second terminal, after the migrations complete:

```powershell
.\.venv\Scripts\python.exe backend\seed.py
```

It creates the 8 default categories (Food, Transport, Shopping, Bills, Entertainment, Health, Travel, Other). To add
sample expenses, first sign in and run `.\.venv\Scripts\python.exe backend\seed.py --sample-for <your-email>`.

## 5. Start the web app

```powershell
cd web
npm install        # first time, and after package.json changes
npm run dev        # http://localhost:5173
```

The web app calls the API on its own address, and the dev server forwards those calls to the backend on
http://127.0.0.1:8000 (one origin, D184). If the backend runs elsewhere, create `web\.env` with
`API_PROXY_TARGET=http://127.0.0.1:8001`. The web app itself can run on any port.

## 6. Check it works

| Try | Expect |
|---|---|
| http://127.0.0.1:8000/health | `{"status":"ok"}` (needs no sign-in) |
| http://127.0.0.1:8000/docs | Swagger UI with every route under `/api/v1` |
| http://localhost:5173 | the sign-in page; after signing in at the provider, the Dashboard with numbers and charts |
| Assistant panel: *"Where did my money go this month?"* | a short reply and an insight card |

Opening an API route such as `/api/v1/categories` in the browser's address bar now answers 403: a page's own calls
carry the `X-CSRF` header, an address typed by hand doesn't (D186). To call the API from a script, see
[api_endpoints.md](api_endpoints.md#calling-the-api-from-a-script).

## 7. Connect an MCP client (optional)

**Over stdio** (the client starts the server itself; no web server needed):

```powershell
npx @modelcontextprotocol/inspector .\.venv\Scripts\python.exe backend\mcp_stdio.py
# or, with uv installed:
.\.venv\Scripts\mcp.exe dev backend\mcp_stdio.py
```

For local stdio MCP clients (such as Claude Desktop), register `.venv/Scripts/python.exe -m app.mcp_stdio` with `SPENDWISE_TOKEN` set in `env`.

Every MCP connection acts for one person, with a **personal access token** made on the Settings page (D191). For
stdio, give it to the server in the environment: `$env:SPENDWISE_TOKEN = "spw_..."` before the commands above, or
`"env": {"SPENDWISE_TOKEN": "spw_..."}` in Claude Desktop's config.

**Over HTTP**, connect to `http://127.0.0.1:8000/mcp/` with the header `Authorization: Bearer <token>`. The assistant
needs neither: it calls the MCP server in-process, for whoever is signed in.

## Everyday tasks

| Task | How |
|---|---|
| Stop the server | `Ctrl+C` in its terminal |
| Initialize a fresh database | Create a new Neon database, set its URL in `DATABASE_URL`, run `.\run.ps1`, then run `seed.py` for categories |
| After pulling new code | `.\run.ps1` (installs changed requirements, runs new migrations); `npm install` in `web/` |
| After changing a backend API | `.\.venv\Scripts\python.exe backend\scripts\export_contracts.py`, then `npm run gen:api` in `web/` |
| Change a table | edit its `persistence/tables.py`, then generate and run a migration ([backend_onboarding.md](backend_onboarding.md#recipe-add-or-change-a-table)) |
| Type-check, lint and build the web app | `npm run build` and `npx oxlint` in `web/` |
| Verify setup & checks | Hit `GET /health` and run `.venv/Scripts/python.exe backend/scripts/check.py` |
