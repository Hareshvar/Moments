-- Phase 4: seen state, the viewer's photos and replies (Architecture 6, 6.1 and 7.3,
-- Implementation 4.1).
--
-- A photo counts as seen once you've looked at it clearly, or scratched it clear in
-- privacy mode. That drives "new" and "+N" on the widget and the unread dot in the
-- chats list. You never "see" your own photos (VIEW-07).

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

create table public.message_views (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Copied from the message, so the read rule needs no join.
  chat_id uuid not null references public.chats (id) on delete cascade,
  seen_at timestamptz not null default now(),

  primary key (message_id, user_id)
);

create index message_views_user_chat_idx on public.message_views (user_id, chat_id);

alter table public.message_views enable row level security;

-- Members read a chat's seen state. Rows are only written through mark_seen.
create policy "message_views: members read"
  on public.message_views for select
  to authenticated
  using (public.is_member(chat_id));

grant select on table public.message_views to authenticated;
grant all on table public.message_views to service_role;

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- Marks photos as seen by you. Your own photos, texts, deleted photos and chats you're
-- not in are skipped. Marking twice is harmless. Returns how many were newly marked.
create function public.mark_seen(message_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  added integer;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  insert into public.message_views (message_id, user_id, chat_id)
  select m.id, me, m.chat_id
  from public.messages m
  where m.id = any (message_ids)
    and m.sender_id <> me
    and m.kind = 'photo'
    and m.deleted_at is null
    and public.is_member(m.chat_id)
  on conflict do nothing;

  get diagnostics added = row_count;
  return added;
end;
$$;

-- Photos from others in a chat that you haven't seen. Deleted photos don't count (DEL-06).
create function public.unseen_count(chat_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
  from public.messages m
  where m.chat_id = $1
    and m.kind = 'photo'
    and m.deleted_at is null
    and m.sender_id <> (select auth.uid())
    and not exists (
      select 1 from public.message_views v
      where v.message_id = m.id and v.user_id = (select auth.uid())
    );
$$;

-- The same, for every chat you're in that has any, for the chats list.
create function public.unseen_counts()
returns table (chat_id uuid, unseen integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.chat_id, count(*)::integer
  from public.messages m
  where m.kind = 'photo'
    and m.deleted_at is null
    and m.sender_id <> (select auth.uid())
    and not exists (
      select 1 from public.message_views v
      where v.message_id = m.id and v.user_id = (select auth.uid())
    )
  group by m.chat_id;
$$;

-- Photos for the viewer, newest first, with whether you've seen each one.
-- `unseen_only` gives just the ones from others you haven't seen yet (Architecture 7.3).
create function public.viewer_photos(for_chat uuid, unseen_only boolean default false)
returns table (
  id uuid,
  chat_id uuid,
  sender_id uuid,
  body text,
  photo_path text,
  thumb_path text,
  blur_path text,
  reply_to uuid,
  created_at timestamptz,
  seen boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    m.id, m.chat_id, m.sender_id, m.body, m.photo_path, m.thumb_path, m.blur_path,
    m.reply_to, m.created_at,
    exists (
      select 1 from public.message_views v
      where v.message_id = m.id and v.user_id = (select auth.uid())
    )
  from public.messages m
  where m.chat_id = $1
    and m.kind = 'photo'
    and m.deleted_at is null
    and (
      not unseen_only
      or (
        m.sender_id <> (select auth.uid())
        and not exists (
          select 1 from public.message_views v
          where v.message_id = m.id and v.user_id = (select auth.uid())
        )
      )
    )
  order by m.created_at desc, m.id desc
  limit 50;
$$;

revoke execute on function public.mark_seen(uuid[]) from public, anon;
revoke execute on function public.unseen_count(uuid) from public, anon;
revoke execute on function public.unseen_counts() from public, anon;
revoke execute on function public.viewer_photos(uuid, boolean) from public, anon;
grant execute on function public.mark_seen(uuid[]) to authenticated;
grant execute on function public.unseen_count(uuid) to authenticated;
grant execute on function public.unseen_counts() to authenticated;
grant execute on function public.viewer_photos(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Replies can't point at a deleted photo. The app then sends the photo on its own
-- and says "original was deleted" (REP-02).
-- ---------------------------------------------------------------------------

create or replace function public.messages_check_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reply_to is not null and not exists (
    select 1 from public.messages m
    where m.id = new.reply_to
      and m.chat_id = new.chat_id
      and m.kind = 'photo'
      and m.deleted_at is null
  ) then
    raise exception 'reply_not_in_chat' using errcode = '23514';
  end if;
  return new;
end;
$$;
