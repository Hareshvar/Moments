// Tests for the widget feed's selection (Implementation 5.2, Edge_Case FEED-*).
// Run with `npm run test:feed` (Node) or `deno test` in this folder.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { selectFeed, type FeedInput, type PhotoRow } from './select.ts';

const ME = 'me';
const RIYA = 'riya';

function photo(
  id: string,
  sender: string,
  minute: number,
  extra: Partial<PhotoRow> = {},
): PhotoRow {
  return {
    id,
    sender_id: sender,
    body: `caption ${id}`,
    thumb_path: `chat/${id}/thumb.jpg`,
    blur_path: `chat/${id}/blur.jpg`,
    created_at: new Date(Date.UTC(2026, 11, 13, 9, minute)).toISOString(),
    ...extra,
  };
}

function input(photos: PhotoRow[], extra: Partial<FeedInput> = {}): FeedInput {
  return {
    myId: ME,
    privacy: false,
    hasChat: true,
    photos,
    seenIds: new Set(),
    names: new Map([[RIYA, 'Riya']]),
    ...extra,
  };
}

test('FEED-03 no widget chat is empty', () => {
  const feed = selectFeed(input([], { hasChat: false }));
  assert.equal(feed.state, 'empty');
  assert.equal(feed.received, null);
  assert.equal(feed.sent, null);
  assert.equal(feed.newCount, 0);
});

test('empty chat is empty', () => {
  assert.equal(selectFeed(input([])).state, 'empty');
});

test('new photo received: theirs on the left, yours on the right, latest is received', () => {
  const feed = selectFeed(input([photo('a', ME, 1), photo('b', RIYA, 5)]));
  assert.equal(feed.state, 'photo');
  assert.equal(feed.latest, 'received');
  assert.equal(feed.received?.messageId, 'b');
  assert.equal(feed.received?.senderName, 'Riya');
  assert.equal(feed.received?.imagePath, 'chat/b/thumb.jpg');
  assert.equal(feed.received?.caption, 'caption b');
  assert.equal(feed.received?.isNew, true);
  assert.equal(feed.sent?.messageId, 'a');
});

test('you just sent: latest is sent, received unchanged', () => {
  const feed = selectFeed(input([photo('a', RIYA, 1), photo('b', ME, 5)]));
  assert.equal(feed.latest, 'sent');
  assert.equal(feed.sent?.messageId, 'b');
  assert.equal(feed.received?.messageId, 'a');
});

test('FEED-04 only your photos: received is null, latest is sent', () => {
  const feed = selectFeed(input([photo('a', ME, 1)]));
  assert.equal(feed.received, null);
  assert.equal(feed.latest, 'sent');
  assert.equal(feed.newCount, 0);
});

test('FEED-05 only their photos: sent is null, latest is received', () => {
  const feed = selectFeed(input([photo('a', RIYA, 1)]));
  assert.equal(feed.sent, null);
  assert.equal(feed.latest, 'received');
});

test('FEED-06 CHAT-13 texts are ignored', () => {
  const feed = selectFeed(
    input([photo('a', RIYA, 1), photo('t', RIYA, 9, { kind: 'text', thumb_path: null })]),
  );
  assert.equal(feed.received?.messageId, 'a');
  assert.equal(feed.newCount, 1);
});

test('FEED-07 DEL-03 a deleted latest photo falls back to the previous one', () => {
  const feed = selectFeed(
    input([photo('a', RIYA, 1), photo('b', RIYA, 5, { deleted_at: '2026-12-13T10:00:00Z' })]),
  );
  assert.equal(feed.received?.messageId, 'a');
  assert.equal(feed.newCount, 1);
});

test("newCount counts only other people's unseen photos (VIEW-07, FEED-08)", () => {
  const photos = [
    photo('a', RIYA, 1),
    photo('b', RIYA, 2),
    photo('c', RIYA, 3),
    photo('d', RIYA, 4),
    photo('e', RIYA, 5),
    photo('m1', ME, 6),
    photo('m2', ME, 7),
  ];
  const feed = selectFeed(input(photos, { seenIds: new Set(['a', 'm1']) }));
  assert.equal(feed.newCount, 4);
});

test('seen latest photo is not new', () => {
  const feed = selectFeed(input([photo('a', RIYA, 1)], { seenIds: new Set(['a']) }));
  assert.equal(feed.received?.isNew, false);
  assert.equal(feed.newCount, 0);
});

test('FEED-09 PRIV-02 privacy never returns a clear image or a caption', () => {
  const feed = selectFeed(input([photo('a', RIYA, 1), photo('b', ME, 2)], { privacy: true }));
  assert.equal(feed.privacy, true);
  for (const side of [feed.received, feed.sent]) {
    assert.ok(side);
    assert.ok(side.imagePath?.endsWith('/blur.jpg'), `expected blur, got ${side.imagePath}`);
    assert.ok(!side.imagePath?.includes('thumb'));
    assert.ok(!side.imagePath?.includes('full'));
    assert.equal(side.caption, null);
  }
});

test('same time: ordered by id, the same everywhere', () => {
  const feed = selectFeed(input([photo('a', RIYA, 1), photo('b', ME, 1)]));
  // "b" sorts newer than "a" at the same time.
  assert.equal(feed.latest, 'sent');
});

test('unknown sender name falls back', () => {
  const feed = selectFeed(input([photo('a', 'someone', 1)]));
  assert.equal(feed.received?.senderName, 'them');
});
