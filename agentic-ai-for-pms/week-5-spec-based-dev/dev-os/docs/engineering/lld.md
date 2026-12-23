# ContractIQ — Low-Level Design (LLD)

**Companion to:** `docs/engineering/hld.md` (table/column names, API paths and error codes there are binding).
**Design tokens:** all colours/spacing/type come from `docs/design.md` via named Tailwind tokens (`primary-*`, `grey-*`, `success-*`, `danger-*`, `warning-*`), Inter font. Components never contain hex values.

Shared conventions used by every block:
- Error envelope `{ error: { code, message } }`; handlers use `apiError()` from `lib/utils/api.ts`.
- Every handler: `createClient()` (server) → `auth.getUser()` → 401 `UNAUTHORIZED` if none.
- Every screen implements loading, empty and error states.
- Confidence colour mapping: `≥ 80` success, `50–79` warning, `< 50` danger (+ ⚠️ icon and text label, never colour alone).

---

## F1 — Authentication (US-001, FR-01)

**User flow**
1. Visitor opens `/signup` → enters email + password (+ confirm) → submit.
2. If Supabase returns a session → `/dashboard`. If email confirmation is required (no session) → "Check your email" state with the address shown and a "Resend" button.
3. Email link → `/auth/callback?code=…` → session → `/dashboard`.
4. `/login` → `POST /api/auth/login` → `/dashboard`. "Sign out" → `POST /api/auth/logout` → `/login`.

**DB schema:** `auth.users` (Supabase managed). No profile table in MVP.

**DB tasks:** none beyond enabling Email provider; set Site URL and redirect URLs (`/auth/callback`) in Supabase Auth settings.

**API routes:** `POST /api/auth/login`, `POST /api/auth/logout`, `GET /auth/callback`. Signup and resend use the browser client (`lib/supabase/client.ts`). Login schema: `z.object({ email: z.string().email(), password: z.string().min(8).max(128) })`. `next` query param on callback accepted only if it starts with `/` and not `//`.

**State management:** local form state (`useState`): `{ email, password, status: 'idle'|'submitting'|'confirm-email', error }`. Session lives in cookies; `middleware.ts` calls `updateSession()` on each request.

**Component spec**
- `AuthForm` (`mode: 'login'|'signup'`): props `{ mode }`; renders `Input`, `Button` (loading state), inline `FormError` (`role="alert"`).
- `CheckEmailNotice`: props `{ email }`.
- `UserMenu` in `AppShell`: shows email, sign-out button.

**Design:** centred card on `grey-25` background, primary button `primary-500`, error text `danger-600`, focus ring `primary-500`. Labels visible, min 44 px targets.

**Edge cases:** wrong password (generic message, no user enumeration); duplicate email on signup (generic "check your email" when confirmation enabled); expired/invalid callback code → `/login?error=callback`; already-authenticated user visiting `/login` → redirect `/dashboard`; session expiry mid-use → API 401 → client redirects to `/login`; weak password (< 8) client + server rejected; network failure → retry message.

---

## F2 — PDF Upload and Text Extraction (US-002, FR-02, FR-03, FR-13)

**User flow**
1. `/dashboard/upload` → choose contract type (NDA/MSA, required) → drag-drop or pick a PDF.
2. Client pre-checks extension, MIME `application/pdf`, ≤ 10 MB.
3. Upload starts → "Extracting text…" state → on success the preview card (F3) appears.
4. Errors surface inline with the specific reason and remain retryable.

**DB schema:** `contracts` (HLD §8.1). Storage bucket `contracts`.

**DB tasks:** INSERT `contracts` with `contract_text`, `page_count`, `token_estimate`, `status='uploaded'`; after the row exists, upload PDF to `{user_id}/{contract_id}/{sanitised-name}.pdf` and UPDATE `file_path`; INSERT `rate_limit_events(action='upload')`.

**API routes:** `POST /api/contracts` (multipart).
Server steps: auth → rate limit (10/h) → read `FormData` → Zod on `contract_type` → check `File` type, size ≤ 10,485,760, `%PDF-` magic bytes → `pdf-parse` (import `pdf-parse/lib/pdf-parse.js`) with a custom `pagerender` to emit `[PAGE N]\n<text>` per page → `page_count ≤ 20` → word count ≥ 100 (else `SCANNED_PDF`) → token estimate `ceil(chars/4) ≤ 15000` (else `CONTRACT_TOO_LONG`) → insert → Storage upload in `try/catch` (failure logged, `file_path` stays null, response `has_file:false`).
Filename sanitisation: strip path separators, non `[A-Za-z0-9._ -]`, truncate to 100 chars.

**State management:** `useUpload` hook: `{ file, contractType, phase: 'idle'|'uploading'|'ready'|'error', contractId, pageCount, error }`; `XMLHttpRequest`/fetch with progress optional.

**Component spec**
- `ContractTypeSelect` (`value`, `onChange`) — labelled `<select>`.
- `FileDropzone` (`onFile`, `disabled`, `error`) — keyboard-activatable (Enter/Space), `aria-describedby` with limits text.
- `UploadStatus` — `aria-live="polite"` text.

**Design:** dashed `grey-200` border, hover/drag `primary-50` fill with `primary-500` border; error `danger-50` fill; file chip with `FileText` icon.

**Edge cases:** non-PDF renamed to .pdf (magic bytes fail → `INVALID_FILE`); password-protected/corrupt PDF (parser throws → `INVALID_FILE` "could not read this PDF", no partial row); > 20 pages; < 100 words (scanned); zero-byte file; very long file name; duplicate upload (allowed, separate contract); Storage unavailable (contract still usable, viewer falls back); user navigates away mid-upload (request completes, contract appears in dashboard as `uploaded`); NUL characters stripped from text before insert (Postgres rejects `\u0000`).

---

## F3 — Pre-Processing Preview and Custom Terms (US-005, FR-05)

**User flow**
1. After upload, preview card lists standard terms for the selected type (static catalog) as chips.
2. "+ Add Key Term" opens an inline input; Enter adds a chip with a "Custom" badge; chips removable.
3. Max 5 custom terms; button disables with helper text at the limit.
4. "Process Contract" starts F4.

**DB schema:** `custom_key_terms` (HLD §8.3).

**DB tasks:** at process time, delete existing rows for the contract then insert the submitted terms (idempotent retries); trigger/API rejects > 5.

**API routes:** custom terms travel in `POST /api/contracts/[id]/process` body `{ custom_terms: string[] }` (no separate route). Zod: array max 5, each `trim().min(2).max(80)`, case-insensitive unique, not equal to a standard term name for that contract type.

**State management:** `customTerms: string[]` and `draft: string` in the upload page client component; derived `canAdd = customTerms.length < 5`.

**Component spec:** `TermPreviewCard` (`contractType`, `customTerms`, `onAdd`, `onRemove`, `onProcess`, `disabled`); `TermChip` (`label`, `custom?`, `onRemove?`). Catalog source: `lib/contracts/terms-catalog.ts` exporting `STANDARD_TERMS: Record<'NDA'|'MSA', string[]>` (lists in HLD §9).

**Design:** standard chips `grey-50` with `grey-700` text; custom chips `primary-50`/`primary-700` plus "Custom" badge; remove icon `X` with aria-label "Remove {term}".

**Edge cases:** duplicate/blank term; term identical to standard term (rejected with message); emoji/very long input; user changes contract type after upload (type is fixed after upload in MVP; show type read-only); page refresh loses unsaved custom terms (acceptable; stated in UI is not required); 6th term attempt blocked client and server.

---

## F4 — AI Key-Term Extraction (US-003, US-004, FR-04)

**User flow**
1. Click "Process Contract" → `ProcessProgress` shows steps: 1 "Extracting text" (already done, ✓), 2 "Analysing with AI", 3 "Compiling results".
2. On success → navigate to `/dashboard/contracts/[id]`.
3. On failure → error card with the human-readable message and "Try again" (re-calls process without re-upload).

**DB schema:** `key_terms`, `custom_key_terms`, `contracts.status/error_message/processed_at`.

**DB tasks:** UPDATE `contracts.status='processing'` (conditional on current status ≠ `processing` to prevent double runs); DELETE existing `key_terms` for the contract (re-run); bulk INSERT validated terms; UPDATE `status='completed'`, `processed_at=now()`; on failure `status='error'`, `error_message`; INSERT `rate_limit_events(action='process')`.

**API routes:** `POST /api/contracts/[id]/process`.
Pipeline in `lib/ai/extract.ts`:
1. Build term list = standard(type) + custom.
2. System prompt (`PROMPT_VERSION 1.0`) with few-shot examples; user message contains `contract_text` and the term list.
3. Call `gpt-4o`, `temperature 0.1`, `max_tokens 2000`, `response_format json_object`, retry/backoff 3×.
4. Parse → Zod `{ terms: [{ term_name, value, page_number, confidence_score, source_sentence }] }`; on failure one JSON-repair retry.
5. Post-process: map to requested term names (drop unrequested, add "Not found in document" with confidence 0 for missing); `confidence = round(clamp(score,0,1)*100, 2)`; clamp `page_number` to `1..page_count` else null; verify `source_sentence` is a substring of `contract_text` after whitespace/case normalisation, otherwise cap confidence at 40; mark `is_custom` for custom names.
6. Persist and respond.
Latency budget: DB read < 0.5 s, OpenAI ≤ 20 s, persist < 1 s.

**State management:** `useProcess` hook: `{ phase: 'idle'|'analysing'|'compiling'|'done'|'error', error }`; the step label advances optimistically (analysing while the request is pending, compiling on response).

**Component spec:** `ProcessProgress` (`phase`) with `aria-live="polite"`; `ProcessError` (`message`, `onRetry`).

**Design:** step list with `Check` (success-600), spinner (primary-500), pending dot (grey-300); error card `danger-50` with `danger-700` text.

**Edge cases:** OpenAI 429/5xx/timeouts (backoff then `AI_UNAVAILABLE`, status `error`, retryable); invalid JSON twice (`EXTRACTION_FAILED`); model returns fewer terms (fill "Not found"); hallucinated source sentence (confidence cap); concurrent process calls (409); contract already completed (re-run replaces terms and warns that edits will be lost — UI confirm); non-NDA/MSA document (low confidence terms, soft warning if type mismatch signalled by the model in an optional `document_type_guess` field); function timeout — handler `maxDuration = 60`; token cost logged from `usage`.

---

## F5 — Results Page (US-003, US-004, US-006, FR-04, FR-06, FR-07, FR-11)

**User flow**
1. Open `/dashboard/contracts/[id]` → two-panel layout: left document, right tabs "Key Terms" / "Chat".
2. Each term row: name, value, page badge, confidence badge, "Why?" disclosure with the verbatim source sentence.
3. Click page badge → viewer scrolls to the page with a highlight. Terms < 50% show ⚠️ with tooltip "Low confidence — we recommend verifying this in the document directly." and auto-set `targetPage` on focus/hover-click.
4. Disclaimer always visible; feedback widget (F9) at the bottom of the terms tab.

**DB schema:** reads `contracts`, `key_terms`, `chat_*`, `user_feedback`.

**DB tasks:** SELECT contract (without selecting `contract_text` for the client payload except when `file_path` is null), terms ordered by `is_custom, term_name`; UPDATE `last_accessed_at`; if `file_path` not null create signed URL (`createSignedUrl(path, 3600)`).

**API routes:** primarily server-side data loading in the page (shared function `getContractWithTerms(id)`); `GET /api/contracts/[id]` mirrors it for client refresh.

**State management:** `ResultsLayout` client component holds `targetPage: number|null`, `activeTab`, `terms` (initialised from server props, updated by edit/re-fetch). `PdfViewer`/`TextViewer` both accept `targetPage` and `onPageVisible?`.

**Component spec**
- `KeyTermsPanel` (`terms`, `onSelectPage`, `onEdit`).
- `TermRow` (`term`, handlers) — includes `ConfidenceBadge` (`score`), `PageLink`, `WhyDisclosure`, `InlineEdit` (F6).
- `PdfViewer` (`url`, `targetPage`, `onError`): `pdfjs-dist` lazily renders pages in a scroll container (IntersectionObserver), zoom 50–200%; on load error calls `onError` so parent switches to `TextViewer`.
- `TextViewer` (`contractText`, `targetPage`, `highlight?`): splits on `/^\[PAGE (\d+)\]$/m` via `lib/contracts/text-pages.ts#splitPages`, renders each page as a labelled `<section id="page-N">`; scrolls with `scrollIntoView({ behavior: 'smooth' })`.
- `Disclaimer`: "This is an AI-assisted review tool, not legal advice. Always verify critical terms with a qualified lawyer." Footer: "Powered by OpenAI GPT-4o".

**Design:** left pane `grey-50` background with white pages and `grey-100` border; right pane white; confidence badges: success-50/700, warning-50/900, danger-50/700 with icon; highlighted page ring `primary-500`; two-panel at ≥ `lg`, tabbed below.

**Edge cases:** contract `status` not `completed` (processing → polling message with refresh every 3 s up to 60 s; `error` → retry card; `uploaded` → link back to upload/preview); `file_path` null or signed URL expired/404 → text viewer + notice; page number null → disabled page badge; very long source sentences truncated with expand; 0 terms; screen reader announcements for page navigation; PDF.js worker loading (bundled via `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)`); contract belongs to another user → 404 page.

---

## F6 — Inline Term Editing (US-009)

**User flow:** click value (or pencil button) → text area appears with Save/Cancel → Save → optimistic update, "Edited" badge; Esc cancels; error reverts and shows toast.

**DB schema:** `key_terms.value`, `is_edited`, `original_value`, `updated_at`.

**DB tasks:** UPDATE with `original_value = coalesce(original_value, value)` set on first edit only; `is_edited = true`. View `term_corrections` exposes edits.

**API routes:** `PATCH /api/terms/[id]` body `{ value: z.string().trim().min(1).max(2000) }`; ownership enforced by RLS plus explicit `.eq('user_id', user.id)`; returns updated term. Target ≤ 2 s.

**State management:** per-row `editing`, `draft`, `saving`, `error`; parent `terms` updated optimistically and rolled back on failure.

**Component spec:** `InlineEdit` (`value`, `onSave(newValue)`, `disabled`) with `aria-label="Edit value for {term}"`; `EditedBadge` with tooltip "Edited by you. Original: …".

**Design:** edit area `grey-25` background, 1 px `primary-500` border; "Edited" badge uses `primary-50` background with `primary-700` text.

**Edge cases:** empty value (blocked); unchanged value (no request); double submit (disabled while saving); concurrent edits from two tabs (last write wins); editing a "Not found" term allowed; edit then re-process (terms replaced; UI confirmation warns); 401 mid-edit → login redirect.

---

## F7 — Contract Chat (US-007, US-012, FR-08, FR-09)

**User flow**
1. Open "Chat" tab → previous messages load (session auto-created on first message).
2. Type a question → Enter sends (Shift+Enter newline) → user bubble right-aligned, typing indicator left.
3. Assistant reply left-aligned, begins "Based on the document…", includes `[Page X]` rendered as a link that sets `targetPage`.
4. If the answer is absent: "I cannot find this in the document."

**DB schema:** `chat_sessions`, `chat_messages` (HLD §8.4–8.5).

**DB tasks:** get-or-create session (`insert … on conflict (contract_id) do nothing` then select); INSERT user message; after the model responds INSERT assistant message with parsed `page_citation`; INSERT `rate_limit_events(action='chat')`.

**API routes:** `GET /api/contracts/[id]/chat`, `POST /api/contracts/[id]/chat`.
POST pipeline (`lib/ai/chat.ts`): validate `{ message }` (1–2000 chars) → contract must be `completed` → rate limit (60/h) → load `contract_text` and last `MAX_CHAT_HISTORY` (default 200) messages ascending → `classifyQuery(message)` → build messages: system (document-only rules, citation format, fallback sentence, `contract|history|both` variant), contract text block, history, new question → `gpt-4o`, `temperature 0.4`, `max_tokens 1000` → ensure answer starts with "Based on the document" unless it is the fallback → extract first `[Page N]` → persist both messages → return both.
If the model call fails after the user message is stored, the user message is kept and an error is returned; the client offers "Retry" (re-sends without duplicating, by passing `retry: true`/client message id — simplest: delete the orphaned user message server-side on failure).

**State management:** `useChat(contractId, initialMessages)`: `{ messages, pending, error }`; optimistic append with temp id replaced by server ids.

**Component spec:** `ChatPanel`, `MessageList` (`aria-live="polite"`, auto-scroll unless user scrolled up), `MessageBubble` (`role`, `content`, `onCitationClick`), `ChatInput` (disabled while pending, char counter near limit), `EmptyChat` with 3 suggested questions ("Is there an auto-renewal clause?", "What happens if I breach this agreement?", "Who owns the IP?").

**Design:** user bubble `primary-500` with white text; assistant bubble `grey-50` with `grey-900` text; citation link `primary-700` underlined; typing dots `grey-300`.

**Edge cases:** question unrelated to contract (fallback sentence); prompt-injection text in the contract or question (system prompt states contract text is data; output still limited to document); contract text near 15k tokens plus 200-message history exceeding context (trim oldest history first until under ~100k tokens); rate limit hit (429 message with retry time); model omits citation (store null, UI shows no link); concurrent sends (input disabled while pending); contract not completed (chat tab disabled with explanation); very long answer truncated by max tokens (append "…" notice not required).

---

## F8 — Dashboard and History (US-008, FR-10)

**User flow:** `/dashboard` shows greeting, stat cards (total, NDA count, MSA count), prominent "Review a Contract" button, and a sortable table (name, type, status, date). Row click opens results (or upload preview if `uploaded`; retry card if `error`).

**DB schema:** `contracts`.

**DB tasks:** `SELECT id,name,contract_type,status,page_count,created_at FROM contracts ORDER BY …` (RLS-scoped); counts computed from the same result set (≤ few hundred rows; pagination at 50 rows added via `range`).

**API routes:** server component query; `GET /api/contracts?sort=&order=&page=` for client-side re-sorting (sort via URL search params so it is server-rendered and shareable). Whitelisted sort columns `created_at`, `name`, `contract_type`, `status`.

**State management:** sort state in URL (`searchParams`); delete confirm dialog state local.

**Component spec:** `StatCards`, `ContractTable` (`rows`, `sort`, `order`), `SortHeader`, `StatusBadge` (`uploaded` grey, `processing` primary, `completed` success, `error` danger), `EmptyState` ("No contracts reviewed yet — upload your first contract to begin" + CTA), `DeleteContractDialog`.

**Design:** table on white card, `grey-100` row dividers, row hover `grey-25`; sticky header on scroll; mobile: stacked cards.

**Edge cases:** 0 contracts (empty state); processing contracts stuck > 5 min (shown as "Stuck — retry" using `updated_at`); invalid sort param (fallback default); long names truncated with title tooltip; large lists paginated; delete while viewing.

---

## F9 — Feedback (US-010, FR-12)

**User flow:** results page widget "Were the extracted terms accurate?" 👍/👎 → optional comment textarea (≤ 1,000 chars) → Submit → "Thanks for your feedback". Existing feedback prefilled; user can change it.

**DB schema:** `user_feedback` (unique `user_id, contract_id`).

**DB tasks:** UPSERT on `(user_id, contract_id)`.

**API routes:** `POST /api/feedback` `{ contract_id: uuid, rating: 'up'|'down', comment?: string }`; verifies the contract belongs to the user.

**State management:** local `{ rating, comment, status }`; initial values from server.

**Component spec:** `FeedbackWidget` (`contractId`, `initial?`) using `ThumbsUp`/`ThumbsDown` toggle buttons with `aria-pressed`.

**Design:** toggle buttons `grey-50` default, selected `primary-50` with `primary-500` border; success message `success-700`.

**Edge cases:** rating missing; comment only (blocked, rating required); resubmission updates; contract not completed (widget hidden); network error retained draft.

---

## F10 — Export (US-011, P2)

**User flow:** "Export" menu on the terms panel → CSV or PDF → file downloads (≤ 5 s).

**DB schema:** reads `contracts`, `key_terms`.

**DB tasks:** SELECT terms for contract (RLS).

**API routes:** `GET /api/contracts/[id]/export?format=csv|pdf`. CSV columns: `term_name,value,page_number,confidence_score,source_sentence,edited`; fields escaped, and cells starting with `=`, `+`, `-`, `@` are prefixed with `'` (CSV injection). PDF: a simple report (contract name, type, terms table, disclaimer) generated server-side with the `pdf-lib` dependency. Headers `Content-Disposition: attachment`, filename sanitised.

**State management:** `exporting: 'csv'|'pdf'|null`.

**Component spec:** `ExportMenu` (`contractId`, `disabled`) using anchor downloads (no JS blob).

**Design:** secondary button with `Download` icon; menu items keyboard navigable.

**Edge cases:** no terms (disabled); special characters/newlines in values; very long values (wrapped in PDF); unsupported format (400); unicode in PDF (use embedded standard font with fallback replacing unsupported glyphs).

---

## F11 — Delete Contract and Data Retention (FR-13, PRD §5)

**User flow:** dashboard row/results page "Delete" → confirm dialog naming the contract and stating it cannot be undone → delete → toast → list refreshes.

**DB schema:** cascade from `contracts` to `key_terms`, `custom_key_terms`, `chat_sessions`, `chat_messages`, `user_feedback`.

**DB tasks:** delete Storage object first (best effort, ownership verified), then `DELETE FROM contracts WHERE id = $1` (RLS). Retention: `last_accessed_at` updated on view; a scheduled job (Phase 3, Supabase `pg_cron` or external) deletes Storage objects and sets `file_path = null` for contracts idle > 90 days (documented, not built in MVP).

**API routes:** `DELETE /api/contracts/[id]`.

**State management:** dialog `open`, `deleting`, `error`.

**Component spec:** `DeleteContractDialog` (`contract`, `onDeleted`) using a focus-trapped dialog, destructive button `danger-500`.

**Design:** dialog on `grey-900/50` overlay, `danger` button, cancel as secondary.

**Edge cases:** Storage delete fails (still delete row, log orphan); contract already deleted (404 treated as success in UI); delete during processing (allowed; in-flight handler's later writes fail silently on missing row); user presses Esc/cancel; deleting the last contract returns to empty state.

---

## Cross-Cutting Concerns

### X1 — Security and RLS
- RLS on every table (`user_id = auth.uid()`), `rate_limit_events` without user policies; Storage policies on first path segment.
- `SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY` only in server modules (`lib/supabase/admin.ts`, `lib/ai/openai.ts`) that import `server-only`; never exposed via `NEXT_PUBLIC_`.
- Input validation with Zod everywhere; UUID params validated; file magic-byte check; sanitised filenames; same-origin `next` redirect check; CSV formula escaping.
- Headers in `next.config.mjs`: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, CSP allowing Supabase and the PDF.js worker.
- Stage 5 (`/security-foundation`) adds `docs/security/security-plan.md`, `supabase/rls-policies.sql`, `lib/security/*`.

### X2 — Rate limiting
`lib/security/rate-limit.ts#checkRateLimit(userId, action)`: count events in the last hour via the admin client; if over limit return `RATE_LIMITED` (429) with `retry_after`; insert event after the check passes. Limits: upload 10, process 10, chat 60 per hour.

### X3 — Error handling and observability
Central `apiError`; `console.error` of server errors with request id and no user content; client `ErrorBoundary` (`error.tsx`) per route group; toast for non-blocking errors. OpenAI token usage logged per call for cost monitoring.

### X4 — Compliance UI
Disclaimer on every results page; "Powered by OpenAI GPT-4o" in the footer; privacy note on upload ("Your contract text is processed by OpenAI and is not used for training"); delete control for user data.

### X5 — Performance
Server-side text storage avoids re-parsing; terms selected with explicit columns; dashboard query indexed; PDF.js pages rendered lazily; `maxDuration = 60` on process route; contract text never sent to the browser unless the text-viewer fallback is needed.

### X6 — Accessibility (WCAG 2.1 AA)
Semantic landmarks, visible focus, keyboard parity for dropzone/editing/tabs/dialogs, colour-independent confidence indicators, `aria-live` regions for progress and chat, tooltips available on focus, minimum contrast using token pairs from `docs/design.md` (text `grey-900` on white; `grey-500` for secondary text only on white).
