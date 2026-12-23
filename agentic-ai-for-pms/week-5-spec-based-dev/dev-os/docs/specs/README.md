# ContractIQ — Implementation Specs

Generated from `docs/engineering/hld.md` and `docs/engineering/lld.md` (Stage 2). Build in this order; each spec lists its dependencies. All paths are relative to `contractiq/` (no `src/`; `@/*` maps to the `contractiq/` root).

| # | Spec | Covers | Depends on |
|---|---|---|---|
| — | [supabase-schema.sql](supabase-schema.sql) | Tables, indexes, triggers, RLS, private 10 MB Storage bucket + policies, `rate_limit_events` | — |
| — | [../../contractiq/.env.local.example](../../contractiq/.env.local.example) | Canonical environment variables | — |
| 00 | [00-foundations.md](00-foundations.md) | Types, API/validation utilities, UI primitives, AppShell, error pages | schema, frontend-setup |
| 01 | [01-auth.md](01-auth.md) | Signup, login, logout, callback, route protection, landing page (US-001) | 00 |
| 02 | [02-contract-upload.md](02-contract-upload.md) | PDF upload, one-time text extraction, rate limiting (US-002) | 00, 01 |
| 03 | [03-custom-terms-preview.md](03-custom-terms-preview.md) | Term preview, up to 5 custom terms (US-005) | 02 |
| 04 | [04-ai-extraction.md](04-ai-extraction.md) | GPT-4o extraction, confidence, page and source attribution (US-003, US-004) | 02, 03 |
| 05 | [05-results-page.md](05-results-page.md) | Key-terms panel, PDF/text viewers, warnings, disclaimer (US-006) | 04 |
| 06 | [06-term-editing.md](06-term-editing.md) | Inline edit with Edited badge (US-009) | 05 |
| 07 | [07-contract-chat.md](07-contract-chat.md) | Grounded chat with persistent history (US-007, US-012) | 04, 05 |
| 08 | [08-dashboard.md](08-dashboard.md) | Stats and sortable contract history (US-008) | 02 |
| 09 | [09-feedback.md](09-feedback.md) | Thumbs and comment (US-010) | 05 |
| 10 | [10-export-and-delete.md](10-export-and-delete.md) | CSV/PDF export, delete, retention (US-011) | 05, 08 |

## Cross-spec decisions
- `MAX_CHAT_HISTORY` defaults to 200 (PRD §7, HLD §9); the skill's example value of 100 is overridden.
- The upload page also accepts `?contract={id}` to resume the preview/processing step for an existing `uploaded` contract (spec 02 loads it via `GET /api/contracts/[id]`).
- `GET /api/contracts/[id]?include=text` returns `contract_text` only for the text-viewer fallback.
- Stage 5 (`/security-foundation`) later adds `lib/security/*` beyond `rate-limit.ts`, `supabase/rls-policies.sql`, and `docs/security/security-plan.md`.
