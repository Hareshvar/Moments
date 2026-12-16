-- Phase 7: close-friends groups and web notifications (Implementation 7a, 7c).

-- ---------------------------------------------------------------------------
-- Groups (7c)
-- ---------------------------------------------------------------------------

-- Creates a group with you and 2–5 of your connections (3–6 people), in one step.
-- Only people you already have a direct chat with can be added (GRP-01, GRP-02).
-- Returns the new chat id.
create function public.create_group(name text, member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  clean_name text := btrim($1);
  others uuid[];
  chat uuid;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if clean_name is null or char_length(clean_name) not between 1 and 30 then
    raise exception 'group_name_invalid' using errcode = '23514';
  end if;

  -- Everyone else, once each, never you.
  select coalesce(array_agg(distinct m), array[]::uuid[]) into others
  from unnest(member_ids) m
  where m is not null and m <> me;

  if cardinality(others) not between 2 and 5 then
    raise exception 'group_size_invalid' using errcode = '23514';
  end if;

  -- Each must be one of your connections.
  if exists (
    select 1 from unnest(others) o
    where not exists (
      select 1 from public.chats c where c.direct_key = public.direct_key_for(me, o)
    )
  ) then
    raise exception 'not_connected' using errcode = '42501';
  end if;

  insert into public.chats (type, name) values ('group', clean_name) returning id into chat;

  insert into public.chat_members (chat_id, user_id)
  select chat, u from unnest(array_append(others, me)) u;

  return chat;
end;
$$;

-- Leaves a group (GRP-05: anyone can leave; nobody removes others in P1). Your photos
-- stay for the others. If your widget showed this group, it moves to your most recent
-- other chat. The last person out removes the group.
create function public.leave_group(chat_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  next_chat uuid;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.chats c
    join public.chat_members m on m.chat_id = c.id
    where c.id = $1 and c.type = 'group' and m.user_id = me
  ) then
    raise exception 'group_not_found' using errcode = 'P0002';
  end if;

  delete from public.chat_members m where m.chat_id = $1 and m.user_id = me;
  delete from public.message_views v where v.chat_id = $1 and v.user_id = me;

  select m.chat_id into next_chat
  from public.chat_members m
  join public.chats c on c.id = m.chat_id
  where m.user_id = me
  order by c.last_activity_at desc
  limit 1;

  update public.profiles
  set widget_chat_id = next_chat
  where id = me and widget_chat_id = $1;

  if not exists (select 1 from public.chat_members m where m.chat_id = $1) then
    delete from public.chats c where c.id = $1;
  end if;
end;
$$;

revoke execute on function public.create_group(text, uuid[]) from public, anon;
revoke execute on function public.leave_group(uuid) from public, anon;
grant execute on function public.create_group(text, uuid[]) to authenticated;
grant execute on function public.leave_group(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Web push subscriptions (7a, Architecture 9)
-- ---------------------------------------------------------------------------

create table public.push_subscriptions (
  -- One row per browser: the push service's address for it.
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),

  constraint push_subscriptions_endpoint_https check (endpoint like 'https://%')
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

-- You can see your own subscriptions; writes go through the functions below. The
-- notify Edge Function reads everyone's with the secret key.
create policy "push_subscriptions: read own"
  on public.push_subscriptions for select
  to authenticated
  using (user_id = (select auth.uid()));

grant select on table public.push_subscriptions to authenticated;
grant all on table public.push_subscriptions to service_role;

-- Saves this browser's subscription for you. If someone else signed in on this browser
-- before, it moves to you, so a shared browser never notifies the wrong person.
create function public.save_push_subscription(sub_endpoint text, sub_p256dh text, sub_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
  values ($1, me, $2, $3)
  on conflict on constraint push_subscriptions_pkey do update
    set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end;
$$;

-- Turns notifications off for this browser, e.g. on sign out.
create function public.delete_push_subscription(sub_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions s
  where s.endpoint = $1 and s.user_id = (select auth.uid());
$$;

revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
revoke execute on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;
