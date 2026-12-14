import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Profile = Pick<
  Database['public']['Tables']['profiles']['Row'],
  'id' | 'username' | 'display_name' | 'avatar_path' | 'hide_from_search' | 'widget_chat_id'
>;

const PROFILE_COLUMNS = 'id, username, display_name, avatar_path, hide_from_search, widget_chat_id';

/** Emails a 6-digit code. Creates the account the first time (Implementation 1.3). */
export async function sendCode(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) throw error;
}

/** Checks the code. On success Supabase stores the session and the auth gate moves on. */
export async function verifyCode(email: string, token: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Your own profile, or null if you haven't chosen a username yet. Throws on network errors. */
export async function getMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** True if the name is free and allowed. Never says who owns a taken name. */
export async function isUsernameAvailable(name: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('username_available', { name });
  if (error) throw error;
  return data;
}

export class UsernameTakenError extends Error {
  constructor() {
    super('someone just took that one');
  }
}

export class UsernameInvalidError extends Error {
  constructor() {
    super('that username isn’t allowed');
  }
}

/** Saves the username. The database has the final say if two people race for a name (USER-07). */
export async function createProfile(userId: string, username: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .insert({ id: userId, username })
    .select(PROFILE_COLUMNS)
    .single();
  if (error) {
    if (error.code === '23505') {
      // Unique violation on username. A duplicate primary key means the profile
      // already exists (e.g. a double tap), so treat that as success.
      if (error.message.includes('profiles_pkey')) {
        const existing = await getMyProfile(userId);
        if (existing) return existing;
      }
      throw new UsernameTakenError();
    }
    if (error.code === '23514') throw new UsernameInvalidError();
    throw error;
  }
  return data;
}

/** Hides you from username search. Pending requests and invite links still work (CONN-10). */
export async function setHideFromSearch(userId: string, hide: boolean): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ hide_from_search: hide })
    .eq('id', userId)
    .select(PROFILE_COLUMNS)
    .single();
  if (error) throw error;
  return data;
}
