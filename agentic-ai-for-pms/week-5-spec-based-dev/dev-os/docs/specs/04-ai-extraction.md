# Spec 04 — AI Key-Term Extraction (F4: US-003, US-004, FR-04, FR-05)

**Depends on:** 00-foundations, 02-contract-upload, 03-custom-terms-preview; tables `contracts`, `key_terms`, `custom_key_terms`; env `OPENAI_API_KEY`.
**Covers:** HLD §9, §10 #8–9; LLD F4.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `lib/ai/openai.ts` | `import 'server-only'`; `getOpenAI()` singleton using `OPENAI_API_KEY` (throws naming the variable if missing); `callWithRetry(fn)` — 3 attempts, backoff 1 s/2 s/4 s on 429/5xx/timeout; per-call timeout 20 s |
| `lib/ai/prompts.ts` | `PROMPT_VERSION = '1.0'`; `buildExtractionMessages({ contractType, contractText, terms })`; `buildChatSystemPrompt(mode)` (spec 07); few-shot examples (3 NDA, 3 MSA) as JSON in the system prompt |
| `lib/ai/extract.ts` | `extractKeyTerms({ contractType, contractText, pageCount, customTerms })` → `ExtractedTerm[]` |
| `app/api/contracts/[id]/process/route.ts` | `POST` (`runtime='nodejs'`, `maxDuration = 60`) |
| `app/api/contracts/[id]/terms/route.ts` | `GET` terms |
| `components/shared/ProcessProgress.tsx` | Steps: Extracting text ✓ → Analysing with AI → Compiling results (`aria-live="polite"`) |
| `components/shared/ProcessError.tsx` | Message + "Try again" |
| `lib/hooks/useProcess.ts` | `{ phase: 'idle'\|'analysing'\|'compiling'\|'done'\|'error', error, run(customTerms) }` |

## Model call
`model: 'gpt-4o'`, `temperature: 0.1`, `max_tokens: 2000`, `response_format: { type: 'json_object' }`, `user:` set to a SHA-256 hash of the user id. Output schema (Zod):
```
{ "terms": [ { "term_name": string, "value": string, "page_number": integer|null,
               "confidence_score": number (0–1), "source_sentence": string } ] }
```
System prompt rules: use only the supplied text; return exactly one object per requested term, using the requested `term_name`; if a term is absent set `value` to "Not found in document", `confidence_score` 0, `page_number` null, `source_sentence` ""; `source_sentence` must be copied verbatim; page numbers come from the nearest preceding `[PAGE N]` marker.
On JSON/Zod failure: one retry appending a user message "Your previous response was not valid JSON. Return only the JSON object, no explanation."; second failure → `EXTRACTION_FAILED`.

## Post-processing (deterministic, in `extract.ts`)
1. Keep only requested terms (case-insensitive name match); add "Not found in document" rows (confidence 0) for any missing.
2. `confidence_score = round(clamp(score, 0, 1) * 100, 2)`.
3. `page_number` outside `1..pageCount` → null.
4. If `source_sentence` is empty (and value is not "Not found…") or is not a substring of `contract_text` after normalising whitespace and case → cap confidence at 40.
5. `is_custom = true` for custom term names; `value` trimmed to 2000 chars.

## API contract — `POST /api/contracts/[id]/process`
Body `{ custom_terms?: string[] }` (default `[]`, validated by spec 03 rules, max 5).
Steps: `requireUser` → validate id/body → load contract (RLS; 404 if absent) → `contract.status === 'processing'` → 409 `CONFLICT` → `checkRateLimit('process')` → set `status='processing'`, clear `error_message` → replace `custom_key_terms` (delete + insert, `user_id` set) → `extractKeyTerms` → delete existing `key_terms` for the contract → insert new terms (`user_id`, `contract_id`) → update `status='completed'`, `processed_at=now()` → `200 { status: 'completed', terms: KeyTerm[] }`.
Failure path: `status='error'`, `error_message` = user-safe message; respond 502 `AI_UNAVAILABLE` ("The AI service is unavailable. Try again in a few minutes.") or 422 `EXTRACTION_FAILED` ("We couldn't read the AI response. Please try again."). Contract text is never logged; token `usage` is logged (`prompt_tokens`, `completion_tokens`, contract id).
**`GET /api/contracts/[id]/terms`** → `200 { terms: KeyTerm[] }` ordered by `is_custom`, `term_name`; 404 if contract not visible.

## UI behaviour
`/dashboard/upload` after "Process Contract": `ProcessProgress` (analysing → compiling), then `router.push('/dashboard/contracts/{id}')`. On error show `ProcessError`; "Try again" re-runs `run()` with the same custom terms and no re-upload.

## Edge cases
- OpenAI 429/5xx/timeout → backoff, then `AI_UNAVAILABLE`; status `error`; retryable.
- Model returns fewer/extra terms → normalised as in post-processing.
- Concurrent request → 409; stale `processing` (> 5 min since `updated_at`) may be re-run.
- Re-processing a completed contract replaces terms and discards edits (the UI confirms first, spec 05).
- Contract deleted mid-run → writes fail; route returns 404/500 without leaking details.
- Non-NDA/MSA document → low confidences surface as warnings; no special failure.

## Acceptance criteria
1. A text-layer NDA returns ≥ 8 of 10 standard terms with non-"Not found" values in a manual test, each with page, confidence 0–100 and source sentence.
2. Request with 6 custom terms → 400; with 2 custom terms → results include both with `is_custom: true`.
3. Fabricated `source_sentence` (not in text) yields confidence ≤ 40.
4. Simulated OpenAI outage → contract `status='error'`, response 502 envelope, and a second call succeeds without re-upload once the service returns.
5. `OPENAI_API_KEY` appears in no client bundle or API response.
6. Typical 20-page contract completes in ≤ 30 s P95 (measured manually).
