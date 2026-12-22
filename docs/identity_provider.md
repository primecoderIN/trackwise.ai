# Identity provider

How trackwise.ai signs people in, how to configure today's provider (**Firebase Auth**, supporting **Email + Password**
and **Google** sign-in), and how to switch providers without touching domain modules or UI features. See **D187** and
**D229** in [decisions.md](decisions.md), and [security.md](security.md).

## Architecture: zero tight coupling

Both halves isolate the identity vendor behind narrow adapters enforced by `backend/scripts/check_rules.py` (rule 8):

| Responsibility | Managed provider (Firebase Auth today) | trackwise.ai |
|---|---|---|
| Sign-in, sign-up, passwords, email verification, password reset, Google OAuth | Firebase Auth SDK inside `web/src/features/auth/providers/firebase/` (localized Email + Password, password reset, Google popup sign-in, and Account Security modal) | Provider-agnostic `AuthRuntime` contract (`provider-contract.ts`) consumed by `AuthGate`, `UserMenu`, `SignInPage`, `SignUpPage`, and `SecurityCard` |
| Session verification on every API call | Issues signed RS256 ID tokens verified locally against Google's cached Secure Token JWKS | `core/identity.IdentityProvider` port, selected via `AUTH_PROVIDER` in `bootstrap.py` (`infrastructure/identity/firebase.py`) |
| Local account, preferences, onboarding, MCP tokens, and data isolation | Never touches app tables | Maps `(issuer, subject)` → `app_user.id` (`D187`), scopes every domain query by `owner_id` (`D190`), and manages `spw_` MCP Personal Access Tokens (`D191`) |

## Quick setup with Firebase Auth (Email + Password & Google)

1. **Create a Firebase project** at [console.firebase.google.com](https://console.firebase.google.com).
2. **Enable Email/Password and Google sign-in** in the Firebase Console:
   - Go to **Build → Authentication → Get started** (if not enabled yet).
   - Under the **Sign-in method** tab:
     - Enable **Email/Password** (leave Email link / passwordless OFF if you want strictly Email + Password and Google).
     - Enable **Google**, choose a support email, and click **Save**.
   - Under **Settings → Authorized domains**, confirm `localhost` is listed (it is included by default for local dev; add your production domain before deploying).
3. **Register a Web app** to get your public Firebase config:
   - Go to **Project settings → General → Your apps → Add app (`</>`)**.
   - Copy `apiKey`, `authDomain`, and `projectId` from the SDK snippet.
4. **Set environment variables** (no backend secret key or service account JSON is required):
   - In root `.env` (backend):
     ```ini
     AUTH_PROVIDER=firebase
     FIREBASE_PROJECT_ID=your-project-id
     PUBLIC_URL=http://localhost:5173
     ```
   - In `web/.env` (frontend):
     ```ini
     NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
     NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
     NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
     ```
5. **Restart both servers** (`.\run.ps1` and `npm --prefix web run dev`) and open `http://localhost:5173/sign-in` (or `/sign-up`).

The backend derives Firebase's JWT issuer (`https://securetoken.google.com/<project-id>`) and uses Google's Secure
Token JWKS (`https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com`)
automatically from `FIREBASE_PROJECT_ID`. Until configured, sign-in fails closed: every protected API route returns
`401` and `/sign-in` displays an honest configuration notice.

## Optional settings

Full table in [configuration.md](configuration.md#sign-in):

- `NEXT_PUBLIC_FIREBASE_APP_ID`: optional Firebase Web App ID in `web/.env`.
- `FIREBASE_ISSUER`, `FIREBASE_JWKS_URL`: override the JWT issuer or JWKS URL in `.env` (for example, custom proxies or emulators).
- `AUTH_ROLE_CLAIM`, `AUTH_REQUIRED_ROLE`: restrict workspace access to users whose Firebase ID token contains a required custom claim role.

## Switching to another identity provider

Because no domain module or UI feature imports Firebase directly:

1. **Backend:** Implement `core/identity.IdentityProvider` (`issuer`, `session_cookie_name`, `verify_session_token`,
   `fetch_user_profile`) in `backend/app/infrastructure/identity/<vendor>.py`, register it in
   `bootstrap._IDENTITY_PROVIDERS` and `config.AUTH_PROVIDERS`, and update `check_rules.py` allowed adapter files.
2. **Frontend:** Implement `AuthProvider`, `SignInWidget`, and `SignUpWidget` against `AuthRuntime` in
   `web/src/features/auth/providers/<vendor>/`, switch the re-exports in `features/auth/providers/index.ts`, and update
   `web/src/auth-proxy.ts` and `web/security-headers.ts`.
3. **Existing accounts:** Users are matched strictly by `(issuer, subject)` (`D187`). Switching to a new issuer starts
   with clean identities unless you explicitly link old `app_user.id` rows to the new `(issuer, subject)` pairs in
   `user_identity`.
