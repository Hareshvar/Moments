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

update public.profiles set widget_chat_id = current_setting('test.chat_ab')::uuid
where id = '00000000-0000-4000-8000-00000000000c';
select pg_temp.expect(false, 'stranger pointed their widget at someone else''s chat')
where (select widget_chat_id from public.profiles where id = '00000000-0000-4000-8000-00000000000c') is not null;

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

select 'all access checks passed' as result;

rollback;
