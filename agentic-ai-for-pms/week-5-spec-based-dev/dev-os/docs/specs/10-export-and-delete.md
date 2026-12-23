# Spec 10 — Export, Delete and Data Retention (F10, F11: US-011, FR-13)

**Depends on:** 05-results-page, 08-dashboard; `pdf-lib` dependency; tables with `on delete cascade`.
**Covers:** HLD §5.14–5.15, §10 #7, #14; LLD F10, F11.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `app/api/contracts/[id]/export/route.ts` | `GET ?format=csv\|pdf` |
| `lib/export/csv.ts` | `termsToCsv(terms)` — header `term_name,value,page_number,confidence_score,source_sentence,edited`; RFC 4180 quoting; cells beginning `=`, `+`, `-`, `@`, tab or CR are prefixed with `'` |
| `lib/export/pdf.ts` | `termsToPdf({ contractName, contractType, terms })` with `pdf-lib`: title, date, table (term, value, page, confidence), wrapped text, disclaimer line; non-Latin glyphs replaced with `?` |
| `components/shared/ExportMenu.tsx` | Button "Export" with menu items CSV / PDF as `<a href="/api/contracts/{id}/export?format=…" download>`; disabled when no terms |
| `app/api/contracts/[id]/route.ts` (`DELETE` added to file from spec 05) | Delete |
| `components/shared/DeleteContractDialog.tsx` | Props `{ contract, open, onClose, onDeleted }`; text "Delete {name}? This permanently removes the contract, its key terms, chat history and feedback. This cannot be undone."; destructive confirm button; focus trapped; used from `ContractTable` row menu and results page header |

## API contracts
**`GET /api/contracts/[id]/export?format=csv|pdf`** — `exportQuerySchema` (`format` required). `requireUser` → load contract and terms (RLS; 404) → build file → `200` with `Content-Type` (`text/csv; charset=utf-8` or `application/pdf`), `Content-Disposition: attachment; filename="{sanitised-name}-key-terms.{ext}"`, `Cache-Control: no-store`. 400 on bad format; 409 if no terms exist. Target ≤ 5 s.
**`DELETE /api/contracts/[id]`** — `requireUser` → load contract (404) → if `file_path`, `supabase.storage.from('contracts').remove([file_path])` (failure logged, does not block) → `delete from contracts where id = $1` (cascade removes terms, custom terms, chat session/messages, feedback) → `200 { ok: true }`.

## UI behaviour
Export appears in the `KeyTermsPanel` header. Delete: confirm → button loading → toast "Contract deleted" → on dashboard call `router.refresh()`, on results page `router.push('/dashboard')`. A 404 on delete is treated as success.

## Data retention
- `contracts.last_accessed_at` is updated whenever the results page loads (spec 05).
- Retention job (post-MVP, documented only): delete Storage objects and set `file_path = null` for contracts with `last_accessed_at` older than 90 days; text and terms remain until the user deletes the contract. Users can delete everything at any time via this spec.

## Edge cases
- Values containing commas, quotes, newlines, or formula prefixes are escaped correctly in CSV.
- Very long values wrap in the PDF; many terms paginate.
- Storage removal fails → row still deleted; orphan logged without content.
- Deleting during processing is allowed; later writes by the in-flight request fail without surfacing details.
- Filenames sanitised via `sanitiseFilename`.

## Acceptance criteria
1. CSV export of a completed contract opens in a spreadsheet with one row per term and a value `=1+1` rendered as text, not a formula.
2. PDF export downloads within 5 s and includes the disclaimer.
3. Export of another user's contract returns 404; `format=xml` returns 400.
4. After delete, the contract, its terms, custom terms, chat messages, feedback rows, and Storage object are gone.
5. Delete requires explicit confirmation; Esc/Cancel leaves data untouched.
6. Deleting the last contract returns the dashboard to the empty state.
