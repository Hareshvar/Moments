-- Phase 3: messages and photo storage (Architecture 6, 6.1 and 7.2, Implementation 3.1).
--
-- Photos and texts share one timeline. The app makes the message id, uploads the
-- three images to `photos/{chat_id}/{message_id}/`, and only then inserts the row,
-- so nobody ever sees a message with a missing image. Retrying with the same id
-- can't post twice: the primary key decides (SEND-03, SEND-04).

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

create table public.messages (
  -- Made by the app, so a retry reuses it.
  id uuid primary key,
  chat_id uuid not null references public.chats (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  -- Caption for a photo, the message for a text. Null once deleted.
  body text,
  photo_path text,
  thumb_path text,
  blur_path text,
  reply_to uuid references public.messages (id) on delete set null,
  -- Time from opening the camera to saving the row (Implementation 6.2).
  send_ms integer,
  -- Always the server's clock, so order is right even when a phone's clock is wrong (SEND-08).
  created_at timestamptz not null default now(),
  deleted_at timestamptz,

  constraint messages_kind check (kind in ('photo', 'text')),

  -- The app counts what people see: 60 for a caption and 1,000 for a text, with an emoji
  -- as one (CAM-10, CHAT-03). One emoji can be several code points, so the database
  -- guard allows four code points per visible character.
  constraint messages_body check (
    deleted_at is not null
    or (kind = 'photo' and (body is null or (btrim(body) <> '' and char_length(body) <= 240)))
    or (kind = 'text' and body is not null and btrim(body) <> '' and char_length(body) <= 4000)
  ),

  -- A photo has all three images, at its own folder: nobody can point a message at
  -- another chat's files. Deleting clears them.
  constraint messages_photo_paths check (
    case
      when deleted_at is not null then
        photo_path is null and thumb_path is null and blur_path is null
      when kind = 'photo' then
        photo_path = chat_id::text || '/' || id::text || '/full.jpg'
        and thumb_path = chat_id::text || '/' || id::text || '/thumb.jpg'
        and blur_path = chat_id::text || '/' || id::text || '/blur.jpg'
      else
        photo_path is null and thumb_path is null and blur_path is null
    end
  ),

  constraint messages_send_ms check (send_ms is null or send_ms >= 0)
);

-- Newest first, ties broken by id, the same on both phones (SEND-09).
create index messages_chat_created_idx on public.messages (chat_id, created_at desc, id desc);
create index messages_reply_to_idx on public.messages (reply_to) where reply_to is not null;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- A reply points to a photo in the same chat (Architecture 6).
create function public.messages_check_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reply_to is not null and not exists (
    select 1 from public.messages m
    where m.id = new.reply_to and m.chat_id = new.chat_id and m.kind = 'photo'
  ) then
    raise exception 'reply_not_in_chat' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger messages_check_reply
  before insert on public.messages
  for each row execute function public.messages_check_reply();

-- A new message moves its chat to the top of the list, and counts as the sender
-- being active (the "active 2m ago" in the chat header).
create function public.messages_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.chats
  set last_activity_at = greatest(last_activity_at, new.created_at)
  where id = new.chat_id;

  update public.profiles
  set last_active_at = greatest(last_active_at, new.created_at)
  where id = new.sender_id;

  return null;
end;
$$;

create trigger messages_after_insert
  after insert on public.messages
  for each row execute function public.messages_after_insert();

revoke execute on function public.messages_check_reply() from public, anon, authenticated;
revoke execute on function public.messages_after_insert() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row rules (Architecture 6.1)
-- ---------------------------------------------------------------------------

alter table public.messages enable row level security;

create policy "messages: members read"
  on public.messages for select
  to authenticated
  using (public.is_member(chat_id));

-- Members post as themselves. No update or delete rule: deleting goes through
-- delete_message, so only the sender can, and only by marking the row (DEL-02).
create policy "messages: members insert as themselves"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and public.is_member(chat_id)
    and deleted_at is null
  );

-- created_at and deleted_at are left out on purpose: the server sets them.
grant select on table public.messages to authenticated;
grant insert (id, chat_id, sender_id, kind, body, photo_path, thumb_path, blur_path, reply_to, send_ms)
  on table public.messages to authenticated;
grant all on table public.messages to service_role;

-- ---------------------------------------------------------------------------
-- Deleting (DEL-01, DEL-02)
-- ---------------------------------------------------------------------------

-- Marks your own message deleted for both people and returns the image paths it had,
-- so the app can remove the files from storage straight after. Deleting twice is
-- harmless and returns no paths the second time.
create function public.delete_message(message_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  msg public.messages%rowtype;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select * into msg from public.messages m where m.id = message_id for update;

  if not found or msg.sender_id <> me then
    raise exception 'message_not_found' using errcode = 'P0002';
  end if;

  if msg.deleted_at is not null then
    return array[]::text[];
  end if;

  update public.messages
  set deleted_at = now(), body = null, photo_path = null, thumb_path = null, blur_path = null
  where id = msg.id;

  return array_remove(array[msg.photo_path, msg.thumb_path, msg.blur_path], null);
end;
$$;

revoke execute on function public.delete_message(uuid) from public, anon;
grant execute on function public.delete_message(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- "active 2m ago" in the chat header
-- ---------------------------------------------------------------------------

-- Called when the app opens or comes back to the front. Uses the server's clock.
create function public.touch_last_active()
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.profiles set last_active_at = now() where id = (select auth.uid());
$$;

revoke execute on function public.touch_last_active() from public, anon;
grant execute on function public.touch_last_active() to authenticated;

-- ---------------------------------------------------------------------------
-- Chats list previews
-- ---------------------------------------------------------------------------

-- The newest message in each of your chats, for the row's thumbnail and line of text.
-- Runs with your own rights, so the row rules above still decide what you see.
create function public.chat_previews()
returns table (
  chat_id uuid,
  message_id uuid,
  sender_id uuid,
  kind text,
  body text,
  thumb_path text,
  created_at timestamptz,
  deleted boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (m.chat_id)
    m.chat_id, m.id, m.sender_id, m.kind, m.body, m.thumb_path, m.created_at,
    m.deleted_at is not null
  from public.messages m
  order by m.chat_id, m.created_at desc, m.id desc;
$$;

revoke execute on function public.chat_previews() from public, anon;
grant execute on function public.chat_previews() to authenticated;

-- ---------------------------------------------------------------------------
-- Photo storage: one private bucket, paths `{chat_id}/{message_id}/{full|thumb|blur}.jpg`
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- True if `name` is a well-formed photo path in a chat you belong to. A malformed
-- name returns false instead of failing on the uuid cast (SEC-02).
create function public.can_read_photo(name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parts text[] := string_to_array(name, '/');
begin
  if array_length(parts, 1) <> 3
    or parts[1] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then
    return false;
  end if;
  return public.is_member(parts[1]::uuid);
end;
$$;

-- True if you may upload to `name`: a chat you belong to, one of the three file names,
-- and a message id that isn't already someone else's.
create function public.can_upload_photo(name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parts text[] := string_to_array(name, '/');
  uuid_re constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if array_length(parts, 1) <> 3
    or parts[1] !~ uuid_re
    or parts[2] !~ uuid_re
    or parts[3] not in ('full.jpg', 'thumb.jpg', 'blur.jpg')
  then
    return false;
  end if;

  return public.is_member(parts[1]::uuid)
    and not exists (
      select 1 from public.messages m
      where m.id = parts[2]::uuid and m.sender_id <> (select auth.uid())
    );
end;
$$;

revoke execute on function public.can_read_photo(text) from public, anon;
revoke execute on function public.can_upload_photo(text) from public, anon;
grant execute on function public.can_read_photo(text) to authenticated;
grant execute on function public.can_upload_photo(text) to authenticated;

create policy "photos: members read"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'photos' and public.can_read_photo(name));

create policy "photos: members upload"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'photos' and public.can_upload_photo(name));

-- A retry overwrites the same paths (SEND-03), but only your own files.
create policy "photos: uploader overwrites"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'photos' and owner_id = (select auth.uid())::text)
  with check (bucket_id = 'photos' and public.can_upload_photo(name));

-- Only the person who sent a photo removes its files: after delete_message, or when a
-- send is cancelled before its message was saved (DEL-01, DEL-07).
create policy "photos: uploader deletes"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'photos' and owner_id = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Realtime: new and deleted messages reach the other phone without a refresh.
-- Realtime applies the read rule above, so each person only hears about their chats.
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.messages;
