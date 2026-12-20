# Identity provider

How trackwise.ai signs people in, how to configure today's provider (**Clerk**, supporting **Email + Password** and
**Google** sign-in only), and how to switch providers without touching domain modules or UI features. See **D187** and
**D228** in [decisions.md](decisions.md), and [security.md](security.md).

## Architecture: zero tight coupling

Both halves isolate the identity vendor behind narrow adapters enforced by `backend/scripts/check_rules.py` (rule 8):

| Responsibility | Managed provider (Clerk today) | trackwise.ai |
|---|---|---|
| Sign-in, sign-up, passwords, email verification, password reset, Google OAuth, device sessions | Handled end-to-end by Clerk (`<SignIn />`, `<SignUp />`, `<UserProfile />`) inside `web/src/features/auth/providers/clerk/` | Provider-agnostic `AuthRuntime` contract (`provider-contract.ts`) consumed by `AuthGate`, `UserMenu`, `SignInPage`, `SignUpPage`, and `SecurityCard` |
| Session verification on every API call | Issues signed RS256 session JWTs verified locally against cached JWKS | `core/identity.IdentityProvider` port, selected via `AUTH_PROVIDER` in `bootstrap.py` (`infrastructure/identity/clerk.py`) |
| Local account, preferences, onboarding, MCP tokens, and data isolation | Never touches app tables | Maps `(issuer, subject)` → `app_user.id` (`D187`), scopes every domain query by `owner_id` (`D190`), and manages `spw_` MCP Personal Access Tokens (`D191`) |

## Quick setup with Clerk (Email + Password & Google only)

1. **Create a Clerk application** at [clerk.com](https://clerk.com).
2. **Enable Email + Password and Google sign-in only** in the Clerk Dashboard:
   - Go to **Configure → User & authentication → Email, phone, username** (or **Sign-up & sign-in**):
     - Turn **Email address** **ON** (require email verification as preferred).
     - Turn **Password** **ON**.
     - Turn **Username**, **Phone number**, **Email verification code / magic link**, and **Passkeys** **OFF** if you want strictly Email + Password and Google.
   - Go to **Configure → SSO connections** (Social connections):
     - Turn **Google** **ON** (Clerk's shared dev credentials work immediately in development; configure your own Google OAuth Client ID/Secret before production).
     - Leave all other social providers **OFF**.
3. **Copy your API keys** from **Configure → API keys** (`pk_test_...` / `sk_test_...` for development; `pk_live_...` / `sk_live_...` for production):
   - In root `.env` (backend):
     ```ini
     AUTH_PROVIDER=clerk
     CLERK_PUBLISHABLE_KEY=pk_test_...
     CLERK_SECRET_KEY=sk_test_...
     PUBLIC_URL=http://localhost:5173
     ```
   - In `web/.env` (frontend):
     ```ini
     NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
     CLERK_SECRET_KEY=sk_test_...
     ```
4. **Restart both servers** (`.\run.ps1` and `npm --prefix web run dev`) and open `http://localhost:5173/sign-in` (or `/sign-up`).

The backend derives Clerk's JWT issuer (`https://<frontend-api>`) and JWKS endpoint (`/.well-known/jwks.json`)
automatically from `CLERK_PUBLISHABLE_KEY`. Until both keys are set, sign-in fails closed: every protected API route
returns `401` and `/sign-in` displays an honest configuration notice.

## Optional settings

Full table in [configuration.md](configuration.md#sign-in):

- `CLERK_ISSUER`, `CLERK_JWKS_URL`: override the issuer or JWKS URL if you use a custom Clerk domain or proxy.
- `AUTH_AUTHORIZED_PARTIES`: JSON list of extra allowed origins for the session JWT `azp` claim alongside `PUBLIC_URL`.
- `AUTH_ROLE_CLAIM`, `AUTH_REQUIRED_ROLE`: restrict workspace access to users whose session JWT contains a required role (for example, via a Clerk custom session token claim).

## Switching to another identity provider

Because no domain module or UI feature imports Clerk directly:

1. **Backend:** Implement `core/identity.IdentityProvider` (`issuer`, `session_cookie_name`, `verify_session_token`,
   `fetch_user_profile`) in `backend/app/infrastructure/identity/<vendor>.py`, register it in
   `bootstrap._IDENTITY_PROVIDERS` and `config.AUTH_PROVIDERS`, and update `check_rules.py` allowed adapter files.
2. **Frontend:** Implement `AuthProvider`, `SignInWidget`, and `SignUpWidget` against `AuthRuntime` in
   `web/src/features/auth/providers/<vendor>/`, switch the re-exports in `features/auth/providers/index.ts`, and update
   `web/src/auth-proxy.ts` and `web/security-headers.ts`.
3. **Existing accounts:** Users are matched strictly by `(issuer, subject)` (`D187`). Switching to a new issuer starts
   with clean identities unless you explicitly link old `app_user.id` rows to the new `(issuer, subject)` pairs in
   `user_identity`.
