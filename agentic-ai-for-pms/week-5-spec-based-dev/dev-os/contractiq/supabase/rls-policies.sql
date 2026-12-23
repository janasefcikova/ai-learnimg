-- ============================================================================
-- ContractIQ — Row Level Security hardening (idempotent)
-- Optional: docs/specs/supabase-schema.sql already applies all of this.
-- Safe to paste into the Supabase SQL Editor and re-run at any time.
-- ============================================================================

-- 1. Rate limiting table (service role only; no user-facing policies) ----------
create table if not exists public.rate_limit_events (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references auth.users(id) on delete cascade,
  action     text        not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_rate_limit_events_lookup
  on public.rate_limit_events (user_id, action, created_at desc);

-- 2. Row Level Security on every table -----------------------------------------
alter table if exists public.contracts         enable row level security;
alter table if exists public.key_terms         enable row level security;
alter table if exists public.custom_key_terms  enable row level security;
alter table if exists public.chat_sessions     enable row level security;
alter table if exists public.chat_messages     enable row level security;
alter table if exists public.user_feedback     enable row level security;
alter table if exists public.rate_limit_events enable row level security;

-- Users must never be able to read or edit their own rate limit counters.
drop policy if exists "rate_limit_events_no_user_access" on public.rate_limit_events;
revoke all on public.rate_limit_events from anon, authenticated;

-- 3. Private storage bucket (10 MB, PDF only) ----------------------------------
update storage.buckets
   set public = false,
       file_size_limit = 10485760,
       allowed_mime_types = array['application/pdf']
 where id = 'contracts';

-- 4. Verification (run manually; every row should show rowsecurity = true) -----
-- select tablename, rowsecurity from pg_tables
--  where schemaname = 'public'
--    and tablename in ('contracts','key_terms','custom_key_terms','chat_sessions','chat_messages','user_feedback','rate_limit_events');
