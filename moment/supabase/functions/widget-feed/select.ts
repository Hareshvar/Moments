// What the widget shows, worked out from database rows (Architecture 8.1).
// Pure, so every state can be tested without a server: `node --test` or `deno test`.

/** A photo row from the widget's chat. Texts never reach the widget (CHAT-13, FEED-06). */
export type PhotoRow = {
  id: string;
  sender_id: string;
  body: string | null;
  thumb_path: string | null;
  blur_path: string | null;
  created_at: string;
  /** Set if the photo was deleted. Deleted photos are skipped (DEL-03, FEED-07). */
  deleted_at?: string | null;
  kind?: string;
};

export type FeedInput = {
  myId: string;
  /** Your privacy mode for the widget's chat. Null when there's no widget chat. */
  privacy: boolean;
  /** No widget chat yet (FEED-03). */
  hasChat: boolean;
  /** Recent photos in the chat, any order. */
  photos: PhotoRow[];
  /** Ids of photos you've seen. */
  seenIds: ReadonlySet<string>;
  /** Display names by user id. */
  names: ReadonlyMap<string, string>;
};

export type ReceivedSide = {
  messageId: string;
  /** Storage path to sign: `thumb`, or `blur` with privacy on. */
  imagePath: string | null;
  caption: string | null;
  senderName: string;
  sentAt: string;
  isNew: boolean;
};

export type SentSide = {
  messageId: string;
  imagePath: string | null;
  caption: string | null;
  sentAt: string;
};

export type FeedSelection = {
  state: 'photo' | 'empty';
  privacy: boolean;
  latest: 'received' | 'sent' | null;
  received: ReceivedSide | null;
  newCount: number;
  sent: SentSide | null;
};

function newestFirst(a: PhotoRow, b: PhotoRow): number {
  const ta = Date.parse(a.created_at);
  const tb = Date.parse(b.created_at);
  if (ta !== tb) return tb - ta;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

export function emptyFeed(privacy: boolean): FeedSelection {
  return { state: 'empty', privacy, latest: null, received: null, newCount: 0, sent: null };
}

export function selectFeed(input: FeedInput): FeedSelection {
  const { myId, privacy } = input;
  if (!input.hasChat) return emptyFeed(false);

  const photos = input.photos
    .filter((p) => !p.deleted_at && (p.kind === undefined || p.kind === 'photo'))
    .sort(newestFirst);

  const theirs = photos.filter((p) => p.sender_id !== myId);
  const mine = photos.filter((p) => p.sender_id === myId);
  const r = theirs[0] ?? null;
  const s = mine[0] ?? null;

  if (!r && !s) return emptyFeed(privacy);

  // With privacy on, only the blurred image and no words leave the server (PRIV-02, FEED-09).
  const image = (p: PhotoRow) => (privacy ? p.blur_path : p.thumb_path);
  const caption = (p: PhotoRow) => (privacy ? null : (p.body ?? null));

  // Only other people's unseen photos count (VIEW-07).
  const newCount = theirs.filter((p) => !input.seenIds.has(p.id)).length;

  const received: ReceivedSide | null = r
    ? {
        messageId: r.id,
        imagePath: image(r),
        caption: caption(r),
        senderName: input.names.get(r.sender_id) ?? 'them',
        sentAt: r.created_at,
        isNew: !input.seenIds.has(r.id),
      }
    : null;

  const sent: SentSide | null = s
    ? { messageId: s.id, imagePath: image(s), caption: caption(s), sentAt: s.created_at }
    : null;

  let latest: 'received' | 'sent';
  if (r && s) latest = newestFirst(r, s) <= 0 ? 'received' : 'sent';
  else latest = r ? 'received' : 'sent';

  return { state: 'photo', privacy, latest, received, newCount, sent };
}
