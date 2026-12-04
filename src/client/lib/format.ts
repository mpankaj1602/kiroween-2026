/** Format a duration for the owner. Demo mode (1 day = 1 second) shows seconds. */
export function formatDuration(ms: number, demo: boolean): string {
  const total = Math.max(0, Math.round(ms / 1000));
  if (demo || total < 60) return `${total}s`;
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function formatDate(ms: number): string {
  return new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** "Sun 3 Jan, 08:12": the status line's absolute date and time (British English, like the copy). */
export function formatEventDate(ms: number): string {
  return new Date(ms).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
}

/** "Tue 5 Jan": a short date for lists and line labels. */
export function formatShortDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
