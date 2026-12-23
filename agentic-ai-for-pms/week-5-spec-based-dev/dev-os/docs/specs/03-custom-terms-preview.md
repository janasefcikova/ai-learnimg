# Spec 03 — Pre-Processing Preview and Custom Terms (F3: US-005, FR-05)

**Depends on:** 00-foundations (`STANDARD_TERMS`), 02-contract-upload.
**Covers:** HLD §5.7; LLD F3.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `components/shared/TermPreviewCard.tsx` | Props `{ contractType, customTerms, onAdd, onRemove, onProcess, processing, disabled }`; lists `STANDARD_TERMS[contractType]` as chips, custom chips with "Custom" badge, "+ Add Key Term" control, "Process Contract" button |
| `components/shared/TermChip.tsx` | Props `{ label, custom?, onRemove? }`; remove button `aria-label="Remove {label}"` |
| `lib/hooks/useCustomTerms.ts` | Local state `customTerms: string[]`, `draft`, `error`; `add()` validates and appends; `canAdd = customTerms.length < 5` |
| `lib/contracts/custom-terms.ts` | `normaliseTerm(s)` (trim, collapse spaces) and `validateCustomTerm(term, existing, contractType): string \| null` returning an error message or null |

No dedicated API route: custom terms are sent with the process request (spec 04) as `custom_terms: string[]` and persisted to `custom_key_terms` there.

## Validation rules (client and server share `validateCustomTerm`)
- 2–80 characters after trimming; letters/numbers/spaces and `- _ / & ( ) , . '` only.
- Case-insensitive unique among custom terms.
- Must not equal (case-insensitive) a standard term for the contract type → message "That term is already included by default."
- Maximum 5; the add control is disabled with helper text "You can add up to 5 custom terms."

## UI states
- Default: standard chips + empty custom area with hint "Looking for something specific? Add your own key term."
- Adding: inline input, Enter adds, Esc cancels, error text below input (`role="alert"`).
- Processing: chips and add control disabled; button shows spinner.
- Contract type shown read-only (fixed at upload).

## Edge cases
- Blank/duplicate/overlong/disallowed characters → inline error, nothing added.
- 6th term blocked client-side and rejected server-side in spec 04 (`VALIDATION_ERROR`).
- Page refresh loses unsaved custom terms (acceptable); previously processed contracts re-open with terms already in `key_terms`.
- Paste of multi-line text is collapsed into a single line.

## Acceptance criteria
1. NDA preview shows exactly the 10 NDA standard terms; MSA shows the 12 MSA terms.
2. Adding "Non-compete radius" shows a chip with a "Custom" badge; it can be removed.
3. Adding a sixth term is impossible (control disabled) and a hand-crafted request with 6 terms returns 400.
4. "Governing Law" cannot be added as a custom term on either type.
5. All controls reachable and operable by keyboard; errors announced via `role="alert"`.
