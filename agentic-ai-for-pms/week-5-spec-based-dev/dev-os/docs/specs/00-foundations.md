# Spec 00 — Foundations (shared types, utilities, layout)

**Depends on:** `docs/specs/supabase-schema.sql` applied; skeleton from `/frontend-setup` (Next.js 14.2, Tailwind tokens, `lib/supabase/{client,server,admin,middleware}.ts`, `middleware.ts`). Those files are reused, never recreated.
**Covers:** HLD §6, §7, §12, §13; LLD shared conventions.

## Files to create under `contractiq/`

| File | Purpose |
|---|---|
| `types/database.ts` | Row types mirroring `supabase-schema.sql`: `ContractRow`, `KeyTermRow`, `CustomKeyTermRow`, `ChatSessionRow`, `ChatMessageRow`, `UserFeedbackRow`; unions `ContractType = 'NDA'\|'MSA'`, `ContractStatus = 'uploaded'\|'processing'\|'completed'\|'error'`, `ChatRole`, `Rating` |
| `types/api.ts` | `ApiError`, `KeyTerm` (API shape = `KeyTermRow` minus `user_id`), `ContractSummary`, `ChatMessage`, request/response types for every route in HLD §10 |
| `lib/utils/api.ts` | `apiError(code, message, status)` → `NextResponse.json({ error: { code, message } }, { status })`; `requireUser()` returns `{ supabase, user }` or an `apiError` 401 `UNAUTHORIZED`; `parseJson(req, schema)` returns parsed data or `VALIDATION_ERROR` 400 |
| `lib/utils/validation.ts` | Zod schemas: `uuidSchema`, `loginSchema`, `contractTypeSchema`, `processBodySchema`, `termPatchSchema`, `chatBodySchema`, `feedbackSchema`, `listQuerySchema`, `exportQuerySchema` |
| `lib/utils/cn.ts` | `cn(...classes)` using `clsx` + `tailwind-merge` |
| `lib/utils/format.ts` | `formatDate(iso)`, `formatBytes(n)`, `confidenceLevel(score): 'high'\|'medium'\|'low'` (≥80 / 50–79 / <50) |
| `lib/contracts/terms-catalog.ts` | `STANDARD_TERMS: Record<ContractType, string[]>` — NDA: Parties, Effective Date, Confidentiality Obligations, Permitted Disclosures, Term & Duration, Governing Law, Jurisdiction, IP Ownership, Non-Solicitation, Breach & Remedy. MSA: Parties, Service Scope, Payment Terms, Invoice Schedule, Late Payment Penalty, Liability Cap, Indemnification, IP Ownership, Termination Clause, Governing Law, Dispute Resolution, Notice Period |
| `lib/contracts/text-pages.ts` | `splitPages(text): { page: number; text: string }[]` (splits on `^\[PAGE (\d+)\]$`), `getPageCount(text)` |
| `components/ui/*` | `Button` (variants primary/secondary/danger/ghost, `loading` prop), `Input`, `Textarea`, `Select`, `Badge`, `Card`, `Tooltip`, `Skeleton`, `Dialog` (focus trap, Esc), `Toast` + `useToast`, `Spinner` — all styled with semantic Tailwind tokens, no hex |
| `components/shared/AppShell.tsx` | Header (logo, nav, `UserMenu` with email + sign-out), main landmark, footer ("Powered by OpenAI GPT-4o") |
| `components/shared/EmptyState.tsx`, `ErrorState.tsx` | Reusable empty/error blocks (`title`, `description`, `action`) |
| `app/(dashboard)/layout.tsx` | Wraps children in `AppShell`; fetches user server-side |
| `app/not-found.tsx`, `app/error.tsx`, `app/(dashboard)/error.tsx` | Friendly 404 and error boundary with retry |

All server modules that use secrets start with `import 'server-only'` (`lib/supabase/admin.ts`, `lib/ai/openai.ts`).

## Conventions (binding for all specs)
- Error codes: `UNAUTHORIZED`, `VALIDATION_ERROR`, `INVALID_CREDENTIALS`, `NOT_FOUND`, `INVALID_FILE`, `FILE_TOO_LARGE`, `TOO_MANY_PAGES`, `SCANNED_PDF`, `CONTRACT_TOO_LONG`, `RATE_LIMITED`, `CONFLICT`, `AI_UNAVAILABLE`, `EXTRACTION_FAILED`, `INTERNAL_ERROR`. HTTP: 400, 401, 404, 409, 413, 422, 429, 500, 502.
- Route params and `contract_id` are validated with `uuidSchema` before any query; invalid → 400 `VALIDATION_ERROR`.
- Unexpected exceptions are caught, logged with `console.error` (no contract text), and returned as 500 `INTERNAL_ERROR` "Something went wrong. Please try again."
- Every client `fetch` to `/api/*` goes through `lib/utils/fetch-json.ts#fetchJson<T>()` which throws an `Error` carrying `code` and `message`, and redirects to `/login` on 401.
- Tailwind tokens used by components: `primary-{50..900}`, `grey-{25..900}`, `success-*`, `warning-*`, `danger-*`; no raw hex.

## Edge cases
- Missing env vars at runtime: server helpers throw a clear error naming the variable (never its value); `/api` returns 500 `INTERNAL_ERROR`.
- `requireUser()` must call `auth.getUser()` (not `getSession()`) so tokens are verified.

## Acceptance criteria
1. `npx tsc --noEmit`, `npm run lint`, `npm run build` pass with these files present.
2. `STANDARD_TERMS.NDA.length === 10` and `STANDARD_TERMS.MSA.length === 12`.
3. `splitPages('[PAGE 1]\nA\n[PAGE 2]\nB')` returns two pages numbered 1 and 2.
4. `apiError('NOT_FOUND','x',404)` produces body `{ "error": { "code": "NOT_FOUND", "message": "x" } }` with status 404.
5. No file under `components/` or `app/` contains a `#` hex colour literal.
