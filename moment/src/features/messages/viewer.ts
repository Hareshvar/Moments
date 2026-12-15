import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import { fetchMessage, type Message } from './api';

/** A photo in the viewer. Deleted ones stay in place as "moment deleted" (DEL-04). */
export type ViewerPhoto = Pick<
  Message,
  | 'id'
  | 'chatId'
  | 'senderId'
  | 'body'
  | 'photoPath'
  | 'thumbPath'
  | 'blurPath'
  | 'replyTo'
  | 'createdAt'
  | 'deletedAt'
  | 'seenByMe'
>;

export type ViewerSet = {
  photos: ViewerPhoto[];
  /** Where to start. */
  startIndex: number;
};

async function viewerPhotos(chatId: string, unseenOnly: boolean): Promise<ViewerPhoto[]> {
  const { data, error } = await supabase.rpc('viewer_photos', {
    for_chat: chatId,
    unseen_only: unseenOnly,
  });
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    chatId: row.chat_id,
    senderId: row.sender_id,
    body: row.body ?? null,
    photoPath: row.photo_path ?? null,
    thumbPath: row.thumb_path ?? null,
    blurPath: row.blur_path ?? null,
    replyTo: row.reply_to ?? null,
    createdAt: row.created_at,
    deletedAt: null,
    seenByMe: row.seen,
  }));
}

/**
 * What the viewer shows (Architecture 7.3):
 * - From the widget: unseen photos newest first; with none, the latest photo (VIEW-03).
 * - From a photo in the chat (`messageId`): the chat's recent photos, starting at that one.
 */
export async function loadViewerSet(
  chatId: string,
  myId: string,
  messageId: string | null,
): Promise<ViewerSet> {
  if (!messageId) {
    const unseen = await viewerPhotos(chatId, true);
    if (unseen.length > 0) return { photos: unseen, startIndex: 0 };
    const recent = await viewerPhotos(chatId, false);
    return { photos: recent.slice(0, 1), startIndex: 0 };
  }

  const recent = await viewerPhotos(chatId, false);
  const index = recent.findIndex((p) => p.id === messageId);
  if (index >= 0) return { photos: recent, startIndex: index };

  // Older than the last 50, or deleted: show just that one.
  const single = await fetchMessage(messageId, myId);
  if (single && single.kind === 'photo' && single.chatId === chatId) {
    return { photos: [single], startIndex: 0 };
  }
  return { photos: recent, startIndex: 0 };
}

/**
 * Loaded once when the viewer opens and then kept still, so a photo arriving while
 * you look doesn't move what's on screen (VIEW-05). New ones wait behind "1 new".
 */
export function useViewerSet(
  chatId: string | undefined,
  myId: string | undefined,
  messageId: string | null,
) {
  return useQuery({
    queryKey: ['viewer', chatId ?? '', messageId ?? 'unseen'],
    queryFn: () => loadViewerSet(chatId as string, myId as string, messageId),
    enabled: !!chatId && !!myId,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
