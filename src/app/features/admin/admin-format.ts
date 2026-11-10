/** Display helpers for the admin pages. Pure functions, tested in admin-format.spec.ts. */

/** "2026-11" -> "November 2026". */
export function monthLabel(month: string): string {
  const [year, number] = month.split('-').map(Number);
  if (!year || !number) return month;
  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, number - 1, 1)));
}

/** "2026-11" for the current month, in UTC like the API. */
export function thisMonth(now: Date = new Date()): string {
  return now.toISOString().slice(0, 7);
}

export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** 42 -> "42 s", 90 -> "1 min", 192 -> "3 min 12 s", null -> "". */
export function duration(seconds: number | null | undefined, exact = false): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '';
  const total = Math.round(seconds);
  if (total < 60) return `${total} s`;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (!exact || rest === 0) return `${Math.round(total / 60)} min`;
  return `${minutes} min ${rest} s`;
}

/** 182_000 -> "182k", 21_900 -> "21.9k", 950 -> "950". */
export function tokens(count: number): string {
  if (count < 1000) return String(count);
  const thousands = count / 1000;
  return `${thousands >= 100 ? Math.round(thousands) : Number(thousands.toFixed(1))}k`;
}

/** "Just now", "Today 10:42", "Yesterday", "6 Nov" (local time of the admin). */
export function when(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const minutes = (now.getTime() - then.getTime()) / 60_000;
  if (minutes >= 0 && minutes < 5) return 'Just now';
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(now) - day(then)) / 86_400_000);
  const time = then.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return 'Yesterday';
  return then.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** "2 hours ago", "Today", "3 days ago", "1 week ago" for "last seen". */
export function lastSeen(iso: string | null, now: Date = new Date()): string {
  if (!iso) return '';
  const hours = (now.getTime() - new Date(iso).getTime()) / 3_600_000;
  if (hours < 1) return 'Just now';
  if (hours < 12) return `${Math.floor(hours)} ${Math.floor(hours) === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
}

/** 0.94 -> "94%". */
export function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** A limit typed by an admin: "30", "30.5", "$30.50". Null when it is not a valid amount. */
export function parseLimit(text: string): string | null {
  const clean = text.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(clean)) return null;
  const value = Number(clean);
  return value > 0 && value <= 10_000 ? value.toFixed(2) : null;
}
