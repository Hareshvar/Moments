import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';

import { PHOTO_BUCKET } from '@/features/photos/signed-urls';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

type MessageRow = Database['public']['Tables']['messages']['Row'];

export type Message = {
  id: string;
  chatId: string;
  senderId: string;
  kind: 'photo' | 'text';
  /** Caption for a photo, the text for a text. Null once deleted. */
  body: string | null;
  photoPath: string | null;
  thumbPath: string | null;
  blurPath: string | null;
  replyTo: string | null;
  createdAt: string;
  deletedAt: string | null;
};

/** Messages load 30 at a time (CHAT-08). */
export const PAGE_SIZE = 30;

const MESSAGE_COLUMNS =
  'id, chat_id, sender_id, kind, body, photo_path, thumb_path, blur_path, reply_to, created_at, deleted_at';

export const messagesKeys = {
  all: ['messages'] as const,
  chat: (chatId: string) => ['messages', chatId] as const,
};

export type MessagePages = InfiniteData<Message[], Cursor | null>;
type Cursor = { createdAt: string; id: string };

export function toMessage(row: Omit<MessageRow, 'send_ms'>): Message {
  return {
    id: row.id,
    chatId: row.chat_id,
    senderId: row.sender_id,
    kind: row.kind === 'text' ? 'text' : 'photo',
    body: row.body,
    photoPath: row.photo_path,
    thumbPath: row.thumb_path,
    blurPath: row.blur_path,
    replyTo: row.reply_to,
    createdAt: row.created_at,
    deletedAt: row.deleted_at,
  };
}

/** Newest first: by time, then by id, the same on both phones (SEND-09). */
export function compareNewestFirst(a: Message, b: Message): number {
  const ta = Date.parse(a.createdAt);
  const tb = Date.parse(b.createdAt);
  if (ta !== tb) return tb - ta;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/** One page of a chat, newest first, starting after `cursor`. */
export async function listMessages(chatId: string, cursor: Cursor | null): Promise<Message[]> {
  let query = supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .eq('chat_id', chatId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE);

  if (cursor) {
    // Keyset paging: strictly older than the last message shown, ties broken by id.
    const at = `"${cursor.createdAt}"`;
    query = query.or(`created_at.lt.${at},and(created_at.eq.${at},id.lt.${cursor.id})`);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data.map(toMessage);
}

export function useMessages(chatId: string | undefined) {
  return useInfiniteQuery({
    queryKey: messagesKeys.chat(chatId ?? ''),
    queryFn: ({ pageParam }) => listMessages(chatId as string, pageParam),
    initialPageParam: null as Cursor | null,
    getNextPageParam: (lastPage) => {
      if (lastPage.length < PAGE_SIZE) return undefined;
      const last = lastPage[lastPage.length - 1];
      return { createdAt: last.createdAt, id: last.id };
    },
    enabled: !!chatId,
  });
}

// ---------------------------------------------------------------------------
// Cache updates, shared by sending, deleting and Realtime
// ---------------------------------------------------------------------------

/**
 * Adds a message to its chat's first page, or replaces the copy already there.
 * Realtime, the sender's own insert and a second Safari tab can all deliver the same
 * message, so this never makes a duplicate (NET-07).
 */
export function upsertMessageInCache(queryClient: QueryClient, message: Message): void {
  queryClient.setQueryData<MessagePages>(messagesKeys.chat(message.chatId), (old) => {
    if (!old) return old;
    let found = false;
    const pages = old.pages.map((page) =>
      page.map((m) => {
        if (m.id !== message.id) return m;
        found = true;
        return message;
      }),
    );
    if (!found) {
      const [first = [], ...rest] = pages;
      pages.splice(0, pages.length, [message, ...first].sort(compareNewestFirst), ...rest);
    }
    return { ...old, pages };
  });
}

// ---------------------------------------------------------------------------
// Deleting (DEL-01, DEL-02)
// ---------------------------------------------------------------------------

/** Thrown when deleting fails because the phone is offline (DEL-08). */
export async function deleteMessage(message: Message): Promise<void> {
  const { data: paths, error } = await supabase.rpc('delete_message', { message_id: message.id });
  if (error) throw error;

  // The row is already marked deleted for both people. Removing the files is what stops a
  // saved address from ever loading the photo again; try once more if it fails.
  if (paths && paths.length > 0) {
    const bucket = supabase.storage.from(PHOTO_BUCKET);
    const { error: removeError } = await bucket.remove(paths);
    if (removeError) await bucket.remove(paths);
  }
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteMessage,
    onSuccess: (_result, message) => {
      upsertMessageInCache(queryClient, {
        ...message,
        body: null,
        photoPath: null,
        thumbPath: null,
        blurPath: null,
        deletedAt: new Date().toISOString(),
      });
    },
  });
}

// ---------------------------------------------------------------------------
// Sending (used by the outbox)
// ---------------------------------------------------------------------------

export type NewMessage = {
  id: string;
  chatId: string;
  senderId: string;
  kind: 'photo' | 'text';
  body: string | null;
  replyTo: string | null;
  sendMs: number | null;
};

export function photoPaths(chatId: string, messageId: string) {
  const dir = `${chatId}/${messageId}`;
  return {
    full: `${dir}/full.jpg`,
    thumb: `${dir}/thumb.jpg`,
    blur: `${dir}/blur.jpg`,
  } as const;
}

/**
 * Saves the message row. The id comes from the app, so if an earlier try already
 * saved it, this returns that row instead of making a second one (SEND-04).
 */
export async function insertMessage(m: NewMessage): Promise<Message> {
  const paths = m.kind === 'photo' ? photoPaths(m.chatId, m.id) : null;
  const { data, error } = await supabase
    .from('messages')
    .insert({
      id: m.id,
      chat_id: m.chatId,
      sender_id: m.senderId,
      kind: m.kind,
      body: m.body,
      photo_path: paths?.full ?? null,
      thumb_path: paths?.thumb ?? null,
      blur_path: paths?.blur ?? null,
      reply_to: m.replyTo,
      send_ms: m.sendMs,
    })
    .select(MESSAGE_COLUMNS)
    .single();

  if (error) {
    if (error.code === '23505') {
      const existing = await supabase
        .from('messages')
        .select(MESSAGE_COLUMNS)
        .eq('id', m.id)
        .single();
      if (existing.error) throw existing.error;
      return toMessage(existing.data);
    }
    throw error;
  }
  return toMessage(data);
}
