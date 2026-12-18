-- Supabase schema for the Week 3 contract review app.
-- Exported from the live `contract-review-feedback` project (public schema).
-- Run once in a new Supabase project: Dashboard -> SQL Editor -> New query -> Run.
-- Use fictional data only: the policies below let anyone with the anon key read and save chats.

-- Tables -------------------------------------------------------------------

create table public.chat_messages (
  id            uuid primary key default gen_random_uuid(),
  contract_name text not null check (char_length(btrim(contract_name)) > 0),
  question      text not null,
  response      text not null,
  citation      text[],
  reasoning     text,
  created_at    timestamptz not null default now()
);

create table public.feedback (
  id         uuid primary key default gen_random_uuid(),
  rating     smallint not null check (rating >= 1 and rating <= 5),
  feedback   text not null check (char_length(btrim(feedback)) between 1 and 1000),
  name       text check (name is null or char_length(name) <= 100),
  email      text check (
               email is null
               or (char_length(email) <= 254 and email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$')
             ),
  created_at timestamptz not null default now()
);

create index chat_messages_contract_created_idx
  on public.chat_messages (contract_name, created_at);

-- Row level security -------------------------------------------------------

alter table public.chat_messages enable row level security;
alter table public.feedback      enable row level security;

revoke all on public.chat_messages, public.feedback from public, anon, authenticated;
grant insert, select on public.chat_messages to anon, authenticated;
grant insert         on public.feedback      to anon, authenticated;

create policy "Public can read all chat messages"
  on public.chat_messages for select to anon, authenticated using (true);

create policy "Public can insert chat messages"
  on public.chat_messages for insert to anon, authenticated with check (true);

create policy "Public can insert feedback"
  on public.feedback for insert to anon, authenticated with check (true);
