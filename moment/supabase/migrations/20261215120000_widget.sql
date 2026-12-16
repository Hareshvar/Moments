-- Phase 5: widget tokens (Architecture 6, 8.1 and 8.3, Implementation 5.2).
--
-- The Scriptable widget has no login, so it carries a long random token instead. Only
-- its SHA-256 hash is stored. The token can read nothing but the widget feed, and
-- making a new one, or resetting the widget, revokes the old one (TOK-02, TOK-04).

create table public.widget_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Hex SHA-256 of the token. The token itself is never stored.
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- At most one live token per person.
create unique index widget_tokens_one_live
  on public.widget_tokens (user_id)
  where revoked_at is null;

-- Nobody reads or writes this from the app (Architecture 6.1). The widget-feed Edge
-- Function reads it with the secret key; the functions below write it.
alter table public.widget_tokens enable row level security;
grant all on table public.widget_tokens to service_role;

-- Revokes your current widget token and returns a new one. This is the only time the
-- token is ever visible; the app puts it straight into the widget script.
create function public.create_widget_token()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  token text;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'profile_missing' using errcode = 'P0002';
  end if;

  update public.widget_tokens
  set revoked_at = now()
  where user_id = me and revoked_at is null;

  -- 32 random bytes as 64 hex characters.
  token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.widget_tokens (user_id, token_hash)
  values (me, encode(extensions.digest(token, 'sha256'), 'hex'));

  return token;
end;
$$;

-- "Reset widget": the old script stops working and shows "open Moment to set up again".
create function public.revoke_widget_token()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.widget_tokens
  set revoked_at = now()
  where user_id = (select auth.uid()) and revoked_at is null;
$$;

-- True if you have a live widget token, so settings can say whether a widget is set up.
create function public.has_widget_token()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.widget_tokens t
    where t.user_id = (select auth.uid()) and t.revoked_at is null
  );
$$;

revoke execute on function public.create_widget_token() from public, anon;
revoke execute on function public.revoke_widget_token() from public, anon;
revoke execute on function public.has_widget_token() from public, anon;
grant execute on function public.create_widget_token() to authenticated;
grant execute on function public.revoke_widget_token() to authenticated;
grant execute on function public.has_widget_token() to authenticated;
