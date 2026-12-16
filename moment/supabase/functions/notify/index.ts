// notify: web push for a new message (Architecture 9, Implementation 7a).
//
// POST { messageId } with the sender's own session (JWT checking stays on). The sender's
// app calls this right after a message is saved. It checks the caller really sent that
// message, then notifies everyone else in the chat. The text is "New moment from
// @username" (or "New message"), never the photo or caption.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { sendPush, type Subscription, type Vapid } from './webpush.ts';

/** Only fresh messages notify, so an old id can't be replayed. */
const MAX_AGE_MS = 10 * 60 * 1000;

function secretKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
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

function vapid(): Vapid | null {
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateJwk = Deno.env.get('VAPID_PRIVATE_JWK');
  const subject = Deno.env.get('VAPID_SUBJECT');
  if (!publicKey || !privateJwk || !subject) return null;
  return { publicKey, privateJwk: JSON.parse(privateJwk), subject };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const keys = vapid();
  if (!keys) return json({ error: 'notifications are not set up' }, 503);

  // Who's calling: the platform already checked the JWT; read the user from it.
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'not signed in' }, 401);
  const { data: who, error: whoError } = await db.auth.getUser(token);
  if (whoError || !who.user) return json({ error: 'not signed in' }, 401);
  const me = who.user.id;

  let messageId: string;
  try {
    messageId = String(((await req.json()) as { messageId?: unknown }).messageId ?? '');
  } catch {
    return json({ error: 'bad request' }, 400);
  }
  if (!/^[0-9a-f-]{36}$/i.test(messageId)) return json({ error: 'bad request' }, 400);

  try {
    const { data: message, error } = await db
      .from('messages')
      .select('id, chat_id, sender_id, kind, created_at, deleted_at')
      .eq('id', messageId)
      .maybeSingle();
    if (error) throw error;
    // Only the sender can trigger it, and only for a fresh, live message.
    if (
      !message ||
      message.sender_id !== me ||
      message.deleted_at ||
      Date.now() - Date.parse(message.created_at) > MAX_AGE_MS
    ) {
      return json({ error: 'not found' }, 404);
    }

    const [chat, members, sender] = await Promise.all([
      db.from('chats').select('type, name').eq('id', message.chat_id).single(),
      db.from('chat_members').select('user_id').eq('chat_id', message.chat_id),
      db.from('profiles').select('username').eq('id', me).single(),
    ]);
    for (const r of [chat, members, sender]) if (r.error) throw r.error;

    // Never the sender (NOTI-03).
    const others = (members.data ?? []).map((m) => m.user_id as string).filter((id) => id !== me);
    if (others.length === 0) return json({ sent: 0 });

    const { data: subs, error: subsError } = await db
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth')
      .in('user_id', others);
    if (subsError) throw subsError;

    const username = sender.data?.username as string;
    const isGroup = chat.data?.type === 'group';
    // A text says only that there's a message, never what it says (NOTI-07).
    const what = message.kind === 'photo' ? 'New moment' : 'New message';
    const payload = {
      title: isGroup ? (chat.data?.name as string) : 'Moment',
      body: `${what} from @${username}`,
      // One notification per chat that updates, not a stack (NOTI-05).
      tag: `moment-${message.chat_id}`,
      // Photos open the viewer for that chat; texts open the chat (NOTI-06).
      url:
        message.kind === 'photo' ? `/view?chatId=${message.chat_id}` : `/chat/${message.chat_id}`,
    };
    const topic = String(message.chat_id).replace(/-/g, '');

    let sent = 0;
    const gone: string[] = [];
    await Promise.all(
      (subs ?? []).map(async (sub: Subscription) => {
        try {
          const status = await sendPush(sub, payload, keys, { topic });
          if (status === 404 || status === 410) gone.push(sub.endpoint);
          else if (status >= 200 && status < 300) sent += 1;
          else console.warn('push rejected', status, new URL(sub.endpoint).host);
        } catch (e) {
          console.warn('push failed', new URL(sub.endpoint).host, e);
        }
      }),
    );

    // The browser unsubscribed or the app was removed (NOTI-04).
    if (gone.length > 0) await db.from('push_subscriptions').delete().in('endpoint', gone);

    return json({ sent, removed: gone.length });
  } catch (e) {
    console.error('notify failed', e);
    return json({ error: 'unavailable' }, 503);
  }
});
