# Spec 01 — Authentication (F1: US-001, FR-01)

**Depends on:** 00-foundations; Supabase Email provider enabled.
**Covers:** HLD §5.1–5.4, §10 #1–3; LLD F1.

## Supabase configuration (manual, documented in README after build)
- Auth → Providers: Email enabled (confirmation on or off; both flows supported).
- Auth → URL Configuration: Site URL = deployed/local origin; Redirect URLs include `{origin}/auth/callback`.

## Files to create under `contractiq/`
| File | Purpose |
|---|---|
| `app/(auth)/layout.tsx` | Centred card layout on `grey-25` |
| `app/(auth)/login/page.tsx` | Renders `AuthForm mode="login"`; reads `?error=` and `?next=` |
| `app/(auth)/signup/page.tsx` | Renders `AuthForm mode="signup"` |
| `components/shared/AuthForm.tsx` | Client component: email, password (+ confirm on signup), submit, inline `role="alert"` error |
| `components/shared/CheckEmailNotice.tsx` | "Check your email" state with address and "Resend" (calls `supabase.auth.resend({ type: 'signup', email })`), 60 s cooldown |
| `components/shared/UserMenu.tsx` | Shows email; "Sign out" button → `POST /api/auth/logout` then `router.push('/login')` |
| `app/api/auth/login/route.ts` | Login |
| `app/api/auth/logout/route.ts` | Logout |
| `app/auth/callback/route.ts` | Code exchange |
| `app/page.tsx` | Landing page: value prop, "Sign In" and "Get Started Free" CTAs, not-legal-advice note (static) |

`middleware.ts` (from frontend-setup) must: call `updateSession()`; redirect unauthenticated requests for `/dashboard*` to `/login?next=<path>`; return 401 JSON for unauthenticated `/api/*` except `/api/auth/*`; redirect authenticated users from `/login` and `/signup` to `/dashboard`; skip static assets.

## API contracts
**`POST /api/auth/login`** — body `{ email: string(email), password: string(8–128) }` → `200 { user: { id, email } }` with session cookies set. Errors: 400 `VALIDATION_ERROR`; 401 `INVALID_CREDENTIALS` ("Incorrect email or password."); 429 `RATE_LIMITED` if Supabase returns a rate-limit error.
**`POST /api/auth/logout`** — no body → `200 { ok: true }`; cookies cleared. Idempotent (returns 200 even if no session).
**`GET /auth/callback?code=&next=`** — `exchangeCodeForSession(code)`; success → 302 to `next` if it matches `^/(?!/)` else `/dashboard`; missing code or failure → 302 `/login?error=callback`.
**Signup** (browser client): `supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/auth/callback` } })`. If `data.session` → `router.replace('/dashboard')`; else show `CheckEmailNotice`.

## UI states
- Loading: submit button `loading`, inputs disabled.
- Error: inline message; `?error=callback` shows "That link is invalid or expired. Please sign in or request a new email."
- Empty: n/a. Confirm-email: `CheckEmailNotice`.
- Validation (client mirrors Zod): email format, password ≥ 8, confirm matches.

## Edge cases
- Wrong password and unknown email return the same message (no enumeration).
- Signup with an existing email while confirmation is on returns an obfuscated user without session → show the same "Check your email" state.
- Expired session during use → API 401 → `fetchJson` redirects to `/login`.
- `next` values like `//evil.com` or `https://…` are ignored.
- Double-click submit prevented while loading.

## Acceptance criteria
1. Valid login completes in ≤ 10 s and lands on `/dashboard`.
2. Invalid credentials show "Incorrect email or password." and no stack/Supabase internals.
3. Signup with confirmation on shows the check-email state; with it off redirects to `/dashboard`.
4. `/dashboard` while logged out redirects to `/login?next=/dashboard`; `GET /api/contracts` logged out returns 401 JSON envelope.
5. Sign out clears the session and `/dashboard` is no longer accessible.
6. `/auth/callback?code=bad` redirects to `/login?error=callback`; `?next=//evil.com` is ignored.
