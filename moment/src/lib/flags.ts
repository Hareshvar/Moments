/**
 * The `/dev/kit` gallery is on in development. In a production web build it is
 * off unless EXPO_PUBLIC_SHOW_DEV_KIT=1 (used for the Phase 0 checks on Vercel).
 */
export const devKitEnabled = __DEV__ || process.env.EXPO_PUBLIC_SHOW_DEV_KIT === '1';
