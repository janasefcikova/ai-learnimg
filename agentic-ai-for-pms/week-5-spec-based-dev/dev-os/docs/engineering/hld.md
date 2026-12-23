# ContractIQ — High-Level Design (HLD)

**Source:** `docs/ContractIQ_PRD.md` v1.0 · **Stack authority:** `CLAUDE.md` · **Design system:** `docs/design.md`
**Status:** Generated (Stage 1). Authoritative input for `docs/specs/*`.

---

## 1. Executive Summary

| Item | Detail |
|---|---|
| Project | ContractIQ |
| Business goal | Cut NDA/MSA review time from ~90 minutes to ≤ 15 minutes for small businesses without in-house legal counsel |
| Problem | Founders, ops leads and freelancers sign NDAs/MSAs without understanding key terms; lawyer review costs $250–$500/hr; generic AI tools give unstructured summaries with no page reference, no confidence score, and may answer from general knowledge |
| Target users | Primary: time-pressed founder / ops lead (5–250 employees). Secondary: freelancer / consultant |
| Solution | Upload a text-layer PDF → server extracts text once → GPT-4o extracts 10–12 standard terms (+ up to 5 custom) with value, page, confidence and source sentence → user reviews, edits, and chats with the contract (answers grounded in the document, page-cited) |

**Success criteria**

| Metric | Target |
|---|---|
| Upload-to-reviewed time (north star) | ≤ 15 min |
| Extraction F1 | ≥ 88% NDA, ≥ 85% MSA |
| Page attribution accuracy | ≥ 92% |
| Time to first key term | ≤ 30 s P95 (≤ 20 pages) |
| Chat latency | ≤ 15 s P95 |
| Cost per analysis | ≤ $0.25 |
| Term correction rate | ≤ 12% |
| Hallucinated chat answers | ≤ 5% |

---

## 2. Product Scope

**In scope (MVP, PRD v0.1–v1.0):** email/password auth; PDF upload (≤ 10 MB, ≤ 20 pages, ≤ 15,000 tokens) with NDA/MSA type selector; one-time server-side text extraction with `[PAGE N]` markers; pre-processing preview of standard terms; up to 5 custom terms; GPT-4o extraction with confidence/page/source sentence; key-terms panel; low-confidence warning (< 50%); inline PDF viewer with paginated text fallback; inline term editing; contract chat with persistent history; dashboard with history; feedback; rate limiting; RLS; "not legal advice" disclaimer.

**Out of scope:** scanned/OCR PDFs, non-English or non-US/UK contracts, contract types other than NDA/MSA, fine-tuning, payments/billing/plans, batch upload, contract comparison, team workspaces, email notifications, mobile native apps.

**Future enhancements:** CSV/PDF export (P2, listed in Phase 2 below), batch upload, dashboard analytics (v1.1); OCR, comparison view, notifications, team plans (v1.2); chunked RAG for longer contracts; Azure AI Foundry agent (optional Stage 7).

---

## 3. System Architecture

### 3.1 Architecture diagram

```mermaid
flowchart LR
  subgraph Client["Browser (Next.js client components)"]
    UI["React UI + Tailwind tokens"]
    PDFJS["PDF.js viewer / text viewer fallback"]
  end

  subgraph Netlify["Netlify (Next.js 14 App Router)"]
    MW["middleware.ts<br/>session refresh + route protection"]
    RSC["Server Components<br/>(dashboard, results)"]
    API["API Route Handlers<br/>/api/*  (Zod, rate limit)"]
    LIB["lib/ (supabase, ai, pdf, security)"]
  end

  subgraph Supabase["Supabase project"]
    AUTH["Auth (email + password)"]
    DB[("Postgres + RLS")]
    STORE[("Storage bucket: contracts")]
  end

  OAI["OpenAI GPT-4o API"]

  UI -->|HTTPS| MW --> RSC
  UI -->|fetch JSON / multipart| API
  PDFJS -->|1h signed URL| STORE
  RSC --> LIB
  API --> LIB
  LIB -->|"@supabase/ssr (user JWT)"| AUTH
  LIB -->|"RLS-scoped queries"| DB
  LIB -->|"upload (non-blocking)"| STORE
  LIB -->|"admin client (service role, server only)"| DB
  LIB -->|"openai SDK, server only"| OAI
```

### 3.2 Component responsibilities

| Component | Responsibility |
|---|---|
| Browser UI | Rendering, local UI state, form handling, PDF viewing, optimistic edits. Holds only the anon key and the user session cookie |
| `middleware.ts` | Refreshes Supabase session via `lib/supabase/middleware.ts#updateSession`; redirects unauthenticated users from `/dashboard*` and `/api/*` (except `/api/auth/*`) and authenticated users away from `/login`, `/signup` |
| Server Components | Fetch dashboard list and results data using the cookie-based server client (RLS applies) |
| API Route Handlers | Validate input (Zod), authenticate, rate-limit, orchestrate PDF parse, OpenAI calls and DB writes; return `{ error: { code, message } }` on failure |
| `lib/ai/*` | Prompt construction, OpenAI calls, retry/backoff, JSON validation |
| `lib/pdf/*` | `pdf-parse` wrapper, `[PAGE N]` marker insertion, token estimate |
| Supabase Auth | Sign up, sign in, email confirmation, session cookies |
| Supabase Postgres | All persistent data, RLS per `user_id` |
| Supabase Storage | Original PDFs for the inline viewer only (non-blocking) |
| OpenAI GPT-4o | Key-term extraction and chat Q&A; called only from the server |
| Netlify | Hosts the Next.js app (build from repo-root `netlify.toml`, `base = "contractiq"`) |

### 3.3 Request / data flow

1. **Upload:** browser → `POST /api/contracts` (multipart) → validate type/size → `pdf-parse` → page count/word count/token estimate checks → insert `contracts` row (`contract_text`, `status='uploaded'`) → attempt Storage upload (failure leaves `file_path = null`) → return contract id.
2. **Process:** browser → `POST /api/contracts/[id]/process` with custom terms → status `processing` → read `contract_text` from DB (never the PDF) → GPT-4o (JSON mode) → Zod-validate → insert `key_terms` → status `completed` (or `error`) → return terms.
3. **Results:** server component loads contract + terms; a signed URL (1 h) is generated only if `file_path` is set; client chooses PDF.js viewer or text viewer.
4. **Chat:** `POST /api/contracts/[id]/chat` → load `contract_text` + session history (≤ `MAX_CHAT_HISTORY`) → classify query (`contract`/`history`/`both`, no extra API call) → GPT-4o → store both messages → return answer with `[Page X]`.

### 3.4 Deployment architecture

Netlify builds `contractiq/` (`netlify.toml` at repo root: base `contractiq`, command `npm run build`, publish `.next`). Env vars set in Netlify site settings. Supabase project hosts Auth/DB/Storage; schema applied via the SQL Editor from `docs/specs/supabase-schema.sql`. Supabase Auth Site URL / redirect URLs must include the Netlify URL and `/auth/callback`.

### 3.5 Architecture decisions

| # | Decision | Rationale / difference from PRD |
|---|---|---|
| AD-1 | Next.js 14 App Router (TypeScript strict, no `src/`) replaces the PRD's "React SPA" | `CLAUDE.md` fixed stack; enables server-side secrets and RLS-aware server clients |
| AD-2 | Backend is Next.js Route Handlers, **not** Supabase Edge Functions or a separate Node API | `CLAUDE.md`; single deployable, simpler secrets |
| AD-3 | Config file `next.config.mjs` | Next 14 does not support `next.config.ts` |
| AD-4 | PDF text extracted once at upload and stored in `contracts.contract_text` | PRD FR-03; processing and chat never depend on Storage |
| AD-5 | Storage upload is non-blocking | PRD §5; failure hides only the PDF viewer, text viewer fallback remains |
| AD-6 | `pdf-parse` imported from `pdf-parse/lib/pdf-parse.js` and listed in `experimental.serverComponentsExternalPackages` | Avoids the package's debug-file read at import time; `CLAUDE.md` |
| AD-7 | Realtime streaming of chat is **not** used; chat uses request/response and stores messages server-side | Simplicity; satisfies FR-09 (messages persisted with role and timestamp) |
| AD-8 | Confidence is returned by the model as 0.0–1.0 and stored/displayed as 0–100 | PRD §8 vs §4 |
| AD-9 | Custom terms capped at **5** | PRD §3 and §5 (FR-05's "at least 5" is reconciled as exactly the max of 5) |
| AD-10 | Rate limiting via `rate_limit_events` table (service-role writes) | PRD v1.0 requirement; no extra infra |
| AD-11 | Fonts: `Inter` via `next/font/google` | `docs/design.md` Inter Display unavailable on Google Fonts |

### 3.6 Open questions / assumptions logged

- PRD §4 Flow 1 mentions a "sign-up modal"; implemented as `/signup` page (CLAUDE.md layout `(auth)/signup`).
- PRD mentions a "Key Term Preview" while text is extracting; since text extraction occurs inside the upload request, the preview is shown immediately after the upload response (and the standard-term list is static per contract type, so it may also be displayed beforehand).
- Retention: 90-day Storage auto-delete is specified as a scheduled cleanup (Supabase pg_cron or manual) in Phase 3; not required for MVP build.
- `last_accessed_at` on `contracts` supports the 90-day-post-last-access rule.
- PDF page highlighting of spans is approximated at page level (scroll + highlight of the page and, in text viewer, the `source_sentence` match).

---

## 4. User Personas

| Persona | Responsibilities / goals | Permissions | Primary workflows |
|---|---|---|---|
| Founder / Ops Lead (primary) | Review 5–15 contracts/month quickly; spot auto-renewal, liability, IP | Authenticated user; full CRUD on own contracts only | Upload → review terms → chat → edit → feedback |
| Freelancer / Consultant (secondary) | Understand non-standard or risky clauses before signing client MSAs | Same | Upload → check low-confidence terms → chat |
| Anonymous visitor | Evaluate product | Landing page only | View landing → sign up |
| Operator (non-user) | Monitor cost/health | Supabase/Netlify/OpenAI dashboards (no in-app admin in MVP) | Out of app |

There is no in-app admin role in the MVP.

---

## 5. User Flows

Format: `User Action → Frontend Behavior → Backend Processing → Database Interaction → System Response`

**5.1 Sign up** — Submit email/password → `/signup` form validates (Zod, client-side) → `createClient().auth.signUp` from `lib/supabase/client.ts` (signup uses the browser client; only login and logout have API routes per CLAUDE.md) → Supabase creates user, sends confirmation mail if enabled → `auth.users` row → if session returned redirect to `/dashboard`, else show "Check your email" state.

**5.2 Email confirmation** — Click email link → `/auth/callback?code=…` → `exchangeCodeForSession` → session cookie set → redirect `/dashboard`.

**5.3 Login** — Submit credentials → form posts to `POST /api/auth/login` → Zod validate, `signInWithPassword` → session cookies → redirect `/dashboard`; invalid creds → inline error `INVALID_CREDENTIALS`.

**5.4 Logout** — Click "Sign out" → `POST /api/auth/logout` → `signOut` → cookies cleared → redirect `/login`.

**5.5 Dashboard** — Open `/dashboard` → server component loads contracts for user, counts by type → `contracts` SELECT (RLS) → renders summary cards, sortable table, or empty state "No contracts reviewed yet — upload your first contract to begin".

**5.6 Upload** — Pick type + drop PDF → client checks type/size → `POST /api/contracts` multipart → parse, validate pages/words/tokens → INSERT `contracts` (+ Storage object) → returns `{ id, pageCount, status:'uploaded' }` → UI shows pre-processing preview.

**5.7 Add custom terms** — Click "+ Add Key Term", type name (≤ 5) → local state with "Custom" badge → persisted with the process request → INSERT `custom_key_terms` at process time.

**5.8 Process** — Click "Process Contract" → 3-step progress (extracting text ✓, analysing with AI, compiling results) → `POST /api/contracts/[id]/process` → rate-limit, load text, call GPT-4o, validate → INSERT `key_terms`, UPDATE `contracts.status` → redirect `/dashboard/contracts/[id]`.

**5.9 Results** — Open results → server loads contract, terms, signed URL, chat history → SELECTs → two-panel layout, disclaimer, feedback widget.

**5.10 Navigate to page** — Click page badge on a term → client sets `targetPage` → viewer scrolls and highlights (PDF.js or text fallback).

**5.11 Edit term** — Click value → inline editor → `PATCH /api/terms/[id]` → set `value`, `is_edited = true`, preserve `original_value` on first edit → UPDATE `key_terms` → "Edited" badge.

**5.12 Chat** — Type question → optimistic user bubble + typing indicator → `POST /api/contracts/[id]/chat` → classify, GPT-4o → INSERT two `chat_messages` (upsert `chat_sessions`) → assistant bubble with `[Page X]` link.

**5.13 Feedback** — Click 👍/👎 + optional comment → `POST /api/feedback` → UPSERT `user_feedback` → "Thanks" state.

**5.14 Export (P2)** — Click Export → `GET /api/contracts/[id]/export?format=csv|pdf` → build file from `key_terms` → download.

**5.15 Delete contract** — Click delete + confirm → `DELETE /api/contracts/[id]` → remove Storage object (best effort) and DELETE row (cascade) → row disappears from dashboard.

**5.16 Retry after error** — Contract `status='error'` → "Try again" → re-call process (no re-upload; text already stored).

---

## 6. Frontend Architecture

**Stack:** Next.js 14.2 App Router, React 18, TypeScript strict, Tailwind 3.4 with tokens from `docs/design.md`, `lucide-react` icons, `pdfjs-dist` for PDF rendering, Zod for client validation. **State:** server components for data; local `useState`/`useReducer` in client components; a small `useSWR`-free approach (fetch + router refresh). No global state library. **Routing:** App Router with route groups `(auth)` and `(dashboard)`.

**Design tokens:** Tailwind theme maps `primary` (#115ACB scale), `grey`, `success` (green), `danger` (red), `warning` (yellow) from `docs/design.md`; Inter via `next/font/google`. No hardcoded hex in components.

**UX states (every screen):**

| State | Treatment |
|---|---|
| Loading | `loading.tsx` skeletons for dashboard/results; spinners on buttons; 3-step progress while processing |
| Empty | Dashboard "No contracts reviewed yet"; chat "Ask anything about this contract"; no custom terms |
| Error | Inline error banners using API `{error.message}`; processing failure card with "Try again"; viewer fallback notice |
| Responsive | Two-panel results at ≥ lg; tabs (Document / Terms / Chat) below lg |
| Accessibility | WCAG 2.1 AA: semantic landmarks, labelled inputs, focus rings, contrast from token pairs, `aria-live` for progress and chat, keyboard-operable term editing, tooltips reachable by focus, non-colour confidence cues (icon + text) |

**Page hierarchy**

```
/ (landing)                       app/page.tsx
/login, /signup                   app/(auth)/…
/auth/callback                    app/auth/callback/route.ts
/dashboard                        app/(dashboard)/dashboard/page.tsx
/dashboard/upload                 app/(dashboard)/dashboard/upload/page.tsx
/dashboard/contracts/[id]         app/(dashboard)/dashboard/contracts/[id]/page.tsx
```

**Component hierarchy (key)**

```
AppShell (header, nav, sign-out, footer attribution)
├─ Dashboard: StatCards, ContractTable(SortHeader, StatusBadge), EmptyState
├─ Upload: ContractTypeSelect, FileDropzone, TermPreviewCard(TermChip, AddCustomTerm), ProcessProgress
└─ Results: ResultsLayout
   ├─ DocumentPane: PdfViewer | TextViewer  (prop targetPage)
   ├─ RightPane tabs: KeyTermsPanel(TermRow(ConfidenceBadge, PageLink, WhyDisclosure, InlineEdit)) | ChatPanel(MessageList, MessageBubble, ChatInput)
   ├─ FeedbackWidget
   └─ Disclaimer
```

---

## 7. Backend Architecture

**Stack:** Next.js Route Handlers (Node runtime), Supabase (`@supabase/ssr`, `@supabase/supabase-js`), `openai` SDK, `pdf-parse`, Zod.

| Concern | Design |
|---|---|
| Authentication | Supabase email+password; session cookies refreshed in `middleware.ts`; every `/api/*` handler also calls `supabase.auth.getUser()` and returns 401 on failure (defence in depth) |
| Authorization | RLS on all tables (`user_id = auth.uid()`); handlers use the cookie-based server client so RLS applies; the admin client is used only for `rate_limit_events` and Storage cleanup, always with an explicit ownership check first |
| Validation | Zod schema per route in `lib/utils/validation.ts` (or colocated); reject unknown/oversized input |
| Business logic | `lib/ai`, `lib/pdf`, `lib/contracts` modules; handlers stay thin |
| Middleware | Session refresh + route guards; security headers in `next.config.mjs` |
| Error handling | `lib/utils/api.ts#apiError(code, message, status)`; no stack traces; codes e.g. `UNAUTHORIZED`, `VALIDATION_ERROR`, `FILE_TOO_LARGE`, `SCANNED_PDF`, `RATE_LIMITED`, `AI_UNAVAILABLE`, `NOT_FOUND` |
| Retry | OpenAI calls: 3 attempts, exponential backoff (1 s, 2 s, 4 s) on 429/5xx/timeouts; one JSON-repair retry on parse failure |

**Service interaction**

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API route
  participant S as Supabase
  participant O as OpenAI
  B->>A: POST /api/contracts/{id}/process
  A->>S: getUser + SELECT contract (RLS)
  A->>S: rate limit check/insert
  A->>S: UPDATE status=processing
  A->>O: chat.completions (JSON mode)
  O-->>A: terms JSON
  A->>S: INSERT key_terms, UPDATE status=completed
  A-->>B: 200 { terms }
```

---

## 8. Database Design and Schema

All tables are in `public`, each with `user_id uuid not null references auth.users(id) on delete cascade` and RLS enabled with policies `user_id = auth.uid()` for SELECT/INSERT/UPDATE/DELETE as applicable. The authoritative SQL is `docs/specs/supabase-schema.sql` (Stage 2); names below are binding.

### 8.1 `contracts`
Purpose: one row per uploaded contract; holds extracted text.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK default gen_random_uuid() | |
| user_id | uuid not null FK auth.users | |
| name | text not null | original filename (sanitised) |
| contract_type | text not null | check in ('NDA','MSA') |
| file_path | text null | `contracts/{user_id}/{contract_id}/{filename}.pdf`; null if Storage failed |
| file_size_bytes | integer not null | ≤ 10,485,760 |
| page_count | integer not null | 1–20 |
| contract_text | text not null | with `[PAGE N]` markers |
| token_estimate | integer not null | ≤ 15,000 |
| status | text not null default 'uploaded' | check in ('uploaded','processing','completed','error') |
| error_message | text null | |
| processed_at | timestamptz null | |
| last_accessed_at | timestamptz not null default now() | retention |
| created_at / updated_at | timestamptz not null default now() | trigger updates `updated_at` |

Indexes: `(user_id, created_at desc)`, `(user_id, status)`.

### 8.2 `key_terms`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| contract_id | uuid not null FK contracts on delete cascade | |
| user_id | uuid not null FK auth.users | |
| term_name | text not null | |
| value | text not null | current (possibly edited) value; "Not found" allowed |
| page_number | integer null | 1-indexed; null if not found |
| confidence_score | numeric(5,2) not null | check 0–100 |
| source_sentence | text null | verbatim |
| is_custom | boolean not null default false | |
| is_edited | boolean not null default false | |
| original_value | text null | AI value preserved on first edit |
| created_at / updated_at | timestamptz | |

Constraint: unique `(contract_id, term_name)`. Indexes: `(contract_id)`, `(user_id)`.

### 8.3 `custom_key_terms`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| contract_id | uuid FK cascade | |
| user_id | uuid FK | |
| term_name | text not null | 2–80 chars |
| is_manual | boolean not null default true | |
| created_at | timestamptz | |

Constraint: unique `(contract_id, term_name)`; max 5 per contract enforced in API and by trigger.

### 8.4 `chat_sessions`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| contract_id | uuid not null unique FK cascade | one session per contract |
| user_id | uuid FK | |
| created_at | timestamptz | |

### 8.5 `chat_messages`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| session_id | uuid not null FK chat_sessions cascade | |
| contract_id | uuid not null FK cascade | |
| user_id | uuid FK | |
| role | text not null | check in ('user','assistant') |
| content | text not null | ≤ 4,000 chars for user messages |
| page_citation | integer null | parsed from `[Page X]` |
| created_at | timestamptz not null default now() | |

Index: `(session_id, created_at)`.

### 8.6 `user_feedback`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK | |
| contract_id | uuid FK cascade | |
| rating | text not null | check in ('up','down') |
| comment | text null | ≤ 1,000 chars |
| created_at | timestamptz | |

Constraint: unique `(user_id, contract_id)`.

### 8.7 `rate_limit_events`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK default gen_random_uuid() | |
| user_id | uuid FK | |
| action | text not null | 'upload', 'process', 'chat' |
| created_at | timestamptz default now() | |

Index: `(user_id, action, created_at desc)`. RLS enabled with **no** user policies; access only via the admin client.

### 8.8 Storage
Bucket `contracts` (private, 10 MB limit, `application/pdf`). Policies on `storage.objects` for INSERT/SELECT/DELETE: `bucket_id = 'contracts' and auth.uid()::text = (storage.foldername(name))[1]`. Path: `{user_id}/{contract_id}/{filename}.pdf` inside the bucket (the PRD's `contracts/…` prefix is the bucket name).

### 8.9 Relationships
`auth.users 1—N contracts 1—N key_terms`; `contracts 1—N custom_key_terms`; `contracts 1—1 chat_sessions 1—N chat_messages`; `contracts 1—N user_feedback` (one per user).

### 8.10 Views
`term_corrections` view: `key_terms` where `is_edited = true` (for the prompt-improvement loop).

---

## 9. AI Architecture

| Aspect | Design |
|---|---|
| Provider / model | OpenAI `gpt-4o`, server-side only (`lib/ai/openai.ts`, key `OPENAI_API_KEY`) |
| Extraction | temperature 0.1, `response_format: json_object`, max 2,000 output tokens; system prompt with 3 NDA + 3 MSA few-shot examples; user content = `contract_text` + term list (standard for type + custom); output object `{ "terms": [{ term_name, value, page_number, confidence_score (0–1), source_sentence }] }` |
| Confidence | Model self-reports 0.0–1.0; server converts to 0–100, clamps, and lowers to ≤ 40 if `source_sentence` is empty (treated unreliable) |
| Standard terms | NDA: Parties, Effective Date, Confidentiality Obligations, Permitted Disclosures, Term & Duration, Governing Law, Jurisdiction, IP Ownership, Non-Solicitation, Breach & Remedy. MSA: Parties, Service Scope, Payment Terms, Invoice Schedule, Late Payment Penalty, Liability Cap, Indemnification, IP Ownership, Termination Clause, Governing Law, Dispute Resolution, Notice Period |
| Verification | Server checks that each `source_sentence` appears (normalised) in `contract_text`; if not, confidence capped at 40 |
| Chat | temperature 0.4, max 1,000 output tokens; messages = system prompt + contract text + prior messages (ascending, up to `MAX_CHAT_HISTORY`, default 200) + new question; answer must be document-only, prefixed "Based on the document…", include `[Page X]`; fallback sentence "I cannot find this in the document." |
| Query classification | Keyword/heuristic classifier returns `contract` / `history` / `both`; adjusts the system prompt only (no extra API call) |
| Context/memory | Full contract text each turn (≤ 15,000 tokens); history from `chat_messages` |
| Token limits | Reject uploads whose estimate (chars/4) > 15,000 with `CONTRACT_TOO_LONG` |
| Error recovery | JSON parse/Zod failure → one retry with "Your previous response was not valid JSON. Return only the JSON…"; then contract `status='error'` |
| Rate limiting | Per user per hour: upload 10, process 10, chat 60 (configurable constants in `lib/security/rate-limit.ts`) |
| Cost controls | Single call per extraction; usage logged server-side (prompt/completion tokens); constants for max tokens; `user` param set to a hashed user id; no training opt-in |
| Fallback | 3× backoff then `AI_UNAVAILABLE` ("Try again in a few minutes"); contract remains retryable |
| Prompt library | Versioned in `lib/ai/prompts.ts` (`PROMPT_VERSION = '1.0'`) |

---

## 10. API Specification

Common: JSON unless noted; auth = Supabase session cookie; errors `{ "error": { "code": string, "message": string } }`; all inputs Zod-validated.

| # | Method & path | Purpose | Auth | Request | Success response | Validation / errors |
|---|---|---|---|---|---|---|
| 1 | `POST /api/auth/login` | Sign in | No | `{ email, password }` | `200 { user: { id, email } }` + cookies | email format, password ≥ 8; 400 `VALIDATION_ERROR`, 401 `INVALID_CREDENTIALS` |
| 2 | `POST /api/auth/logout` | Sign out | Yes | — | `200 { ok: true }` | 401 |
| 3 | `GET /auth/callback?code=` | Exchange auth code | No | query `code`, optional `next` (same-origin path only) | `302` to `/dashboard` | missing/invalid code → redirect `/login?error=` |
| 4 | `GET /api/contracts` | List own contracts | Yes | query `sort` (`created_at`/`name`/`contract_type`), `order` | `200 { contracts: [{ id, name, contract_type, status, page_count, created_at }], stats: { total, nda, msa } }` | 401 |
| 5 | `POST /api/contracts` | Upload + extract text | Yes | multipart: `file` (PDF), `contract_type` (`NDA`/`MSA`) | `201 { id, name, page_count, status:'uploaded', has_file: boolean }` | MIME + `%PDF` magic check; ≤ 10 MB (`FILE_TOO_LARGE`), ≤ 20 pages (`TOO_MANY_PAGES`), < 100 words (`SCANNED_PDF`), > 15k tokens (`CONTRACT_TOO_LONG`), rate limit (`RATE_LIMITED`) |
| 6 | `GET /api/contracts/[id]` | Contract detail (no raw text) | Yes | — | `200 { contract, terms, signed_url\|null }` | 404 `NOT_FOUND` |
| 7 | `DELETE /api/contracts/[id]` | Delete contract + data | Yes | — | `200 { ok: true }` | 404 |
| 8 | `POST /api/contracts/[id]/process` | Run extraction | Yes | `{ custom_terms: string[] (≤ 5, each 2–80 chars, unique) }` | `200 { status:'completed', terms: KeyTerm[] }` | 409 if already processing; 429 `RATE_LIMITED`; 502 `AI_UNAVAILABLE`; 422 `EXTRACTION_FAILED` |
| 9 | `GET /api/contracts/[id]/terms` | List terms | Yes | — | `200 { terms: KeyTerm[] }` | 404 |
| 10 | `PATCH /api/terms/[id]` | Edit a term value | Yes | `{ value: string (1–2,000 chars) }` | `200 { term }` | 404; 400 |
| 11 | `GET /api/contracts/[id]/chat` | Load chat history | Yes | — | `200 { messages: [{ id, role, content, page_citation, created_at }] }` | 404 |
| 12 | `POST /api/contracts/[id]/chat` | Ask question | Yes | `{ message: string (1–2,000 chars) }` | `200 { user_message, assistant_message }` | 409 if contract not `completed`; 429; 502 |
| 13 | `POST /api/feedback` | Submit feedback | Yes | `{ contract_id: uuid, rating: 'up'\|'down', comment?: string (≤ 1,000) }` | `200 { ok: true }` | 404 if not owner |
| 14 | `GET /api/contracts/[id]/export?format=csv\|pdf` | Export terms (P2) | Yes | query `format` | file download | 400 unsupported format |

`KeyTerm` = `{ id, contract_id, term_name, value, page_number|null, confidence_score, source_sentence|null, is_custom, is_edited, original_value|null }`.

---

## 11. Feature Breakdown

### Phase 1 — MVP (P0/P1)
| Feature | Description | Acceptance criteria | Depends on |
|---|---|---|---|
| F1 Auth | Sign up/in/out, email-confirm state | Completes ≤ 10 s; redirect to dashboard; clear errors | Supabase |
| F2 Upload + extraction | PDF upload, text with `[PAGE N]` | Limits enforced; scanned rejected; text stored once | F1 |
| F3 Custom terms + preview | Preview standard terms, add ≤ 5 custom | Custom badge; same output structure | F2 |
| F4 AI extraction | GPT-4o terms with page, confidence, source | ≥ 80% standard terms with values; ≤ 30 s P95 | F2, F3 |
| F5 Results page | Terms panel, viewer, warnings, disclaimer | < 50% shows ⚠️ + tooltip, term never hidden; page click scrolls | F4 |
| F6 Inline edit | Edit value with Edited badge | Saves ≤ 2 s; original preserved | F5 |
| F7 Chat | Grounded Q&A with persistence | ≤ 15 s; `[Page X]`; fallback sentence; history reloads | F4 |
| F8 Dashboard | Stats + sortable history | Row opens results | F2 |

### Phase 2
| Feature | Description | Acceptance criteria | Depends on |
|---|---|---|---|
| F9 Feedback | Thumbs + comment | Saved per user/contract | F5 |
| F10 Export | CSV/PDF of terms | ≤ 5 s download | F4 |
| F11 Delete | Delete contract and data | Cascade + Storage cleanup | F2 |
| Security hardening | Rate limiting, headers, RLS verification (Stage 5) | RLS cross-user test fails closed | all |

### Phase 3 (post-launch)
Retention job (90 days), calibration monitoring, eval suite, batch upload, analytics, OCR, comparison, notifications, teams.

---

## 12. Folder Structure

No `src/`; the `@/*` alias maps to the `contractiq/` root.

```
contractiq/
├── app/
│   ├── layout.tsx                      # root layout, Inter font, metadata
│   ├── globals.css                     # Tailwind layers + CSS variables for tokens
│   ├── page.tsx                        # landing page
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx             # includes "check your email" state
│   ├── auth/callback/route.ts          # code exchange
│   ├── (dashboard)/
│   │   ├── layout.tsx                  # AppShell
│   │   └── dashboard/
│   │       ├── page.tsx                # stats + contract table
│   │       ├── loading.tsx
│   │       ├── upload/page.tsx
│   │       └── contracts/[id]/{page.tsx,loading.tsx,error.tsx}
│   └── api/
│       ├── auth/{login,logout}/route.ts
│       ├── contracts/route.ts                   # GET list, POST upload
│       ├── contracts/[id]/route.ts              # GET, DELETE
│       ├── contracts/[id]/process/route.ts
│       ├── contracts/[id]/terms/route.ts
│       ├── contracts/[id]/chat/route.ts         # GET, POST
│       ├── contracts/[id]/export/route.ts
│       ├── terms/[id]/route.ts                  # PATCH
│       └── feedback/route.ts
├── components/
│   ├── ui/                  # Button, Input, Select, Badge, Card, Tooltip, Skeleton, Dialog, Toast
│   └── shared/              # AppShell, StatCards, ContractTable, FileDropzone, ContractTypeSelect,
│                            # TermPreviewCard, ProcessProgress, KeyTermsPanel, TermRow, ConfidenceBadge,
│                            # PdfViewer, TextViewer, ChatPanel, FeedbackWidget, Disclaimer, EmptyState
├── lib/
│   ├── supabase/{client,server,admin,middleware}.ts
│   ├── ai/{openai,prompts,extract,chat,classify}.ts
│   ├── pdf/{parse,tokens}.ts
│   ├── contracts/{terms-catalog,text-pages}.ts   # standard terms per type; [PAGE N] parsing
│   ├── security/{rate-limit,sanitize,headers}.ts
│   └── utils/{api,validation,cn,format}.ts
├── types/{database.ts,api.ts}
├── styles/
├── public/
├── supabase/rls-policies.sql           # added in Stage 5
├── middleware.ts
├── .env.local.example
├── .gitignore
├── next.config.mjs
├── tailwind.config.ts
├── tsconfig.json
├── postcss.config.mjs
└── package.json
```

Repo-root: `netlify.toml`, `docs/**`. Dependencies: `next@14.2.x`, `react`, `typescript`, `tailwindcss@3.4`, `lucide-react`, `@supabase/supabase-js`, `@supabase/ssr`, `openai`, `zod`, `pdf-parse`, `pdfjs-dist`, `pdf-lib` (PDF export), `clsx`, `tailwind-merge`.

---

## 13. Naming Conventions

| Item | Convention | Example |
|---|---|---|
| Files/folders | kebab-case (routes follow Next.js names) | `rate-limit.ts` |
| Components | PascalCase file and export | `KeyTermsPanel.tsx` |
| Hooks | `useXxx` | `useChat` |
| Lib functions | camelCase verbs | `extractKeyTerms()` |
| API routes | REST, plural nouns, kebab-case | `/api/contracts/[id]/process` |
| DB tables/columns | snake_case, plural tables | `key_terms.confidence_score` |
| TS types | PascalCase; DB row types in `types/database.ts` | `ContractRow` |
| Env vars | UPPER_SNAKE; only the two Supabase public vars use `NEXT_PUBLIC_` | `OPENAI_API_KEY` |
| Config | per tool convention | `next.config.mjs` |
| Error codes | UPPER_SNAKE | `SCANNED_PDF` |

---

## 14. Testing Strategy

Per `CLAUDE.md`, tests are written only when the user asks. If requested:

| Level | Tooling | Scope | Target |
|---|---|---|---|
| Unit | Vitest | `text-pages`, `tokens`, `terms-catalog`, `classify`, validation schemas, confidence normalisation | ≥ 80% of `lib/` |
| API route | Vitest with mocked Supabase/OpenAI | Auth 401s, validation errors, limit errors, happy paths | every route |
| Hallucination regression | Vitest with recorded fixtures or live key | Out-of-document question must return "I cannot find this in the document" | 1 per release |
| RLS | SQL/Node script with two test users | Cross-user SELECT/UPDATE/DELETE all denied | all tables + storage |
| E2E | Playwright | Signup → upload → process → edit → chat → delete | critical path |
| Eval (offline) | script over labelled contracts | F1, page accuracy, calibration | PRD §10 targets |

Definition of Done checks (Stage 3–5): `npm install`, `npx tsc --noEmit`, `npm run lint`, `npm run build`.

---

## 15. Specs to Implementation Mapping

Specs are generated in Stage 2 as `docs/specs/NN-name.md`; the mapping below is binding.

| Spec | Implementation files | Flow |
|---|---|---|
| 00-database | `docs/specs/supabase-schema.sql`, `types/database.ts` | SQL → apply in Supabase → types |
| 01-project-setup | `package.json`, `next.config.mjs`, `tailwind.config.ts`, `app/layout.tsx`, `app/globals.css`, `.env.local.example`, `lib/supabase/*`, `middleware.ts` | skeleton → tokens → clients |
| 02-auth | `app/(auth)/*`, `app/api/auth/*`, `app/auth/callback/route.ts` | form → API → Supabase → redirect |
| 03-upload-extraction | `app/api/contracts/route.ts`, `lib/pdf/*`, `FileDropzone`, `ContractTypeSelect` | file → parse → DB (+Storage) |
| 04-custom-terms-preview | `lib/contracts/terms-catalog.ts`, `TermPreviewCard`, process route input | catalog → UI → request |
| 05-ai-extraction | `lib/ai/{openai,prompts,extract}.ts`, `app/api/contracts/[id]/process/route.ts`, `ProcessProgress` | text → GPT-4o → validate → DB |
| 06-results-page | `contracts/[id]/page.tsx`, `KeyTermsPanel`, `TermRow`, `ConfidenceBadge`, `PdfViewer`, `TextViewer`, `Disclaimer` | DB → server component → viewers |
| 07-term-editing | `app/api/terms/[id]/route.ts`, `TermRow` inline edit | UI → PATCH → DB |
| 08-chat | `lib/ai/{chat,classify}.ts`, `app/api/contracts/[id]/chat/route.ts`, `ChatPanel` | question → GPT-4o → DB |
| 09-dashboard | `dashboard/page.tsx`, `app/api/contracts/route.ts` (GET), `ContractTable`, `StatCards`, `EmptyState` | DB → table |
| 10-feedback | `app/api/feedback/route.ts`, `FeedbackWidget` | UI → upsert |
| 11-export-delete | `export/route.ts`, `contracts/[id]/route.ts` (DELETE) | UI → API → file/DB |
| 12-security | `lib/security/*`, `supabase/rls-policies.sql`, `docs/security/security-plan.md` | Stage 5 scan and fixes |

### Requirements traceability

| Requirement | Covered by |
|---|---|
| US-001 / FR-01 | F1 (LLD §F1) |
| US-002 / FR-02 / FR-03 | F2 |
| US-003 / FR-07 | F4, F5 |
| US-004 / FR-04 / FR-11 | F4, F5 |
| US-005 / FR-05 | F3 |
| US-006 / FR-06 | F5 |
| US-007 / FR-08 | F7 |
| US-008 / FR-10 | F8 |
| US-009 | F6 |
| US-010 / FR-12 | F9 |
| US-011 | F10 |
| US-012 / FR-09 | F7 |
| FR-13 / FR-14 | HLD §8, F11, Cross-cutting |
