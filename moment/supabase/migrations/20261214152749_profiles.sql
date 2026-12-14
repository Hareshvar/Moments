-- Phase 1: profiles and username rules (Architecture 6, Implementation 1.1).

create extension if not exists citext with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Case-insensitive unique, so "Riya" and "riya" can't both exist.
  username extensions.citext not null unique,
  display_name text,
  avatar_path text,
  hide_from_search boolean not null default false,
  -- Foreign key to public.chats is added in Phase 2, once that table exists.
  widget_chat_id uuid,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),

  -- 3–20 characters: lowercase letters, numbers, "_" and ".", starting with a letter.
  -- Cast to text so the pattern is case-sensitive (citext would ignore case).
  constraint profiles_username_format
    check (username::text ~ '^[a-z][a-z0-9_.]{2,19}$'),
  constraint profiles_username_not_reserved
    check (lower(username::text) not in ('moment', 'moments', 'admin', 'support', 'help')),
  constraint profiles_display_name_length
    check (display_name is null or char_length(display_name) between 1 and 40)
);

comment on table public.profiles is 'One row per user. Readable by yourself; Phase 2 widens reads to people you share a chat or a pending request with.';

alter table public.profiles enable row level security;

-- Phase 1 rules: you see and change only your own row. Phase 2 widens the read rule.
create policy "profiles: read own"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "profiles: insert own"
  on public.profiles for insert
  to authenticated
  with check (id = (select auth.uid()));

create policy "profiles: update own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- No delete policy: accounts aren't deleted from the app in P0 (Edge_Case AUTH-17).

-- Is this username free? Answers true or false only, so it never reveals who owns a name.
-- Runs as the table owner because the caller can't read other people's rows.
create function public.username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    lower(name) ~ '^[a-z][a-z0-9_.]{2,19}$'
    and lower(name) not in ('moment', 'moments', 'admin', 'support', 'help')
    and not exists (
      select 1 from public.profiles p where lower(p.username::text) = lower(name)
    );
$$;

revoke execute on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;
