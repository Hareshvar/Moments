import { useQuery } from '@tanstack/react-query';

import type { Person } from '@/features/connections/api';
import { supabase } from '@/lib/supabase';

export type ChatSummary = {
  id: string;
  type: 'direct' | 'group';
  /** Group name, or null for a direct chat. */
  name: string | null;
  /** Everyone in the chat except you. */
  others: ChatMember[];
  lastActivityAt: string;
  createdAt: string;
};

export type ChatMember = Person & {
  /** For "active 2m ago" in the chat header. */
  lastActiveAt: string | null;
};

/** The newest message in a chat, for its row in the chats list. */
export type ChatPreview = {
  chatId: string;
  kind: 'photo' | 'text';
  /** Caption or text; null for a photo without a caption or a deleted message. */
  text: string | null;
  thumbPath: string | null;
  senderId: string;
  deleted: boolean;
  createdAt: string;
};

export const chatsKeys = {
  all: ['chats'] as const,
  list: ['chats', 'list'] as const,
  previews: ['chats', 'previews'] as const,
  one: (chatId: string) => ['chats', 'one', chatId] as const,
};

const CHAT_COLUMNS =
  'id, type, name, last_activity_at, created_at, chat_members(user_id, profile:profiles(id, username, display_name, avatar_path, last_active_at))';

type ChatRow = {
  id: string;
  type: string;
  name: string | null;
  last_activity_at: string;
  created_at: string;
  chat_members: {
    user_id: string;
    profile: {
      id: string;
      username: string;
      display_name: string | null;
      avatar_path: string | null;
      last_active_at: string | null;
    } | null;
  }[];
};

function toSummary(row: ChatRow, myId: string): ChatSummary {
  return {
    id: row.id,
    type: row.type === 'group' ? 'group' : 'direct',
    name: row.name,
    others: row.chat_members
      .filter((m) => m.user_id !== myId && m.profile)
      .map((m) => ({
        id: m.profile!.id,
        username: m.profile!.username,
        displayName: m.profile!.display_name,
        avatarPath: m.profile!.avatar_path,
        lastActiveAt: m.profile!.last_active_at,
      })),
    lastActivityAt: row.last_activity_at,
    createdAt: row.created_at,
  };
}

/** The name shown for a chat: the group's name, or the other person's name. */
export function chatTitle(chat: ChatSummary): string {
  if (chat.type === 'group' && chat.name) return chat.name;
  const other = chat.others[0];
  if (!other) return 'just you';
  return other.displayName?.trim() || other.username;
}

/** Your chats, newest activity first. Row rules return only chats you belong to. */
export async function listChats(myId: string): Promise<ChatSummary[]> {
  const { data, error } = await supabase
    .from('chats')
    .select(CHAT_COLUMNS)
    .order('last_activity_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw error;
  return (data as ChatRow[]).map((row) => toSummary(row, myId));
}

/** One chat, or null if it doesn't exist or you aren't in it. */
export async function getChat(chatId: string, myId: string): Promise<ChatSummary | null> {
  const { data, error } = await supabase
    .from('chats')
    .select(CHAT_COLUMNS)
    .eq('id', chatId)
    .maybeSingle();
  if (error) throw error;
  return data ? toSummary(data as ChatRow, myId) : null;
}

/** The newest message in each of your chats, by chat id. */
export async function listChatPreviews(): Promise<Map<string, ChatPreview>> {
  const { data, error } = await supabase.rpc('chat_previews');
  if (error) throw error;
  return new Map(
    data.map((row) => [
      row.chat_id,
      {
        chatId: row.chat_id,
        kind: row.kind === 'text' ? 'text' : 'photo',
        text: row.deleted ? null : (row.body ?? null),
        thumbPath: row.deleted ? null : (row.thumb_path ?? null),
        senderId: row.sender_id,
        deleted: row.deleted,
        createdAt: row.created_at,
      } satisfies ChatPreview,
    ]),
  );
}

export function useChatPreviews(myId: string | undefined) {
  return useQuery({
    queryKey: chatsKeys.previews,
    queryFn: listChatPreviews,
    enabled: !!myId,
  });
}

export function useChats(myId: string | undefined) {
  return useQuery({
    queryKey: chatsKeys.list,
    queryFn: () => listChats(myId as string),
    enabled: !!myId,
  });
}

export function useChat(chatId: string | undefined, myId: string | undefined) {
  return useQuery({
    queryKey: chatsKeys.one(chatId ?? ''),
    queryFn: () => getChat(chatId as string, myId as string),
    enabled: !!chatId && !!myId,
  });
}
