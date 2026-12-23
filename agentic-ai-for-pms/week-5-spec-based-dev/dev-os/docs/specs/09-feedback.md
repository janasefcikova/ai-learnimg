# Spec 09 — Feedback (F9: US-010, FR-12)

**Depends on:** 05-results-page; `user_feedback` table (unique `user_id, contract_id`).
**Covers:** HLD §5.13, §10 #13; LLD F9.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `app/api/feedback/route.ts` | `POST` upsert |
| `components/shared/FeedbackWidget.tsx` | Props `{ contractId, initial: { rating, comment } \| null }`; question "Were the extracted terms accurate?"; `ThumbsUp`/`ThumbsDown` toggle buttons with `aria-pressed`; optional `Textarea` (≤ 1000, counter); Submit; success text "Thanks for your feedback" |

The widget renders at the bottom of `KeyTermsPanel` only when the contract status is `completed`. `getContractWithTerms` (spec 05) returns the user's existing feedback row.

## API contract — `POST /api/feedback`
Body `{ contract_id: uuid, rating: 'up' | 'down', comment?: string (trimmed, ≤ 1000) }`. Steps: `requireUser` → validate → confirm the contract is visible (404 `NOT_FOUND` otherwise) → upsert on `(user_id, contract_id)` with `{ rating, comment: comment || null }` → `200 { ok: true }`.

## UI states
Idle (no rating), selected, submitting (disabled), success (message, widget stays editable), error (inline "Couldn't send feedback. Try again." keeping the draft).

## Edge cases
- Comment without rating → submit disabled.
- Resubmission updates the same row (no duplicates).
- Changing rating from up to down keeps/clears comment per the current textarea.
- Another user's contract id → 404.
- Whitespace-only comment stored as null.

## Acceptance criteria
1. Thumbs-up with comment creates one `user_feedback` row with correct `user_id`, `contract_id`, `rating`, `comment`.
2. Submitting again updates that row; row count stays 1.
3. Feedback for another user's contract returns 404.
4. Comment over 1000 characters returns 400.
5. Buttons are keyboard operable and expose pressed state to assistive tech.
