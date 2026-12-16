-- Access rules test (Implementation "Testing", Edge_Case SEC-01, SEC-05, SEC-06 and CONN-*).
--
-- Runs as five made-up users inside one transaction and ends with ROLLBACK, so
-- nothing is left behind. Any failed check raises an error and stops the run.
--
--   npx supabase db query --remote --yes -f supabase/tests/access.sql
--
-- A = asker, B = their partner, C = a stranger, D = hidden from search, E = mutual requests.
-- Values carried between users are kept in `test.*` settings for the transaction.

begin;

-- Test users and profiles, created as the database owner.
insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'zz-a@test.invalid'),
  ('00000000-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'zz-b@test.invalid'),
  ('00000000-0000-4000-8000-00000000000c', 'authenticated', 'authenticated', 'zz-c@test.invalid'),
  ('00000000-0000-4000-8000-00000000000d', 'authenticated', 'authenticated', 'zz-d@test.invalid'),
  ('00000000-0000-4000-8000-00000000000e', 'authenticated', 'authenticated', 'zz-e@test.invalid');

insert into public.profiles (id, username, hide_from_search)
values
  ('00000000-0000-4000-8000-00000000000a', 'zztest_a', false),
  ('00000000-0000-4000-8000-00000000000b', 'zztest_b', false),
  ('00000000-0000-4000-8000-00000000000c', 'zztest_c', false),
  ('00000000-0000-4000-8000-00000000000d', 'zztest_d', true),
  ('00000000-0000-4000-8000-00000000000e', 'zztest_e', false);

-- Acts as a test user for the rest of the transaction.
create function pg_temp.act_as(who uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create function pg_temp.expect(ok boolean, what text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAILED: %', what; end if;
  raise notice 'ok: %', what;
end $$;

-- A searches and asks B -----------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');

select pg_temp.expect((select relation from public.find_user('ZZtest_B')) = 'none', 'search ignores case and finds B');
select pg_temp.expect((select count(*) from public.find_user('zztest_')) = 0, 'CONN-03 partial name finds nobody');
select pg_temp.expect((select count(*) from public.find_user('zztest_d')) = 0, 'CONN-02 hidden user not found');
select pg_temp.expect((select relation from public.send_request('zztest_d')) = 'not_found', 'SEC-05 cannot request a hidden user');
select pg_temp.expect((select relation from public.find_user('@zztest_a')) = 'self', 'CONN-01 own username is self');
select pg_temp.expect((select relation from public.send_request('zztest_b')) = 'requested', 'request sent');
select pg_temp.expect((select relation from public.send_request('zztest_b')) = 'requested', 'CONN-05 second tap is harmless');
select pg_temp.expect(
  (select count(*) from public.connection_requests where from_user = '00000000-0000-4000-8000-00000000000a') = 1,
  'CONN-05 only one request row');
select pg_temp.expect((select relation from public.find_user('zztest_b')) = 'requested', 'B shows as requested');
select set_config('test.req_ab',
  (select id::text from public.connection_requests where from_user = '00000000-0000-4000-8000-00000000000a'), true);
select pg_temp.expect((select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000b') = 1, 'A can read B while a request is pending');
select pg_temp.expect((select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000c') = 0, 'A cannot read stranger C');

-- Direct writes are refused; only the functions write.
do $$ begin
  insert into public.connection_requests (from_user, to_user)
  values ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000c');
  raise exception 'FAILED: direct insert into connection_requests was allowed';
exception when insufficient_privilege then raise notice 'ok: direct insert into connection_requests refused';
end $$;

do $$ begin
  insert into public.chats (type, direct_key) values ('direct', 'x:y');
  raise exception 'FAILED: direct insert into chats was allowed';
exception when insufficient_privilege then raise notice 'ok: direct insert into chats refused';
end $$;

-- B sees the request and accepts --------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');

select pg_temp.expect((select relation from public.find_user('zztest_a')) = 'incoming', 'B sees A as incoming');
select pg_temp.expect(
  (select count(*) from public.connection_requests where to_user = '00000000-0000-4000-8000-00000000000b' and status = 'pending') = 1,
  'B can read the incoming request');

select set_config('test.chat_ab',
  public.respond_to_request(current_setting('test.req_ab')::uuid, true)::text, true);

select pg_temp.expect(current_setting('test.chat_ab', true) <> '', 'accept returns a chat');
select pg_temp.expect(
  public.respond_to_request(current_setting('test.req_ab')::uuid, true) = current_setting('test.chat_ab')::uuid,
  'CONN-09 accepting twice gives the same chat');
select pg_temp.expect((select count(*) from public.chats) = 1, 'B sees exactly one chat');
select pg_temp.expect((select count(*) from public.chat_members where chat_id = current_setting('test.chat_ab')::uuid) = 2, 'chat has both members');
select pg_temp.expect(
  (select widget_chat_id from public.profiles where id = '00000000-0000-4000-8000-00000000000b') = current_setting('test.chat_ab')::uuid,
  'widget chat set for B');
select pg_temp.expect((select relation from public.find_user('zztest_a')) = 'connected', 'CONN-04 A shows as connected');

-- SEC-06: B can change only their own settings.
update public.chat_members set privacy_mode = true
where chat_id = current_setting('test.chat_ab')::uuid and user_id = '00000000-0000-4000-8000-00000000000a';
select pg_temp.expect(
  not (select privacy_mode from public.chat_members where chat_id = current_setting('test.chat_ab')::uuid and user_id = '00000000-0000-4000-8000-00000000000a'),
  'SEC-06 B cannot change A''s privacy setting');

update public.chat_members set privacy_mode = true
where chat_id = current_setting('test.chat_ab')::uuid and user_id = '00000000-0000-4000-8000-00000000000b';
select pg_temp.expect(
  (select privacy_mode from public.chat_members where chat_id = current_setting('test.chat_ab')::uuid and user_id = '00000000-0000-4000-8000-00000000000b'),
  'B can change their own privacy setting');

do $$ begin
  update public.chat_members set joined_at = now() where user_id = '00000000-0000-4000-8000-00000000000b';
  raise exception 'FAILED: B could change joined_at';
exception when insufficient_privilege then raise notice 'ok: only privacy_mode and reply_layout are writable';
end $$;

-- A sees the chat too ------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.expect((select count(*) from public.chats) = 1, 'A sees the chat');
select pg_temp.expect((select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000b') = 1, 'A can read B as a chat partner');
select pg_temp.expect((select relation from public.send_request('zztest_b')) = 'connected', 'requesting a connection again returns connected');

-- C, the stranger, sees nothing (SEC-01) ------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
select pg_temp.expect((select count(*) from public.chats) = 0, 'SEC-01 stranger reads no chats');
select pg_temp.expect((select count(*) from public.chat_members) = 0, 'SEC-01 stranger reads no chat members');
select pg_temp.expect(
  (select count(*) from public.profiles where id in ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b')) = 0,
  'SEC-01 stranger reads neither profile');
select pg_temp.expect((select count(*) from public.connection_requests) = 0, 'stranger reads no requests');
select pg_temp.expect(not public.is_member(current_setting('test.chat_ab')::uuid), 'stranger is not a member');

do $$ begin
  perform public.respond_to_request(current_setting('test.req_ab')::uuid, true);
  raise exception 'FAILED: stranger answered someone else''s request';
exception when no_data_found then raise notice 'ok: stranger cannot answer someone else''s request';
end $$;

-- The update rule's check refuses it outright, rather than changing nothing.
do $$ begin
  update public.profiles set widget_chat_id = current_setting('test.chat_ab')::uuid
  where id = '00000000-0000-4000-8000-00000000000c';
  raise exception 'FAILED: stranger pointed their widget at someone else''s chat';
exception when insufficient_privilege then raise notice 'ok: stranger cannot point their widget at someone else''s chat';
end $$;

-- Declines are silent and wait 24 hours (CONN-07) ----------------------------
select pg_temp.expect((select relation from public.send_request('zztest_a')) = 'requested', 'C asks A');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.expect(
  public.respond_to_request(
    (select id from public.connection_requests where from_user = '00000000-0000-4000-8000-00000000000c'),
    false) is null,
  'A declines C');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
select pg_temp.expect((select relation from public.find_user('zztest_a')) = 'requested', 'CONN-07 C still sees requested');
select pg_temp.expect((select relation from public.send_request('zztest_a')) = 'requested', 'CONN-07 C cannot ask again yet');
select pg_temp.expect(
  (select count(*) from public.connection_requests where from_user = '00000000-0000-4000-8000-00000000000c' and status = 'pending') = 0,
  'CONN-07 no new request within 24 hours');

-- Hidden people can still send requests (CONN-10) ----------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000d');
select pg_temp.expect((select relation from public.send_request('zztest_c')) = 'requested', 'hidden D can still ask C');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
select pg_temp.expect((select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000d') = 1, 'CONN-10 C can see hidden D''s pending request');
select pg_temp.expect((select relation from public.find_user('zztest_d')) is null, 'D stays hidden from C''s search');

-- Invites (CONN-11 to CONN-13) --------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select set_config('test.invite', public.create_invite(), true);
select pg_temp.expect(char_length(current_setting('test.invite')) = 16, 'SEC-04 invite code is 16 characters');
select pg_temp.expect((select status from public.invite_preview(current_setting('test.invite'))) = 'own', 'CONN-11 own invite');
do $$ begin
  perform public.redeem_invite(current_setting('test.invite'));
  raise exception 'FAILED: redeemed own invite';
exception when raise_exception then
  if sqlerrm <> 'own_invite' then raise; end if;
  raise notice 'ok: own invite refused';
end $$;

select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.expect((select status from public.invite_preview(current_setting('test.invite'))) = 'connected', 'CONN-13 connected person sees connected');
select pg_temp.expect(public.redeem_invite(current_setting('test.invite')) = current_setting('test.chat_ab')::uuid, 'CONN-13 redeeming opens the existing chat');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
select pg_temp.expect((select status from public.invite_preview(current_setting('test.invite'))) = 'valid', 'C sees a valid invite');
select pg_temp.expect((select username from public.invite_preview(current_setting('test.invite'))) = 'zztest_b', 'invite shows who invited you');
select set_config('test.chat_bc', public.redeem_invite(current_setting('test.invite'))::text, true);
select pg_temp.expect((select count(*) from public.chats) = 1, 'C is connected to B by invite');
select pg_temp.expect(
  (select widget_chat_id from public.profiles where id = '00000000-0000-4000-8000-00000000000c')
    = current_setting('test.chat_bc')::uuid,
  'C''s widget chat is the new chat');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select pg_temp.expect(
  (select widget_chat_id from public.profiles where id = '00000000-0000-4000-8000-00000000000b') = current_setting('test.chat_ab')::uuid,
  'CONN-16 B''s widget stays on the first chat');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000d');
select pg_temp.expect((select status from public.invite_preview(current_setting('test.invite'))) = 'expired', 'CONN-12 a used invite shows expired');
select pg_temp.expect((select status from public.invite_preview('nosuchcode0000')) = 'expired', 'CONN-12 unknown code shows expired');
select pg_temp.expect((select username from public.invite_preview(current_setting('test.invite'))) is null, 'expired invite reveals no one');

-- Mutual requests make one chat (CONN-06) -------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
select pg_temp.expect((select relation from public.send_request('zztest_e')) = 'requested', 'C asks E');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000e');
select pg_temp.expect((select relation from public.send_request('zztest_c')) = 'connected', 'CONN-06 E asking C back connects them');
select pg_temp.expect((select count(*) from public.chats) = 1, 'CONN-06 one chat for C and E');
select pg_temp.expect(
  (select count(*) from public.connection_requests where status = 'pending') = 0,
  'CONN-06 both requests are answered');

-- Messages (Phase 3) ------------------------------------------------------------
-- A and B share chat_ab. C is connected to B and E, but not to A.
select set_config('test.msg1', '10000000-0000-4000-8000-000000000001', true);
select set_config('test.photo_dir',
  current_setting('test.chat_ab') || '/' || current_setting('test.msg1') || '/', true);

select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');

-- Upload first, as the app does. These are rows only; the files themselves live outside Postgres.
insert into storage.objects (bucket_id, name, owner_id)
select 'photos', current_setting('test.photo_dir') || f, '00000000-0000-4000-8000-00000000000a'
from unnest(array['full.jpg', 'thumb.jpg', 'blur.jpg']) f;
select pg_temp.expect(true, 'A uploads three images to their chat');

insert into public.messages (id, chat_id, sender_id, kind, body, photo_path, thumb_path, blur_path, send_ms)
values (
  current_setting('test.msg1')::uuid, current_setting('test.chat_ab')::uuid,
  '00000000-0000-4000-8000-00000000000a', 'photo', 'miss you',
  current_setting('test.photo_dir') || 'full.jpg',
  current_setting('test.photo_dir') || 'thumb.jpg',
  current_setting('test.photo_dir') || 'blur.jpg', 4200);
select pg_temp.expect(true, 'A sends a photo');

do $$ begin
  insert into public.messages (id, chat_id, sender_id, kind, body)
  values (current_setting('test.msg1')::uuid, current_setting('test.chat_ab')::uuid,
    '00000000-0000-4000-8000-00000000000a', 'text', 'again');
  raise exception 'FAILED: the same message id was saved twice';
exception when unique_violation then raise notice 'ok: SEND-04 a retry with the same id makes no second row';
end $$;

do $$ begin
  insert into public.messages (id, chat_id, sender_id, kind, body)
  values (gen_random_uuid(), current_setting('test.chat_ab')::uuid,
    '00000000-0000-4000-8000-00000000000b', 'text', 'pretending to be B');
  raise exception 'FAILED: A posted as B';
exception when insufficient_privilege then raise notice 'ok: cannot post as someone else';
end $$;

do $$ begin
  insert into public.messages (id, chat_id, sender_id, kind, body, created_at)
  values (gen_random_uuid(), current_setting('test.chat_ab')::uuid,
    '00000000-0000-4000-8000-00000000000a', 'text', 'from the past', now() - interval '1 year');
  raise exception 'FAILED: the app chose a message time';
exception when insufficient_privilege then raise notice 'ok: SEND-08 message time comes from the server';
end $$;

do $$ begin
  insert into public.messages (id, chat_id, sender_id, kind, photo_path, thumb_path, blur_path)
  values ('10000000-0000-4000-8000-000000000002', current_setting('test.chat_ab')::uuid,
    '00000000-0000-4000-8000-00000000000a', 'photo',
    current_setting('test.chat_bc') || '/x/full.jpg', current_setting('test.chat_bc') || '/x/thumb.jpg',
    current_setting('test.chat_bc') || '/x/blur.jpg');
  raise exception 'FAILED: a photo pointed at another chat''s files';
exception when check_violation then raise notice 'ok: a photo can only use its own folder';
end $$;

do $$ begin
  insert into public.messages (id, chat_id, sender_id, kind, body)
  values (gen_random_uuid(), current_setting('test.chat_ab')::uuid,
    '00000000-0000-4000-8000-00000000000a', 'text', '   ');
  raise exception 'FAILED: a blank text was saved';
exception when check_violation then raise notice 'ok: CHAT-02 blank text refused';
end $$;

insert into public.messages (id, chat_id, sender_id, kind, body)
values ('10000000-0000-4000-8000-000000000003', current_setting('test.chat_ab')::uuid,
  '00000000-0000-4000-8000-00000000000a', 'text', 'a text');
select pg_temp.expect(
  (select last_activity_at from public.chats where id = current_setting('test.chat_ab')::uuid)
    = (select created_at from public.messages where id = '10000000-0000-4000-8000-000000000003'),
  'a new message moves the chat up');

-- B, the partner, sees everything.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select pg_temp.expect(
  (select count(*) from public.messages where chat_id = current_setting('test.chat_ab')::uuid) = 2,
  'B reads both messages');
select pg_temp.expect(
  (select count(*) from storage.objects where name like current_setting('test.photo_dir') || '%') = 3,
  'B can read the photo files');
select pg_temp.expect(
  (select body from public.chat_previews() where chat_id = current_setting('test.chat_ab')::uuid) = 'a text',
  'chat preview shows the newest message');

do $$ begin
  perform public.delete_message(current_setting('test.msg1')::uuid);
  raise exception 'FAILED: B deleted A''s photo';
exception when no_data_found then raise notice 'ok: DEL-02 B cannot delete A''s photo';
end $$;

do $$ begin
  update public.messages set body = 'changed' where id = current_setting('test.msg1')::uuid;
  raise exception 'FAILED: B edited A''s message';
exception when insufficient_privilege then raise notice 'ok: messages cannot be edited directly';
end $$;

-- C, a stranger to chat_ab, sees and touches nothing (SEC-01, SEC-02).
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
select pg_temp.expect(
  (select count(*) from public.messages where chat_id = current_setting('test.chat_ab')::uuid) = 0,
  'SEC-01 stranger reads no messages');
select pg_temp.expect(
  (select count(*) from public.chat_previews() where chat_id = current_setting('test.chat_ab')::uuid) = 0,
  'SEC-01 stranger gets no preview');
select pg_temp.expect(
  (select count(*) from storage.objects where name = current_setting('test.photo_dir') || 'full.jpg') = 0,
  'SEC-02 stranger cannot read a photo even with its exact path');
select pg_temp.expect(not public.can_read_photo('not-a-uuid/x/full.jpg'), 'a malformed path is refused, not an error');

do $$ begin
  insert into storage.objects (bucket_id, name, owner_id)
  values ('photos', current_setting('test.chat_ab') || '/10000000-0000-4000-8000-000000000009/full.jpg',
    '00000000-0000-4000-8000-00000000000c');
  raise exception 'FAILED: stranger uploaded into another chat';
exception when insufficient_privilege then raise notice 'ok: stranger cannot upload into another chat';
end $$;

do $$ begin
  insert into public.messages (id, chat_id, sender_id, kind, body)
  values (gen_random_uuid(), current_setting('test.chat_ab')::uuid,
    '00000000-0000-4000-8000-00000000000c', 'text', 'hi');
  raise exception 'FAILED: stranger posted into another chat';
exception when insufficient_privilege then raise notice 'ok: stranger cannot post into another chat';
end $$;

do $$ begin
  insert into public.messages (id, chat_id, sender_id, kind, body, reply_to)
  values (gen_random_uuid(), current_setting('test.chat_bc')::uuid,
    '00000000-0000-4000-8000-00000000000c', 'text', 'reply across chats', current_setting('test.msg1')::uuid);
  raise exception 'FAILED: a reply pointed into another chat';
exception when check_violation then raise notice 'ok: a reply must be in the same chat';
end $$;

-- A deletes the photo (DEL-01).
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.expect(
  cardinality(public.delete_message(current_setting('test.msg1')::uuid)) = 3,
  'DEL-01 deleting returns the three files to remove');
select pg_temp.expect(
  cardinality(public.delete_message(current_setting('test.msg1')::uuid)) = 0,
  'deleting twice is harmless');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select pg_temp.expect(
  (select deleted_at is not null and body is null and photo_path is null
   from public.messages where id = current_setting('test.msg1')::uuid),
  'DEL-01 B sees the photo as deleted, with no caption or path');

-- Seen state and the viewer (Phase 4) ---------------------------------------------
-- B sends A two photos, then deletes the second.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select set_config('test.m4', '10000000-0000-4000-8000-000000000004', true);
select set_config('test.m5', '10000000-0000-4000-8000-000000000005', true);

insert into public.messages (id, chat_id, sender_id, kind, photo_path, thumb_path, blur_path)
select m::uuid, current_setting('test.chat_ab')::uuid, '00000000-0000-4000-8000-00000000000b', 'photo',
  current_setting('test.chat_ab') || '/' || m || '/full.jpg',
  current_setting('test.chat_ab') || '/' || m || '/thumb.jpg',
  current_setting('test.chat_ab') || '/' || m || '/blur.jpg'
from unnest(array[current_setting('test.m4'), current_setting('test.m5')]) m;

select pg_temp.expect(public.unseen_count(current_setting('test.chat_ab')::uuid) = 0, 'VIEW-07 your own photos are never unseen');
select pg_temp.expect(public.mark_seen(array[current_setting('test.m4')::uuid]) = 0, 'VIEW-07 your own photos are never marked');
select pg_temp.expect(cardinality(public.delete_message(current_setting('test.m5')::uuid)) = 3, 'B deletes the second photo');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.expect(public.unseen_count(current_setting('test.chat_ab')::uuid) = 1, 'A has one unseen photo');
select pg_temp.expect(
  (select count(*) from public.viewer_photos(current_setting('test.chat_ab')::uuid, true)) = 1,
  'DEL-06 the viewer skips the deleted photo');
select pg_temp.expect(
  (select unseen from public.unseen_counts() where chat_id = current_setting('test.chat_ab')::uuid) = 1,
  'chats list sees one unseen photo');

do $$ begin
  insert into public.messages (id, chat_id, sender_id, kind, photo_path, thumb_path, blur_path, reply_to)
  values ('10000000-0000-4000-8000-000000000006', current_setting('test.chat_ab')::uuid,
    '00000000-0000-4000-8000-00000000000a', 'photo',
    current_setting('test.chat_ab') || '/10000000-0000-4000-8000-000000000006/full.jpg',
    current_setting('test.chat_ab') || '/10000000-0000-4000-8000-000000000006/thumb.jpg',
    current_setting('test.chat_ab') || '/10000000-0000-4000-8000-000000000006/blur.jpg',
    current_setting('test.m5')::uuid);
  raise exception 'FAILED: replied to a deleted photo';
exception when check_violation then raise notice 'ok: REP-02 cannot reply to a deleted photo';
end $$;

-- A stranger can't see or mark anything in chat_ab.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
select pg_temp.expect(public.mark_seen(array[current_setting('test.m4')::uuid]) = 0, 'stranger cannot mark a photo seen');
select pg_temp.expect(
  (select count(*) from public.viewer_photos(current_setting('test.chat_ab')::uuid)) = 0,
  'SEC-01 stranger gets no viewer photos');
select pg_temp.expect(public.unseen_count(current_setting('test.chat_ab')::uuid) = 0, 'stranger has no unseen count');

do $$ begin
  insert into public.message_views (message_id, user_id, chat_id)
  values (current_setting('test.m4')::uuid, '00000000-0000-4000-8000-00000000000c', current_setting('test.chat_ab')::uuid);
  raise exception 'FAILED: wrote a seen row directly';
exception when insufficient_privilege then raise notice 'ok: seen rows are only written by mark_seen';
end $$;

-- A sees the photo.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.expect(public.mark_seen(array[current_setting('test.m4')::uuid]) = 1, 'A marks the photo seen');
select pg_temp.expect(public.mark_seen(array[current_setting('test.m4')::uuid]) = 0, 'marking twice is harmless');
select pg_temp.expect(public.unseen_count(current_setting('test.chat_ab')::uuid) = 0, 'VIEW-08 nothing unseen after seeing it');
select pg_temp.expect(
  (select seen from public.viewer_photos(current_setting('test.chat_ab')::uuid) where id = current_setting('test.m4')::uuid),
  'the viewer knows it was seen');

-- Privacy is your own setting (PRIV-06, SEC-06). B starts with it off.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
update public.chat_members set privacy_mode = false
where chat_id = current_setting('test.chat_ab')::uuid;
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
update public.chat_members set privacy_mode = true
where chat_id = current_setting('test.chat_ab')::uuid;
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select pg_temp.expect(
  (select privacy_mode from public.chat_members
   where chat_id = current_setting('test.chat_ab')::uuid and user_id = '00000000-0000-4000-8000-00000000000a'),
  'A turned privacy on for themselves');
select pg_temp.expect(
  not (select privacy_mode from public.chat_members
   where chat_id = current_setting('test.chat_ab')::uuid and user_id = '00000000-0000-4000-8000-00000000000b'),
  'PRIV-06 B''s own setting is unchanged');

-- Widget tokens (Phase 5) ---------------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select set_config('test.tok1', public.create_widget_token(), true);
select pg_temp.expect(char_length(current_setting('test.tok1')) = 64, 'a widget token is 64 hex characters');
select pg_temp.expect(public.has_widget_token(), 'A has a widget set up');
select set_config('test.tok2', public.create_widget_token(), true);
select pg_temp.expect(current_setting('test.tok1') <> current_setting('test.tok2'), 'each token is new');

do $$ begin
  perform count(*) from public.widget_tokens;
  raise exception 'FAILED: the app could read widget tokens';
exception when insufficient_privilege then raise notice 'ok: widget tokens are unreadable from the app';
end $$;

reset role;
select pg_temp.expect(
  (select count(*) from public.widget_tokens
   where user_id = '00000000-0000-4000-8000-00000000000a' and revoked_at is null) = 1,
  'TOK-02 a second copy revokes the first token');
select pg_temp.expect(
  not exists (select 1 from public.widget_tokens
    where token_hash = encode(extensions.digest(current_setting('test.tok1'), 'sha256'), 'hex')
      and revoked_at is null),
  'TOK-02 the first token no longer works');
select pg_temp.expect(
  not exists (select 1 from public.widget_tokens where token_hash = current_setting('test.tok2')),
  'only the hash is stored, never the token');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select public.revoke_widget_token();
select pg_temp.expect(not public.has_widget_token(), 'TOK-04 reset widget revokes the token');

-- Groups (Phase 7c) ----------------------------------------------------------------
-- B is connected to A and C, so B can make a group of the three.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');

do $$ begin
  perform public.create_group('Roomies', array['00000000-0000-4000-8000-00000000000a']::uuid[]);
  raise exception 'FAILED: a group of two was created';
exception when check_violation then raise notice 'ok: GRP-01 a group needs 3 people';
end $$;

do $$ begin
  perform public.create_group('   ', array['00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000c']::uuid[]);
  raise exception 'FAILED: a group with no name was created';
exception when check_violation then raise notice 'ok: GRP-02 a group needs a name';
end $$;

do $$ begin
  perform public.create_group('Strangers', array['00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000d']::uuid[]);
  raise exception 'FAILED: added someone who is not a connection';
exception when insufficient_privilege then raise notice 'ok: only your connections can be added';
end $$;

select set_config('test.group', public.create_group(' Roomies ',
  array['00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000c',
        '00000000-0000-4000-8000-00000000000b']::uuid[])::text, true);
select pg_temp.expect(
  (select name from public.chats where id = current_setting('test.group')::uuid) = 'Roomies',
  'B made the group; the name is trimmed');
select pg_temp.expect(
  (select count(*) from public.chat_members where chat_id = current_setting('test.group')::uuid) = 3,
  'three members, B counted once');

do $$ begin
  insert into public.chats (type, name) values ('group', 'sneaky');
  raise exception 'FAILED: made a group without the function';
exception when insufficient_privilege then raise notice 'ok: groups are only made through create_group';
end $$;

-- C sends a photo to the group.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
insert into public.messages (id, chat_id, sender_id, kind, photo_path, thumb_path, blur_path)
values ('10000000-0000-4000-8000-000000000007', current_setting('test.group')::uuid,
  '00000000-0000-4000-8000-00000000000c', 'photo',
  current_setting('test.group') || '/10000000-0000-4000-8000-000000000007/full.jpg',
  current_setting('test.group') || '/10000000-0000-4000-8000-000000000007/thumb.jpg',
  current_setting('test.group') || '/10000000-0000-4000-8000-000000000007/blur.jpg');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.expect(
  (select count(*) from public.messages where chat_id = current_setting('test.group')::uuid) = 1,
  'A reads the group photo');
select pg_temp.expect(public.unseen_count(current_setting('test.group')::uuid) = 1, 'GRP-04 A has it unseen');
select pg_temp.expect(
  (select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000c') = 1,
  'group members can see each other''s profile');

-- E isn't in the group.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000e');
select pg_temp.expect(
  (select count(*) from public.messages where chat_id = current_setting('test.group')::uuid) = 0,
  'a non-member reads nothing in the group');

-- A leaves; B and C carry on.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
update public.profiles set widget_chat_id = current_setting('test.group')::uuid
where id = '00000000-0000-4000-8000-00000000000a';
select public.leave_group(current_setting('test.group')::uuid);
select pg_temp.expect(
  (select count(*) from public.messages where chat_id = current_setting('test.group')::uuid) = 0,
  'GRP-05 after leaving, A reads nothing in the group');
select pg_temp.expect(
  (select widget_chat_id from public.profiles where id = '00000000-0000-4000-8000-00000000000a')
    is distinct from current_setting('test.group')::uuid,
  'GRP-05 A''s widget moves off the group');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select pg_temp.expect(
  (select count(*) from public.chat_members where chat_id = current_setting('test.group')::uuid) = 2,
  'B and C are still in the group');

do $$ begin
  perform public.leave_group(current_setting('test.chat_ab')::uuid);
  raise exception 'FAILED: left a direct chat';
exception when no_data_found then raise notice 'ok: you can only leave groups';
end $$;

-- Push subscriptions (Phase 7a) ----------------------------------------------------
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select public.save_push_subscription('https://web.push.apple.com/zz-test-1', 'key', 'secret');
select pg_temp.expect(
  (select count(*) from public.push_subscriptions where endpoint = 'https://web.push.apple.com/zz-test-1') = 1,
  'A saved a subscription');

select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select pg_temp.expect(
  (select count(*) from public.push_subscriptions where endpoint = 'https://web.push.apple.com/zz-test-1') = 0,
  'B cannot see A''s subscription');
select public.delete_push_subscription('https://web.push.apple.com/zz-test-1');
-- Same browser, now signed in as B: it moves to B.
select public.save_push_subscription('https://web.push.apple.com/zz-test-1', 'key2', 'secret2');
select pg_temp.expect(
  (select count(*) from public.push_subscriptions where endpoint = 'https://web.push.apple.com/zz-test-1') = 1,
  'a shared browser moves to whoever signed in last');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.expect(
  (select count(*) from public.push_subscriptions) = 0,
  'A no longer gets that browser''s notifications');

select 'all access checks passed' as result;

rollback;
