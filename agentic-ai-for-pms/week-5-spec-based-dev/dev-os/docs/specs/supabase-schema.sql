-- ============================================================================
-- ContractIQ — Supabase schema (single source of truth)
-- Paste into the Supabase SQL Editor and run on a fresh project. Safe to re-run.
-- Covers: extensions, tables, FKs, indexes, updated_at triggers, RLS + policies,
--         private Storage bucket (10 MB) + Storage policies, rate_limit_events.
-- ============================================================================

-- 1. Extensions --------------------------------------------------------------
create extension if not exists "pgcrypto";

-- 2. Shared trigger function: keep updated_at current -------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 3. Tables (dependency order) ------------------------------------------------

-- 3.1 contracts
create table if not exists public.contracts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 255),
  contract_type    text not null check (contract_type in ('NDA', 'MSA')),
  file_path        text,
  file_size_bytes  integer not null check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  page_count       integer not null check (page_count between 1 and 20),
  contract_text    text not null,
  token_estimate   integer not null check (token_estimate > 0 and token_estimate <= 15000),
  status           text not null default 'uploaded'
                     check (status in ('uploaded', 'processing', 'completed', 'error')),
  error_message    text,
  processed_at     timestamptz,
  last_accessed_at timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists contracts_user_created_idx on public.contracts (user_id, created_at desc);
create index if not exists contracts_user_status_idx  on public.contracts (user_id, status);

-- 3.2 key_terms
create table if not exists public.key_terms (
  id               uuid primary key default gen_random_uuid(),
  contract_id      uuid not null references public.contracts(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  term_name        text not null check (char_length(term_name) between 1 and 120),
  value            text not null check (char_length(value) between 1 and 2000),
  page_number      integer check (page_number is null or page_number between 1 and 20),
  confidence_score numeric(5,2) not null check (confidence_score between 0 and 100),
  source_sentence  text,
  is_custom        boolean not null default false,
  is_edited        boolean not null default false,
  original_value   text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (contract_id, term_name)
);

create index if not exists key_terms_contract_idx on public.key_terms (contract_id);
create index if not exists key_terms_user_idx     on public.key_terms (user_id);

-- 3.3 custom_key_terms
create table if not exists public.custom_key_terms (
  id          uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  term_name   text not null check (char_length(term_name) between 2 and 80),
  is_manual   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (contract_id, term_name)
);

create index if not exists custom_key_terms_contract_idx on public.custom_key_terms (contract_id);

-- Enforce the maximum of 5 custom terms per contract
create or replace function public.enforce_max_custom_terms()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.custom_key_terms where contract_id = new.contract_id) >= 5 then
    raise exception 'A contract can have at most 5 custom key terms';
  end if;
  return new;
end;
$$;

drop trigger if exists custom_key_terms_max_5 on public.custom_key_terms;
create trigger custom_key_terms_max_5
  before insert on public.custom_key_terms
  for each row execute function public.enforce_max_custom_terms();

-- 3.4 chat_sessions (one per contract)
create table if not exists public.chat_sessions (
  id          uuid primary key default gen_random_uuid(),
  contract_id uuid not null unique references public.contracts(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- 3.5 chat_messages
create table if not exists public.chat_messages (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references public.chat_sessions(id) on delete cascade,
  contract_id   uuid not null references public.contracts(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  role          text not null check (role in ('user', 'assistant')),
  content       text not null check (char_length(content) between 1 and 8000),
  page_citation integer check (page_citation is null or page_citation >= 1),
  created_at    timestamptz not null default now()
);

create index if not exists chat_messages_session_created_idx on public.chat_messages (session_id, created_at);

-- 3.6 user_feedback
create table if not exists public.user_feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  contract_id uuid not null references public.contracts(id) on delete cascade,
  rating      text not null check (rating in ('up', 'down')),
  comment     text check (comment is null or char_length(comment) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, contract_id)
);

-- 3.7 rate_limit_events (service role only)
create table if not exists public.rate_limit_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  action     text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_limit_events_user_action_idx
  on public.rate_limit_events (user_id, action, created_at desc);

-- 4. updated_at triggers (every table with an updated_at column) --------------
drop trigger if exists contracts_set_updated_at on public.contracts;
create trigger contracts_set_updated_at
  before update on public.contracts
  for each row execute function public.set_updated_at();

drop trigger if exists key_terms_set_updated_at on public.key_terms;
create trigger key_terms_set_updated_at
  before update on public.key_terms
  for each row execute function public.set_updated_at();

drop trigger if exists user_feedback_set_updated_at on public.user_feedback;
create trigger user_feedback_set_updated_at
  before update on public.user_feedback
  for each row execute function public.set_updated_at();

-- 5. View: user corrections for the prompt-improvement loop -------------------
create or replace view public.term_corrections
  with (security_invoker = true) as
  select id, contract_id, user_id, term_name, original_value, value as corrected_value, updated_at
  from public.key_terms
  where is_edited = true;

-- 6. Row Level Security --------------------------------------------------------
alter table public.contracts         enable row level security;
alter table public.key_terms         enable row level security;
alter table public.custom_key_terms  enable row level security;
alter table public.chat_sessions     enable row level security;
alter table public.chat_messages     enable row level security;
alter table public.user_feedback     enable row level security;
alter table public.rate_limit_events enable row level security;  -- no user policies: service role only

-- contracts
drop policy if exists "contracts_select_own" on public.contracts;
create policy "contracts_select_own" on public.contracts
  for select using (user_id = auth.uid());

drop policy if exists "contracts_insert_own" on public.contracts;
create policy "contracts_insert_own" on public.contracts
  for insert with check (user_id = auth.uid());

drop policy if exists "contracts_update_own" on public.contracts;
create policy "contracts_update_own" on public.contracts
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "contracts_delete_own" on public.contracts;
create policy "contracts_delete_own" on public.contracts
  for delete using (user_id = auth.uid());

-- key_terms
drop policy if exists "key_terms_select_own" on public.key_terms;
create policy "key_terms_select_own" on public.key_terms
  for select using (user_id = auth.uid());

drop policy if exists "key_terms_insert_own" on public.key_terms;
create policy "key_terms_insert_own" on public.key_terms
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.contracts c where c.id = contract_id and c.user_id = auth.uid())
  );

drop policy if exists "key_terms_update_own" on public.key_terms;
create policy "key_terms_update_own" on public.key_terms
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "key_terms_delete_own" on public.key_terms;
create policy "key_terms_delete_own" on public.key_terms
  for delete using (user_id = auth.uid());

-- custom_key_terms
drop policy if exists "custom_key_terms_select_own" on public.custom_key_terms;
create policy "custom_key_terms_select_own" on public.custom_key_terms
  for select using (user_id = auth.uid());

drop policy if exists "custom_key_terms_insert_own" on public.custom_key_terms;
create policy "custom_key_terms_insert_own" on public.custom_key_terms
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.contracts c where c.id = contract_id and c.user_id = auth.uid())
  );

drop policy if exists "custom_key_terms_delete_own" on public.custom_key_terms;
create policy "custom_key_terms_delete_own" on public.custom_key_terms
  for delete using (user_id = auth.uid());

-- chat_sessions
drop policy if exists "chat_sessions_select_own" on public.chat_sessions;
create policy "chat_sessions_select_own" on public.chat_sessions
  for select using (user_id = auth.uid());

drop policy if exists "chat_sessions_insert_own" on public.chat_sessions;
create policy "chat_sessions_insert_own" on public.chat_sessions
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.contracts c where c.id = contract_id and c.user_id = auth.uid())
  );

drop policy if exists "chat_sessions_delete_own" on public.chat_sessions;
create policy "chat_sessions_delete_own" on public.chat_sessions
  for delete using (user_id = auth.uid());

-- chat_messages
drop policy if exists "chat_messages_select_own" on public.chat_messages;
create policy "chat_messages_select_own" on public.chat_messages
  for select using (user_id = auth.uid());

drop policy if exists "chat_messages_insert_own" on public.chat_messages;
create policy "chat_messages_insert_own" on public.chat_messages
  for insert with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.chat_sessions s
      where s.id = session_id and s.user_id = auth.uid() and s.contract_id = chat_messages.contract_id
    )
  );

drop policy if exists "chat_messages_delete_own" on public.chat_messages;
create policy "chat_messages_delete_own" on public.chat_messages
  for delete using (user_id = auth.uid());

-- user_feedback
drop policy if exists "user_feedback_select_own" on public.user_feedback;
create policy "user_feedback_select_own" on public.user_feedback
  for select using (user_id = auth.uid());

drop policy if exists "user_feedback_insert_own" on public.user_feedback;
create policy "user_feedback_insert_own" on public.user_feedback
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.contracts c where c.id = contract_id and c.user_id = auth.uid())
  );

drop policy if exists "user_feedback_update_own" on public.user_feedback;
create policy "user_feedback_update_own" on public.user_feedback
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "user_feedback_delete_own" on public.user_feedback;
create policy "user_feedback_delete_own" on public.user_feedback
  for delete using (user_id = auth.uid());

-- 7. Storage: private bucket (10 MB, PDF only) + policies ----------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contracts', 'contracts', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf'];

-- Object path convention inside the bucket: {user_id}/{contract_id}/{filename}.pdf
drop policy if exists "contracts_storage_insert_own" on storage.objects;
create policy "contracts_storage_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'contracts' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "contracts_storage_select_own" on storage.objects;
create policy "contracts_storage_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'contracts' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "contracts_storage_delete_own" on storage.objects;
create policy "contracts_storage_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'contracts' and auth.uid()::text = (storage.foldername(name))[1]);
