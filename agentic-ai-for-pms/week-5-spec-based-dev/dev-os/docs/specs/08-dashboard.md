# Spec 08 — Dashboard and Contract History (F8: US-008, FR-10)

**Depends on:** 00-foundations, 01-auth, 02-contract-upload (`contracts`), 10 for delete action (dialog is wired when spec 10 exists; build order places 10 after 09 but the dialog import is added there).
**Covers:** HLD §5.5, §10 #4; LLD F8.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `app/(dashboard)/dashboard/page.tsx` | Server component reading `searchParams` (`sort`, `order`, `page`); renders greeting, `StatCards`, "Review a Contract" button (`/dashboard/upload`), `ContractTable` or `EmptyState` |
| `app/(dashboard)/dashboard/loading.tsx` | Skeleton cards and rows |
| `app/api/contracts/route.ts` (`GET` added to the file from spec 02) | JSON list for clients |
| `lib/contracts/list.ts` | `listContracts(supabase, { sort, order, page })` → `{ contracts: ContractSummary[], stats: { total, nda, msa }, page, pageSize, totalPages }` |
| `components/shared/StatCards.tsx` | Total, NDA count, MSA count |
| `components/shared/ContractTable.tsx` | Columns name, type, status, pages, date; row opens by `href`; mobile: stacked cards |
| `components/shared/SortHeader.tsx` | Link-based sort toggle updating `?sort=&order=` with `aria-sort` |
| `components/shared/StatusBadge.tsx` | `uploaded` grey, `processing` primary, `completed` success, `error` danger |

## Data rules
- `listQuerySchema`: `sort ∈ {created_at, name, contract_type, status}` (default `created_at`), `order ∈ {asc, desc}` (default `desc`), `page ≥ 1` (default 1); page size 50. Invalid values fall back to defaults (page) or 400 on the API route.
- Select only `id, name, contract_type, status, page_count, created_at` (never `contract_text`).
- Stats via head-count queries or `count: 'exact'` grouped by `contract_type` over the user's contracts (RLS-scoped).
- Row link: `completed` → `/dashboard/contracts/{id}`; `uploaded` → `/dashboard/upload?contract={id}`; `processing` → results page (shows progress); `error` → results page (retry card).
- A contract `processing` with `updated_at` older than 5 minutes shows a "Stuck — retry" label linking to the results page.

## API contract — `GET /api/contracts`
Query `sort`, `order`, `page` → `200 { contracts, stats, page, pageSize, totalPages }`; 400 on invalid values; 401 unauthenticated.

## UI states
Loading (skeleton), empty ("No contracts reviewed yet — upload your first contract to begin" + "Review a Contract" button), error (`ErrorState` with retry), populated. Sorting is URL-driven so it is shareable and server-rendered.

## Edge cases
- Invalid sort/order values on the page fall back to defaults silently.
- Long names truncated with `title` tooltip.
- Page beyond last page → redirect to last page.
- Contract deleted elsewhere → disappears on next load.
- New user with email unconfirmed cannot reach the page (middleware).

## Acceptance criteria
1. New user sees the exact empty-state text and a prominent "Review a Contract" button.
2. After one NDA and two MSA uploads, stats read total 3, NDA 1, MSA 2.
3. Clicking each sortable header toggles ascending/descending and updates the URL; `aria-sort` reflects it.
4. Clicking a completed row opens its results page.
5. User A never sees User B's rows (verified with two accounts).
6. List query payload contains no `contract_text`.
