// Side-by-side pairing rules (Edge_Case PAIR-01, PAIR-02, PAIR-04).
// Run with `npm run test:pairs`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Message } from './api.ts';
import { pairReplies } from './pairs.ts';

let clock = 0;
function photo(id: string, extra: Partial<Message> = {}): Message {
  clock += 1;
  return {
    id,
    chatId: 'c',
    senderId: 's',
    kind: 'photo',
    body: null,
    photoPath: `c/${id}/full.jpg`,
    thumbPath: `c/${id}/thumb.jpg`,
    blurPath: `c/${id}/blur.jpg`,
    replyTo: null,
    createdAt: new Date(Date.UTC(2026, 11, 16, 9, clock)).toISOString(),
    deletedAt: null,
    seenByMe: false,
    ...extra,
  };
}

const kinds = (entries: ReturnType<typeof pairReplies>) =>
  entries.map((e) => (e.kind === 'pair' ? `${e.original.id}+${e.reply.id}` : e.message.id));

test('a reply pairs with its original, in the reply’s place', () => {
  const a = photo('a');
  const b = photo('b');
  const r = photo('r', { replyTo: 'a' });
  // Newest first: r, b, a.
  assert.deepEqual(kinds(pairReplies([r, b, a])), ['a+r', 'b']);
});

test('PAIR-01 original not loaded: the reply shows alone', () => {
  const r = photo('r', { replyTo: 'missing' });
  assert.deepEqual(kinds(pairReplies([r])), ['r']);
});

test('PAIR-02 only the first reply pairs; later ones show alone', () => {
  const a = photo('a');
  const r1 = photo('r1', { replyTo: 'a' });
  const r2 = photo('r2', { replyTo: 'a' });
  assert.deepEqual(kinds(pairReplies([r2, r1, a])), ['r2', 'a+r1']);
});

test('PAIR-04 a deleted original leaves the reply alone', () => {
  const a = photo('a', { deletedAt: '2026-12-16T10:00:00Z' });
  const r = photo('r', { replyTo: 'a' });
  assert.deepEqual(kinds(pairReplies([r, a])), ['r', 'a']);
});

test('a reply to a reply shows alone when its original is already in a pair', () => {
  const a = photo('a');
  const r1 = photo('r1', { replyTo: 'a' });
  const r2 = photo('r2', { replyTo: 'r1' });
  // r1 is already inside the a+r1 pair, so r2 can't pair with it and shows alone.
  assert.deepEqual(kinds(pairReplies([r2, r1, a])), ['r2', 'a+r1']);
});

test('texts are never paired', () => {
  const t = photo('t', { kind: 'text', replyTo: null });
  assert.deepEqual(kinds(pairReplies([t])), ['t']);
});
