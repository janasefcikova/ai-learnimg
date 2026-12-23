# Spec 02 — PDF Upload and Text Extraction (F2: US-002, FR-02, FR-03)

**Depends on:** 00-foundations, 01-auth, `contracts` table and `contracts` Storage bucket from `supabase-schema.sql`, `rate_limit_events`.
**Covers:** HLD §3.3, §5.6, §10 #5; LLD F2.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `lib/pdf/parse.ts` | `parsePdf(buffer: Buffer): Promise<{ text: string; pageCount: number; wordCount: number }>` — `import pdf from 'pdf-parse/lib/pdf-parse.js'`; custom `pagerender` collects each page's text so the final text is `[PAGE 1]\n…\n\n[PAGE 2]\n…`; strips `\u0000` and collapses 3+ newlines |
| `lib/pdf/tokens.ts` | `estimateTokens(text) = Math.ceil(text.length / 4)` |
| `lib/security/rate-limit.ts` | `checkRateLimit(userId, action: 'upload'\|'process'\|'chat')` using `createAdminClient()`; limits per hour: upload 10, process 10, chat 60; returns `{ ok: true }` or `{ ok: false, retryAfterSeconds }`; inserts the event when allowed |
| `lib/contracts/filename.ts` | `sanitiseFilename(name)` — drop path separators, keep `[A-Za-z0-9._ -]`, collapse spaces, truncate to 100 chars, ensure `.pdf` suffix |
| `app/api/contracts/route.ts` | `POST` (this spec); `GET` is specified in 08-dashboard |
| `app/(dashboard)/dashboard/upload/page.tsx` | Upload screen (client logic in hook) |
| `components/shared/ContractTypeSelect.tsx` | Labelled `<select>` NDA/MSA, required |
| `components/shared/FileDropzone.tsx` | Drag/drop + click/keyboard file picker, accepts `.pdf`, shows limits text "PDF, up to 10 MB and 20 pages" |
| `components/shared/UploadStatus.tsx` | `aria-live="polite"` status line + error |
| `lib/hooks/useUpload.ts` | `{ file, contractType, phase: 'idle'\|'uploading'\|'ready'\|'error', contract, error, upload() }` |

`next.config.mjs` must include `experimental: { serverComponentsExternalPackages: ['pdf-parse'] }`; route exports `export const runtime = 'nodejs'` and `export const maxDuration = 60`.

## API contract — `POST /api/contracts` (multipart/form-data)
Fields: `file` (File), `contract_type` (`NDA`|`MSA`).
Processing order (each failure returns immediately, no row written):
1. `requireUser()` → 401.
2. `checkRateLimit(user.id,'upload')` → 429 `RATE_LIMITED` with `message` including minutes to wait.
3. Validate `contract_type` (Zod) → 400.
4. `file` present, `size > 0`, `type === 'application/pdf'` or `.pdf` name, first 5 bytes `%PDF-` → else 400 `INVALID_FILE`.
5. `size ≤ 10_485_760` → else 413 `FILE_TOO_LARGE` "PDF must be 10 MB or smaller."
6. `parsePdf` — throws → 400 `INVALID_FILE` "We couldn't read this PDF. It may be corrupted or password-protected."
7. `pageCount ≤ 20` → else 422 `TOO_MANY_PAGES` "PDFs are limited to 20 pages."
8. `wordCount ≥ 100` → else 422 `SCANNED_PDF` "Scanned PDFs are not supported yet."
9. `estimateTokens ≤ 15000` → else 422 `CONTRACT_TOO_LONG` "This contract is too long for now. Contracts up to about 15,000 tokens are supported."
10. Insert `contracts` row: `{ user_id, name: sanitised filename, contract_type, file_size_bytes, page_count, contract_text, token_estimate, status:'uploaded' }`.
11. Storage upload (try/catch) to `contracts` bucket path `${user.id}/${contract.id}/${sanitisedName}` with `contentType: 'application/pdf'`; on success update `contracts.file_path` to that path; on failure log and leave null.
12. Respond `201 { id, name, contract_type, page_count, status: 'uploaded', has_file: boolean }`.

## UI behaviour (`/dashboard/upload`)
- If the URL has `?contract={id}` (resuming an `uploaded` contract from the dashboard), the page loads it via `GET /api/contracts/[id]`, skips the dropzone and goes straight to the preview (`phase: 'ready'`); an unknown id shows the not-found error state.
- Contract type must be chosen before the dropzone enables.
- Client pre-checks type and size and shows the same messages without a request.
- On `201` the page shows the term preview (spec 03) for the returned contract.
- States: idle (empty dropzone), uploading ("Extracting text from your PDF…", spinner), ready (file chip + preview), error (message + "Try again", file cleared).
- Privacy note under the dropzone: "Your contract text is processed by OpenAI and is not used to train models."

## Edge cases
- Renamed non-PDF → `INVALID_FILE`; zero-byte file → `INVALID_FILE`; 10 MB + 1 byte → `FILE_TOO_LARGE`.
- Password-protected or corrupt PDF → `INVALID_FILE`, no row.
- Storage bucket missing/unavailable → upload still succeeds with `has_file: false`.
- Duplicate filenames are allowed (distinct contract ids).
- Page markers must be 1-indexed and contiguous; blank pages still emit a marker.
- Navigating away mid-upload: request completes; contract appears in dashboard as `uploaded`.

## Acceptance criteria
1. A 5-page text PDF returns 201 with `page_count: 5` and `contracts.contract_text` containing `[PAGE 1]` … `[PAGE 5]`.
2. A scanned/image PDF returns 422 `SCANNED_PDF`; a 21-page PDF returns 422 `TOO_MANY_PAGES`; an 11 MB file returns 413.
3. With the Storage bucket removed, upload still returns 201 with `has_file:false` and `file_path` null.
4. No `contract_text` is read from Storage at any point; no PDF bytes are stored in the database.
5. The 11th upload within an hour returns 429 `RATE_LIMITED`.
6. Another user cannot select the inserted contract row (RLS).
