# Spec 05 — Results Page (F5: US-003, US-004, US-006, FR-04, FR-06, FR-07, FR-11)

**Depends on:** 00-foundations, 02, 04; PDF.js (`pdfjs-dist`).
**Covers:** HLD §5.9–5.10, §6; LLD F5.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `lib/contracts/queries.ts` | `getContractWithTerms(supabase, id)` → `{ contract (no contract_text unless file_path is null), terms, signedUrl \| null, feedback \| null }`; updates `last_accessed_at`; creates signed URL with `createSignedUrl(file_path, 3600)` (errors → null) |
| `app/api/contracts/[id]/route.ts` | `GET` (same payload as the query; 404 if not found) — `DELETE` in spec 10 |
| `app/(dashboard)/dashboard/contracts/[id]/page.tsx` | Server component: loads data, renders `ResultsLayout`; `notFound()` if absent |
| `app/(dashboard)/dashboard/contracts/[id]/loading.tsx`, `error.tsx` | Skeleton and error boundary |
| `components/shared/ResultsLayout.tsx` | Client: holds `targetPage`, `activeTab` (`terms`\|`chat`), `terms`; two panels at `lg+`, tabs (Document / Terms / Chat) below |
| `components/shared/KeyTermsPanel.tsx` | Header with counts, low-confidence summary, list of `TermRow`, `FeedbackWidget` slot, `ExportMenu` slot |
| `components/shared/TermRow.tsx` | Name, value (`InlineEdit` slot from spec 06), `PageLink`, `ConfidenceBadge`, `WhyDisclosure`, `EditedBadge` slot, "Custom" badge |
| `components/shared/ConfidenceBadge.tsx` | Props `{ score }`; high/medium/low per `confidenceLevel`; low shows `AlertTriangle` icon + "Low confidence" label with tooltip "Low confidence — we recommend verifying this in the document directly." (focusable, non-dismissible) |
| `components/shared/PdfViewer.tsx` | Props `{ url, targetPage, onError }`; `pdfjs-dist` with worker via `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)`; lazy page rendering with `IntersectionObserver`; zoom 50–200%; smooth scroll to `targetPage` |
| `components/shared/TextViewer.tsx` | Props `{ contractText, targetPage }`; uses `splitPages`; each page `<section id="page-N" aria-label="Page N">`; scroll + 2 s highlight ring on target |
| `components/shared/DocumentPane.tsx` | Chooses `PdfViewer` when `signedUrl`, else `TextViewer`; on `PdfViewer` error switches to `TextViewer` with notice "PDF preview unavailable — showing extracted text." |
| `components/shared/ProcessingNotice.tsx` | For `uploaded` / `processing` / `error` statuses |
| `components/shared/Disclaimer.tsx` | "This is an AI-assisted review tool, not legal advice. Always verify critical terms with a qualified lawyer." (always rendered on results page) |

`next.config.mjs` CSP/webpack must allow the PDF.js worker; add `canvas: false` alias if the bundler requires it.

## Behaviour
- Terms listed ordered standard first then custom; low-confidence (< 50) terms are never hidden; selecting a low-confidence term's warning or page link sets `targetPage` (highlights nearest page).
- Clicking a page badge sets `targetPage`; both viewers react to prop changes.
- "Why?" expands the verbatim `source_sentence`; if null shows "No source sentence was returned for this term."
- Status handling: `completed` → full view; `processing` → `ProcessingNotice` that calls `router.refresh()` every 3 s up to 60 s then shows "Still working — refresh to check again"; `error` → retry card (calls `POST …/process` with the stored custom terms from `custom_key_terms`); `uploaded` → link to `/dashboard/upload?contract={id}` to continue preview/processing (the upload page loads that contract instead of uploading).
- Re-process action (secondary menu): confirm dialog "Re-processing replaces all terms, including your edits."
- Footer attribution "Powered by OpenAI GPT-4o" comes from `AppShell`.

## UI states
Loading skeleton (`loading.tsx`); empty terms ("No key terms were extracted for this contract." + re-process); error boundary; viewer fallback notice; responsive tabs; every interactive element keyboard operable; `aria-live` announcement "Showing page N" on navigation.

## Edge cases
- Contract of another user → 404 page (RLS returns no row).
- `file_path` set but object missing/expired → PdfViewer `onError` → text viewer.
- `page_number` null → page badge disabled with text "Page n/a".
- Very long values/sentences wrap; sentences > 300 chars truncated with "Show more".
- Zero-term completed contract; 50+ terms (list scrolls independently).
- Text viewer needs `contract_text`, so the query includes it only when `file_path` is null or when PdfViewer fails (client then fetches `GET /api/contracts/[id]?include=text`; this variant is allowed only on that route and validated by Zod).

## Acceptance criteria
1. Completed contract renders both panels with every term showing name, value, page, confidence (colour + icon + text) and a working "Why?".
2. A term with confidence 35 shows the warning icon and tooltip text exactly as specified and is visible, not hidden.
3. Clicking "Page 3" scrolls the viewer to page 3 in both PDF and text modes.
4. With Storage unavailable the text viewer renders all pages with labelled sections and the same navigation.
5. The disclaimer is visible on the page at all breakpoints.
6. Accessing another user's contract id returns the 404 page.
