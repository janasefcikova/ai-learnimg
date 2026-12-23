# Spec 06 — Inline Term Editing (F6: US-009)

**Depends on:** 05-results-page; `key_terms` columns `value`, `is_edited`, `original_value`.
**Covers:** HLD §5.11, §10 #10; LLD F6.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `app/api/terms/[id]/route.ts` | `PATCH` |
| `components/shared/InlineEdit.tsx` | Props `{ termName, value, onSave(newValue): Promise<void>, disabled? }`; display mode with pencil button (`aria-label="Edit value for {termName}"`); edit mode with `Textarea`, Save/Cancel; Enter saves (Shift+Enter newline), Esc cancels |
| `components/shared/EditedBadge.tsx` | "Edited" badge with tooltip "Edited by you. Original AI value: {original_value}" |

`TermRow` (spec 05) wires `InlineEdit` and `EditedBadge`; `ResultsLayout` owns `terms` and exposes `updateTerm(id, patch)`.

## API contract — `PATCH /api/terms/[id]`
Body `{ value: string }` — trimmed, 1–2000 chars. Steps: `requireUser` → validate id/body → select the term (`id`, `user_id = user.id`; 404 if none) → `original_value = term.original_value ?? term.value` → update `{ value, is_edited: true, original_value }` → `200 { term: KeyTerm }`. If the new value equals the current value, return 200 without writing. Target ≤ 2 s.
Errors: 400 `VALIDATION_ERROR`, 401, 404 `NOT_FOUND`.

## UI states
Display, editing, saving (controls disabled, spinner), error (value reverts, toast "Couldn't save your change. Try again."), saved (badge appears).

## Edge cases
- Empty/whitespace-only value blocked with inline message; unchanged value closes editor without a request.
- Editing "Not found in document" terms allowed; `original_value` keeps "Not found in document".
- Two tabs editing the same term: last write wins; `original_value` is never overwritten after the first edit.
- 401 during save → redirect to `/login`.
- Re-processing the contract deletes edits (confirmed in spec 05).
- Edits do not change `confidence_score` or `page_number`.

## Acceptance criteria
1. Editing a value saves and shows the "Edited" badge within 2 s; reload preserves it.
2. A second edit keeps the first AI value in `original_value` (verified in DB).
3. PATCH on another user's term id returns 404 and changes nothing.
4. A 2001-character value returns 400.
5. The editor is fully operable by keyboard.
