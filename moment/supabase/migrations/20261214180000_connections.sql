-- Phase 2: connections, invites and chats (Architecture 6 and 6.1, Implementation 2.1).
--
-- Writes go through the functions at the bottom, never straight into the tables,
-- so the rules (one chat per pair, silent declines, invite expiry) live in one place.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.chats (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'direct',
  -- Groups only (Phase 7). Direct chats are named after the other person.
  name text,
  -- "{smaller user id}:{larger user id}" for direct chats, so a pair never gets two chats.
  direct_key text unique,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),

  constraint chats_type check (type in ('direct', 'group')),
  constraint chats_direct_key check ((type = 'direct') = (direct_key is not null)),
  constraint chats_name_length check (name is null or char_length(name) between 1 and 30)
);

create index chats_last_activity_idx on public.chats (last_activity_at desc);

create table public.chat_members (
  chat_id uuid not null references public.chats (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Per person, per chat (Architecture 2). Used from Phase 4.
  privacy_mode boolean not null default false,
  reply_layout text not null default 'single',
  joined_at timestamptz not null default now(),

  primary key (chat_id, user_id),
  constraint chat_members_reply_layout check (reply_layout in ('single', 'side_by_side'))
);

create index chat_members_user_idx on public.chat_members (user_id);

-- Phase 1 left this column without a foreign key because chats didn't exist yet.
alter table public.profiles
  add constraint profiles_widget_chat_id_fkey
  foreign key (widget_chat_id) references public.chats (id) on delete set null;

-- Exact, case-insensitive username lookups for find_user and send_request.
create index profiles_username_lower_idx on public.profiles (lower(username::text));

create table public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  -- References profiles (not auth.users) so the app can embed the sender's profile.
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,

  constraint connection_requests_status check (status in ('pending', 'accepted', 'declined')),
  constraint connection_requests_not_self check (from_user <> to_user)
);

-- One open request from a person to another (CONN-05). Each direction is its own
-- request, so two people asking each other at once is allowed (CONN-06).
create unique index connection_requests_one_open
  on public.connection_requests (from_user, to_user)
  where status = 'pending';

create index connection_requests_to_user_idx
  on public.connection_requests (to_user)
  where status = 'pending';

create table public.invites (
  -- Random, URL-safe, 16 characters (SEC-04).
  code text primary key,
  from_user uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,

  constraint invites_code_length check (char_length(code) >= 10)
);

create index invites_from_user_idx on public.invites (from_user);

-- ---------------------------------------------------------------------------
-- Helpers used by the row rules. Security definer, so a rule on one table can
-- look at another without recursing through that table's own rules.
-- ---------------------------------------------------------------------------

create function public.is_member(chat_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.chat_members m
    where m.chat_id = $1 and m.user_id = (select auth.uid())
  );
$$;

-- True if you and `other` are in at least one chat together.
create function public.shares_chat_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.chat_members mine
    join public.chat_members theirs on theirs.chat_id = mine.chat_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = $1
  );
$$;

-- True if a pending request runs between you and `other`, either way.
create function public.has_pending_request_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.connection_requests r
    where r.status = 'pending'
      and (
        (r.from_user = (select auth.uid()) and r.to_user = $1)
        or (r.to_user = (select auth.uid()) and r.from_user = $1)
      )
  );
$$;

revoke execute on function public.is_member(uuid) from public, anon;
revoke execute on function public.shares_chat_with(uuid) from public, anon;
revoke execute on function public.has_pending_request_with(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.shares_chat_with(uuid) to authenticated;
grant execute on function public.has_pending_request_with(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row rules (Architecture 6.1)
-- ---------------------------------------------------------------------------

alter table public.chats enable row level security;
alter table public.chat_members enable row level security;
alter table public.connection_requests enable row level security;
alter table public.invites enable row level security;

-- Profiles: yourself, people you share a chat with, and people with a pending
-- request to or from you. Replaces Phase 1's "read own".
drop policy "profiles: read own" on public.profiles;

create policy "profiles: read own, chat partners and pending requests"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.shares_chat_with(id)
    or public.has_pending_request_with(id)
  );

-- The widget can only point at a chat you belong to.
drop policy "profiles: update own" on public.profiles;

create policy "profiles: update own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and (widget_chat_id is null or public.is_member(widget_chat_id))
  );

create policy "chats: members read"
  on public.chats for select
  to authenticated
  using (public.is_member(id));

create policy "chat_members: members read"
  on public.chat_members for select
  to authenticated
  using (public.is_member(chat_id));

-- Only your own row, and (through the column grant below) only the two settings (SEC-06).
create policy "chat_members: update own settings"
  on public.chat_members for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "connection_requests: sender and recipient read"
  on public.connection_requests for select
  to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()));

create policy "invites: creator reads"
  on public.invites for select
  to authenticated
  using (from_user = (select auth.uid()));

-- The app reads these tables directly; every write goes through a function below.
grant select on table public.chats, public.chat_members, public.connection_requests, public.invites
  to authenticated;
grant update (privacy_mode, reply_layout) on table public.chat_members to authenticated;

-- Edge Functions (widget feed, Phase 5) and the access test script use the secret key.
grant all on table
  public.profiles, public.chats, public.chat_members, public.connection_requests, public.invites
  to service_role;

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable from the app)
-- ---------------------------------------------------------------------------

create function public.direct_key_for(a uuid, b uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select least(a, b)::text || ':' || greatest(a, b)::text;
$$;

-- Creates the direct chat for a pair, or returns the one they already have.
-- Safe to run twice at once (CONN-09): the unique direct_key decides.
create function public.ensure_direct_chat(a uuid, b uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  key text := public.direct_key_for(a, b);
  chat uuid;
begin
  insert into public.chats (type, direct_key)
  values ('direct', key)
  on conflict (direct_key) do nothing
  returning id into chat;

  if chat is null then
    select c.id into chat from public.chats c where c.direct_key = key;
  end if;

  insert into public.chat_members (chat_id, user_id)
  values (chat, a), (chat, b)
  on conflict do nothing;

  -- The first chat becomes the widget's chat; later ones don't move it (CONN-16).
  update public.profiles
  set widget_chat_id = chat
  where id in (a, b) and widget_chat_id is null;

  -- Every open request between the two, in either direction, is now answered (CONN-06).
  update public.connection_requests
  set status = 'accepted', responded_at = now()
  where status = 'pending'
    and ((from_user = a and to_user = b) or (from_user = b and to_user = a));

  return chat;
end;
$$;

revoke execute on function public.direct_key_for(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.ensure_direct_chat(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- App functions
-- ---------------------------------------------------------------------------

-- Exact username search (CONN-03). Hidden and missing users look the same (CONN-02, SEC-05).
-- `relation` tells the search screen which button to show:
--   self       that's you (CONN-01)
--   connected  you already share a chat; `chat_id` opens it (CONN-04)
--   requested  you asked and they haven't accepted. A decline looks the same for 24 hours (CONN-07)
--   incoming   they asked you; `request_id` accepts it
--   none       show "Add"
create function public.find_user(name text)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_path text,
  relation text,
  chat_id uuid,
  request_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := lower(trim(leading '@' from trim($1)));
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.username::text,
    p.display_name,
    p.avatar_path,
    case
      when p.id = me then 'self'
      when c.id is not null then 'connected'
      when outgoing.id is not null then 'requested'
      when incoming.id is not null then 'incoming'
      else 'none'
    end,
    c.id,
    incoming.id
  from public.profiles p
  left join public.chats c on c.direct_key = public.direct_key_for(me, p.id)
  left join lateral (
    select r.id from public.connection_requests r
    where r.from_user = me and r.to_user = p.id
      and (
        r.status = 'pending'
        or (r.status = 'declined' and r.responded_at > now() - interval '24 hours')
      )
    limit 1
  ) outgoing on true
  left join lateral (
    select r.id from public.connection_requests r
    where r.from_user = p.id and r.to_user = me and r.status = 'pending'
    limit 1
  ) incoming on true
  where lower(p.username::text) = wanted
    and (p.id = me or not p.hide_from_search);
end;
$$;

-- Sends a connection request by username. Safe to tap twice (CONN-05).
-- Returns the new relation, as in find_user:
--   requested  sent, or already sent, or declined less than 24 hours ago (silent, CONN-07)
--   connected  already connected, or they had already asked you, so you're now connected (CONN-06)
--   self       your own username
--   not_found  no such user, or hidden (CONN-02)
create function public.send_request(name text)
returns table (relation text, chat_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := lower(trim(leading '@' from trim($1)));
  target uuid;
  existing_chat uuid;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select p.id into target
  from public.profiles p
  where lower(p.username::text) = wanted
    and (p.id = me or not p.hide_from_search);

  if target is null then
    return query select 'not_found'::text, null::uuid;
    return;
  end if;

  if target = me then
    return query select 'self'::text, null::uuid;
    return;
  end if;

  select c.id into existing_chat
  from public.chats c
  where c.direct_key = public.direct_key_for(me, target);

  if existing_chat is not null then
    return query select 'connected'::text, existing_chat;
    return;
  end if;

  -- They already asked you: both want it, so connect now.
  if exists (
    select 1 from public.connection_requests r
    where r.from_user = target and r.to_user = me and r.status = 'pending'
  ) then
    return query select 'connected'::text, public.ensure_direct_chat(target, me);
    return;
  end if;

  -- Already asked, or declined less than a day ago: nothing new, and the sender isn't told.
  if exists (
    select 1 from public.connection_requests r
    where r.from_user = me and r.to_user = target
      and (
        r.status = 'pending'
        or (r.status = 'declined' and r.responded_at > now() - interval '24 hours')
      )
  ) then
    return query select 'requested'::text, null::uuid;
    return;
  end if;

  begin
    insert into public.connection_requests (from_user, to_user) values (me, target);
  exception when unique_violation then
    -- A second tap that arrived at the same moment. The first one counts.
    null;
  end;

  return query select 'requested'::text, null::uuid;
end;
$$;

-- Accepts or declines a request sent to you. Returns the chat id when accepted.
-- Answering twice, or on two devices, gives the same chat (CONN-09).
create function public.respond_to_request(request_id uuid, accept boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  req public.connection_requests%rowtype;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- Lock the row so two answers at once run one after the other.
  select * into req
  from public.connection_requests r
  where r.id = request_id and r.to_user = me
  for update;

  if not found then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;

  if req.status = 'accepted' then
    return (
      select c.id from public.chats c
      where c.direct_key = public.direct_key_for(req.from_user, me)
    );
  end if;

  if req.status = 'declined' then
    return null;
  end if;

  if accept then
    return public.ensure_direct_chat(req.from_user, me);
  end if;

  update public.connection_requests
  set status = 'declined', responded_at = now()
  where id = req.id;

  return null;
end;
$$;

-- Creates an invite link code: 16 random URL-safe characters, valid for 7 days (SEC-04).
create function public.create_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_code text;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'profile_missing' using errcode = 'P0002';
  end if;

  -- 12 random bytes are exactly 16 base64 characters, with no "=" padding.
  new_code := translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/', '-_');

  insert into public.invites (code, from_user) values (new_code, me);
  return new_code;
end;
$$;

-- What the invite page shows before you tap Connect.
--   valid      show the inviter and "Connect"
--   own        your own link (CONN-11)
--   connected  you're already connected; `chat_id` opens the chat (CONN-13)
--   expired    expired, used by someone else, or no such code (CONN-12). Nothing else is revealed
create function public.invite_preview(code text)
returns table (
  status text,
  user_id uuid,
  username text,
  display_name text,
  avatar_path text,
  chat_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  inv public.invites%rowtype;
  existing_chat uuid;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select * into inv from public.invites i where i.code = $1;

  if not found then
    return query select 'expired'::text, null::uuid, null::text, null::text, null::text, null::uuid;
    return;
  end if;

  if inv.from_user = me then
    return query
    select 'own'::text, p.id, p.username::text, p.display_name, p.avatar_path, null::uuid
    from public.profiles p where p.id = me;
    return;
  end if;

  select c.id into existing_chat
  from public.chats c
  where c.direct_key = public.direct_key_for(me, inv.from_user);

  if existing_chat is not null then
    return query
    select 'connected'::text, p.id, p.username::text, p.display_name, p.avatar_path, existing_chat
    from public.profiles p where p.id = inv.from_user;
    return;
  end if;

  if inv.expires_at < now() or (inv.used_by is not null and inv.used_by <> me) then
    return query select 'expired'::text, null::uuid, null::text, null::text, null::text, null::uuid;
    return;
  end if;

  return query
  select 'valid'::text, p.id, p.username::text, p.display_name, p.avatar_path, null::uuid
  from public.profiles p where p.id = inv.from_user;
end;
$$;

-- Connects you with the person who made the invite. Returns the chat id.
-- Errors: invite_expired (CONN-12), own_invite (CONN-11).
create function public.redeem_invite(code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  inv public.invites%rowtype;
  existing_chat uuid;
  chat uuid;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles p where p.id = me) then
    raise exception 'profile_missing' using errcode = 'P0002';
  end if;

  select * into inv from public.invites i where i.code = $1 for update;

  if not found then
    raise exception 'invite_expired' using errcode = 'P0001';
  end if;

  if inv.from_user = me then
    raise exception 'own_invite' using errcode = 'P0001';
  end if;

  select c.id into existing_chat
  from public.chats c
  where c.direct_key = public.direct_key_for(me, inv.from_user);

  if existing_chat is not null then
    return existing_chat;
  end if;

  if inv.expires_at < now() or (inv.used_by is not null and inv.used_by <> me) then
    raise exception 'invite_expired' using errcode = 'P0001';
  end if;

  chat := public.ensure_direct_chat(inv.from_user, me);

  update public.invites
  set used_by = me, used_at = now()
  where invites.code = inv.code;

  return chat;
end;
$$;

revoke execute on function public.find_user(text) from public, anon;
revoke execute on function public.send_request(text) from public, anon;
revoke execute on function public.respond_to_request(uuid, boolean) from public, anon;
revoke execute on function public.create_invite() from public, anon;
revoke execute on function public.invite_preview(text) from public, anon;
revoke execute on function public.redeem_invite(text) from public, anon;

grant execute on function public.find_user(text) to authenticated;
grant execute on function public.send_request(text) to authenticated;
grant execute on function public.respond_to_request(uuid, boolean) to authenticated;
grant execute on function public.create_invite() to authenticated;
grant execute on function public.invite_preview(text) to authenticated;
grant execute on function public.redeem_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: requests arriving or being accepted, and new chats (CONN-08).
-- Realtime applies the row rules above, so each person only hears about their own.
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.connection_requests, public.chats;
