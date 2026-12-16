import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Linking from 'expo-linking';

import { profileQueryKey } from '@/features/auth/AuthProvider';
import type { Profile } from '@/features/auth/api';
import { supabase } from '@/lib/supabase';

import { WIDGET_SCRIPT_TEMPLATE } from './script-template';

export const widgetKeys = {
  hasToken: ['widget', 'has-token'] as const,
};

/** The feed the widget reads (Architecture 8.1). */
export function widgetFeedUrl(): string {
  const base = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  return `${base}/functions/v1/widget-feed`;
}

/** True when this copy of the app is running inside Expo Go (development). */
export function runningInExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

/**
 * The Expo Go address of this project, e.g. `exp://192.168.7.12:8081/--`. It only works
 * while the laptop's dev server is running at that address.
 */
export function expoGoAppUrl(): string {
  return Linking.createURL('/view').replace(/\/view$/, '');
}

/**
 * Where widget taps go. Copied from Expo Go, taps open Expo Go, for development and
 * screen recordings. Copied anywhere else, they open the Vercel address, which works
 * when the laptop is off (NET-05).
 */
export function widgetAppUrl(): string {
  if (runningInExpoGo()) return expoGoAppUrl();
  return (process.env.EXPO_PUBLIC_APP_URL ?? '').replace(/\/+$/, '');
}

/** The Scriptable script with your token and addresses filled in. */
export function buildWidgetScript(token: string): string {
  return WIDGET_SCRIPT_TEMPLATE.replace("'__TOKEN__'", JSON.stringify(token))
    .replace("'__FEED_URL__'", JSON.stringify(widgetFeedUrl()))
    .replace("'__APP_URL__'", JSON.stringify(widgetAppUrl()));
}

/** A new token; the previous one stops working (TOK-02). */
export async function createWidgetToken(): Promise<string> {
  const { data, error } = await supabase.rpc('create_widget_token');
  if (error) throw error;
  return data;
}

/** "Reset widget": the current script shows "open Moment to set up again" (TOK-04). */
export async function revokeWidgetToken(): Promise<void> {
  const { error } = await supabase.rpc('revoke_widget_token');
  if (error) throw error;
}

export async function hasWidgetToken(): Promise<boolean> {
  const { data, error } = await supabase.rpc('has_widget_token');
  if (error) throw error;
  return data;
}

export function useHasWidgetToken(enabled: boolean) {
  return useQuery({ queryKey: widgetKeys.hasToken, queryFn: hasWidgetToken, enabled });
}

export function useRevokeWidgetToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeWidgetToken,
    onSuccess: () => queryClient.setQueryData(widgetKeys.hasToken, false),
  });
}

/** Which chat the widget shows. The database only accepts a chat you're in. */
export async function setWidgetChat(userId: string, chatId: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ widget_chat_id: chatId })
    .eq('id', userId);
  if (error) throw error;
}

export function useSetWidgetChat(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (chatId: string) => setWidgetChat(userId as string, chatId),
    onMutate: (chatId) => {
      queryClient.setQueryData<Profile | null>(profileQueryKey(userId), (old) =>
        old ? { ...old, widget_chat_id: chatId } : old,
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey: profileQueryKey(userId) }),
  });
}
