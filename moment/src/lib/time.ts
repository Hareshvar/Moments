const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * Short time for lists and pills, in the phone's local time (NET-08):
 * "now", "2m", "1h", "Yesterday", "Mon", "12 Dec".
 */
export function shortTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const diff = now.getTime() - then.getTime();

  if (diff < MINUTE) return 'now';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m`;

  const days = Math.round((startOfDay(now) - startOfDay(then)) / DAY);
  if (days === 0) return `${Math.floor(diff / HOUR)}h`;
  if (days === 1) return 'Yesterday';
  if (days < 7) return then.toLocaleDateString(undefined, { weekday: 'short' });
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Time on a photo card: "just now", "5m ago", "2h ago", "Yesterday", "Mon", "12 Dec". */
export function agoTime(iso: string, now: Date = new Date()): string {
  const short = shortTime(iso, now);
  if (short === 'now') return 'just now';
  return /^\d+[mh]$/.test(short) ? `${short} ago` : short;
}

/**
 * "active 2m ago" for the chat header, or null when it would say nothing useful:
 * more than a week ago, or not since you connected (CHAT-12).
 */
export function activeLabel(
  lastActiveAt: string | null | undefined,
  connectedAt: string,
  now: Date = new Date(),
): string | null {
  if (!lastActiveAt) return null;
  const then = Date.parse(lastActiveAt);
  if (Number.isNaN(then) || then < Date.parse(connectedAt)) return null;
  const diff = now.getTime() - then;
  if (diff < 2 * MINUTE) return 'active now';
  if (diff < HOUR) return `active ${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY) return `active ${Math.floor(diff / HOUR)}h ago`;
  if (diff < 7 * DAY) return `active ${Math.floor(diff / DAY)}d ago`;
  return null;
}
