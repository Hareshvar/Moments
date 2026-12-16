// widget-feed: what the Scriptable widget shows (Architecture 8.1).
//
// GET with header `x-widget-token`. Deployed with JWT checking off, because the widget
// has no login: it proves itself with its own token, whose SHA-256 hash is stored in
// `widget_tokens`. The token can read this feed and nothing else.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { emptyFeed, selectFeed, type FeedSelection, type PhotoRow } from './select.ts';

/** Image addresses expire after 10 minutes; the widget downloads them in the same run (WID-03). */
const URL_SECONDS = 600;
/** Enough history for a real unseen count (FEED-08); the badge caps at "+9" anyway. */
const PHOTO_WINDOW = 200;

function secretKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  // Newer projects also expose the secret keys as JSON.
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    const first = parsed.default ?? Object.values(parsed)[0];
    if (first) return first;
  }
  throw new Error('no secret key');
}

const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The response shape from Architecture 8.1, with signed `imageUrl`s. */
async function withImageUrls(feed: FeedSelection) {
  const paths = [feed.received?.imagePath, feed.sent?.imagePath].filter((p): p is string => !!p);
  let urls = new Map<string, string>();
  if (paths.length > 0) {
    const { data, error } = await db.storage.from('photos').createSignedUrls(paths, URL_SECONDS);
    // If signing fails, send the rest without images; the widget keeps its cached ones (FEED-11).
    if (!error && data) {
      urls = new Map(data.flatMap((d) => (d.signedUrl && d.path ? [[d.path, d.signedUrl]] : [])));
    }
  }
  const url = (p: string | null) => (p ? (urls.get(p) ?? null) : null);

  return {
    state: feed.state,
    privacy: feed.privacy,
    latest: feed.latest,
    received: feed.received
      ? {
          messageId: feed.received.messageId,
          imageUrl: url(feed.received.imagePath),
          caption: feed.received.caption,
          senderName: feed.received.senderName,
          sentAt: feed.received.sentAt,
          isNew: feed.received.isNew,
        }
      : null,
    newCount: feed.newCount,
    sent: feed.sent
      ? {
          messageId: feed.sent.messageId,
          imageUrl: url(feed.sent.imagePath),
          caption: feed.sent.caption,
          sentAt: feed.sent.sentAt,
        }
      : null,
  };
}

Deno.serve(async (req) => {
  if (req.method !== 'GET') return json({ error: 'method not allowed' }, 405);

  // A missing, wrong or revoked token all look the same (FEED-01, FEED-02).
  const token = req.headers.get('x-widget-token')?.trim();
  if (!token || token.length > 200) return json({ state: 'revoked' }, 401);

  try {
    const hash = await sha256Hex(token);
    const { data: tokenRow, error: tokenError } = await db
      .from('widget_tokens')
      .select('user_id')
      .eq('token_hash', hash)
      .is('revoked_at', null)
      .maybeSingle();
    if (tokenError) throw tokenError;
    if (!tokenRow) return json({ state: 'revoked' }, 401);
    const me = tokenRow.user_id as string;

    const { data: profile, error: profileError } = await db
      .from('profiles')
      .select('widget_chat_id')
      .eq('id', me)
      .maybeSingle();
    if (profileError) throw profileError;
    const chatId = profile?.widget_chat_id as string | null | undefined;
    if (!chatId) return json(await withImageUrls(emptyFeed(false)));

    // Membership, photos and your seen rows, all at once (FEED-10).
    const [member, photos, views, people] = await Promise.all([
      db
        .from('chat_members')
        .select('privacy_mode')
        .eq('chat_id', chatId)
        .eq('user_id', me)
        .maybeSingle(),
      db
        .from('messages')
        .select('id, sender_id, body, thumb_path, blur_path, created_at, deleted_at, kind')
        .eq('chat_id', chatId)
        .eq('kind', 'photo')
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(PHOTO_WINDOW),
      db.from('message_views').select('message_id').eq('chat_id', chatId).eq('user_id', me),
      db
        .from('chat_members')
        .select('user_id, profile:profiles(username, display_name)')
        .eq('chat_id', chatId),
    ]);
    for (const r of [member, photos, views, people]) if (r.error) throw r.error;
    // No longer in that chat: nothing to show.
    if (!member.data) return json(await withImageUrls(emptyFeed(false)));

    const names = new Map<string, string>();
    for (const row of (people.data ?? []) as {
      user_id: string;
      profile: { username: string; display_name: string | null } | null;
    }[]) {
      if (row.profile) {
        names.set(row.user_id, row.profile.display_name?.trim() || row.profile.username);
      }
    }

    const feed = selectFeed({
      myId: me,
      privacy: member.data.privacy_mode === true,
      hasChat: true,
      photos: (photos.data ?? []) as PhotoRow[],
      seenIds: new Set((views.data ?? []).map((v: { message_id: string }) => v.message_id)),
      names,
    });

    return json(await withImageUrls(feed));
  } catch (error) {
    console.error('widget-feed failed', error);
    return json({ error: 'unavailable' }, 503);
  }
});
