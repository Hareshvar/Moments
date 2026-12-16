import type { Message } from './api';

export type TimelineEntry =
  | { kind: 'single'; message: Message }
  /** A reply shown next to the photo it answers, as one moment (Implementation 7b). */
  | { kind: 'pair'; original: Message; reply: Message };

const isLivePhoto = (m: Message | undefined): m is Message =>
  !!m && m.kind === 'photo' && !m.deletedAt;

/**
 * Groups replies with their originals for the side-by-side layout. Takes messages newest
 * first and returns them in the same order, with each pair placed where the reply is.
 *
 * - The original must be loaded; until it is, the reply shows on its own (PAIR-01).
 * - Only the first reply pairs with an original; later replies show on their own,
 *   with "Replying to" (PAIR-02).
 * - A deleted original or reply means no pair (PAIR-04).
 */
export function pairReplies(newestFirst: Message[]): TimelineEntry[] {
  const byId = new Map(newestFirst.map((m) => [m.id, m]));

  // The oldest loaded reply to each original wins. Walking oldest to newest, the first
  // reply seen for an original is the one.
  // A photo already shown as the reply in one pair can't also anchor another, so a
  // reply to a reply shows on its own.
  const pairReplyFor = new Map<string, string>();
  const usedAsReply = new Set<string>();
  for (let i = newestFirst.length - 1; i >= 0; i--) {
    const m = newestFirst[i];
    if (!isLivePhoto(m) || !m.replyTo) continue;
    if (!isLivePhoto(byId.get(m.replyTo))) continue;
    if (pairReplyFor.has(m.replyTo) || usedAsReply.has(m.replyTo)) continue;
    pairReplyFor.set(m.replyTo, m.id);
    usedAsReply.add(m.id);
  }

  const paired = new Set(pairReplyFor.keys());
  const out: TimelineEntry[] = [];
  for (const m of newestFirst) {
    if (paired.has(m.id)) continue; // Shown inside its pair instead.
    if (m.replyTo && pairReplyFor.get(m.replyTo) === m.id) {
      out.push({ kind: 'pair', original: byId.get(m.replyTo)!, reply: m });
    } else {
      out.push({ kind: 'single', message: m });
    }
  }
  return out;
}
