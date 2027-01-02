# trackwise.ai Product Overview

**trackwise.ai** is a personal finance and expense intelligence web application built around a fast, privacy-conscious workspace and an embedded AI assistant. It gives people full manual control over expenses, categories, budgets, and reports—while allowing natural language, receipt uploads, and external AI clients to work across the exact same data safely.

---

## 1. Public Website & Onboarding (English & Hindi)

Unauthenticated visitors land on a server-rendered, SEO-optimized public website at `/` (English) and `/hi` (Hindi):

- **Marketing Routes:** `/` (Home + Interactive Walkthrough Player), `/how-it-works`, `/features`, `/faq`, `/contact`, and their Hindi counterparts under `/hi/...`. `/privacy-policy` and `/terms-of-service` remain accessible from onboarding consent and sign-in; `/security` permanently redirects to `/faq`.
- **Interactive Product Walkthrough:** Embedded animated preview demonstrating chat expense logging, receipt scan confirmation, delete safety prompts, and monthly budget/report exports.
- **First-Run Workspace Welcome:** After signing in via Firebase Auth (Email + Password or Google), new users complete a one-time onboarding dialog stored on the server (`CompleteWelcome`): selecting preferred language (`en` pre-selected / `hi`), default currency (`SUPPORTED_CURRENCIES`), searchable IANA timezone (auto-detected from the browser, falling back to `UTC`), optionally setting an initial monthly overall budget, accepting the current terms version, and optionally trying a starter assistant prompt. Signed-in visitors returning to `/` see an **Open Dashboard** button right in the header/hero.

---

## 2. Signed-In Workspace (`/dashboard`, `/expenses`, `/splits`, `/budgets`, `/categories`, `/reports`, `/settings`)

All signed-in routes sit inside a unified frame with light/dark theme switching, live English/Hindi UI switching, a zero-dependency **Command Palette (`Ctrl/⌘ + K`)** on desktop, and a native-style **Mobile App Shell (`< 768px`, D232/D234)** featuring a pinned bottom tab bar (**Home**, **Expenses**, center **+** Quick-Add sheet covering expenses, AI receipt scan, budgets, splits, settlements & groups, **Splits**, and **More** with a Home Screen PWA install banner) and safe-area/keyboard-aware `100dvh` sheets:

- **Dashboard (`/dashboard`):** Monthly total spend in normalized base currency (`USD`, D223), percentage comparison against the previous month, transaction counts, category breakdown bar/list, payment-method distribution, and daily spending charts. Month switching lets users review historical periods seamlessly.
- **Expenses Ledger (`/expenses`):** Server-paginated, filterable table on desktop and tap-to-edit cards with a compact search + slide-over filter drawer on mobile (filtering by month, category, merchant search, and date range), supporting multi-currency entry, optimistic concurrency checks on edits/deletes, and instant budget threshold toast notices on save.
- **Splits (`/splits`, `/splits/join/[token]`):** Unified bill-splitting ledger supporting both **Personal** (single-owner) and **Shared** (multi-owner) groups alongside direct 1-on-1 contacts (`D226`). Supports equal and exact custom splits across per-currency ledgers (never netting balances across unrelated groups), zero-email shareable invite links with atomic guest-seat claiming and rejoin restoration, soft-voidable settlements with historical split lock protection, opt-in INR UPI QR payment links (`uqr`), and private per-user logging of your own share into `/expenses` with live budget alerts.
- **Monthly Budgets (`/budgets`):** Set an overall monthly budget and/or per-category monthly caps. Progress bars highlight approaching (`>= 80%`) and exceeded (`> 100%`) limits, and saving/editing an expense from **any** surface (UI, Assistant, or MCP) triggers localized budget alerts when thresholds cross.
- **Categories (`/categories`):** View all 8 curated categories (`Food`, `Transport`, `Shopping`, `Bills`, `Entertainment`, `Health`, `Travel`, `Other`) with monthly spending summaries and icons.
- **Reports (`/reports`):** Structured monthly summary featuring total spend, month-over-month delta, daily average, category and payment breakdowns, largest expenses, and one-click **CSV** (formula-injection sanitized) or **Markdown** downloads.
- **Settings (`/settings`):** Organized into four tabs:
  - **Profile:** Connected identity details (name, email, and avatar synced from Firebase Auth).
  - **Preferences:** Account-persisted language (`English` / `हिन्दी`), default currency, and searchable IANA timezone (`PATCH /api/v1/account/preferences`), plus browser-local theme selection.
  - **Security:** Manage sign-in methods (Email + Password & Google account linking), email verification, and password updates.
  - **Developer:** Manage scoped **Personal Access Tokens (`spw_...`)** with selectable expiration (`30`, `90`, `365` days) and instant revocation for MCP clients.

---

## 3. Streaming AI Assistant & Specialised Agents

Docked beside every workspace view (`AssistantProvider` over **AG-UI** Server-Sent Events), the assistant collaborates across user finances without hiding edits:

- **Conversational Logging, Full Splits CRUD & Workspace Control (`D233`):** Understands natural-language prompts across personal expenses, multi-month spending trends, category summaries, budget setting/removal, Personal & Shared bill splits (contacts, groups, equal/exact splits, private *"Record my share"* links, settlements, and secret-safe invite links), account preferences (`language`, `default_currency`, `timezone`), Personal Access Tokens, stored chat history, and browser UI settings (light/dark/system theme, 6 accent colors, privacy balance masking, page/tab navigation, and security/sign-out modals). Renders live localized progress chips and syncs exact frontend TanStack Query scopes (`changedScopes`) immediately on completion.
- **Rich Interactive Cards & Generalized Approvals (A2UI):** Renders validated spending breakdown charts, multi-month trend bar charts, KPI stat strips, budget progress meters, Splits overview/group/expense/settlement cards, Account/Token cards, editable confirmation forms (`show_expense_form`, `show_split_form`, and scanned receipts), and two-step **generalized database-backed approvals** (`pending_approval`: destructive and shared-ledger mutations always require explicit human approval).
- **Multi-Modal Receipt Extraction:** Uploading an image/PDF in chat (including one-tap rear-camera capture on mobile phones) or via upload routes stores bytes separately from SQL and routes them to the isolated `receipt` A2A specialist agent (`extract_receipt`). Extracted merchant, amount, currency, date, category, and payment method appear inside an editable form—nothing is saved until confirmed.
- **Multi-Currency Conversion (`currency` agent):** Expenses in another currency query exchange rates (`convert_currency`) on save so original currency is preserved alongside normalized `BigInteger` base-currency totals (`base_amount_minor`).
- **Spending Insights (`insights` agent) & Agent Skills:** Combines deterministic server-computed aggregates with contextual AI recommendations (`analyze_spending`) and curated Agent Skills (`categorization` guidelines and `monthly-report` isolated `python -I` calculations).

---

## 4. External MCP Access (`/mcp/`)

Any standard **Model Context Protocol** client (Claude Desktop, Cursor, or custom CLI agents) can connect via:
- **Stdio (`backend/mcp_stdio.py`)** for local workstation sessions, or
- **Streamable HTTP (`POST /mcp/`)** guarded by `Origin` checks, rate limits, and Personal Access Tokens.

All MCP tools (personal expenses, monthly summaries & multi-month trends, categories, budgets incl. `remove_budget`, monthly reports, full Personal & Shared Splits CRUD, settlements, account profile & preferences, access token listing/revocation, and stored conversation threads) enforce the exact same CQRS rules, per-owner `owner_id` / membership filtering, and budget alert checks as the web app.

---

## Deliberate Scope Boundaries

- **Private personal finance, opt-in shared splits:** Personal expenses, budgets, conversations, receipts, and PATs belong strictly to one authenticated `UserId`. Collaborative bill splitting lives in the `splits` module (`D226`), where Shared groups use membership-scoped access while every member's linked personal expenses remain strictly private.
- **Curated global categories:** Categories are seeded across the workspace (`seed.py`) to keep cross-currency reporting, Agent Skills, and charts consistent.
- **Safe client-side state:** Zero financial records or tokens live in `localStorage` or `sessionStorage`; switching accounts or signing out cleanly resets all active client memory and SSE streams.
