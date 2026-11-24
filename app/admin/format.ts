// Fixed time zone so server and browser render identical dates (no hydration mismatch).
const dateFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Karachi',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : dateFmt.format(d);
}

/** Whole days from today until a YYYY-MM-DD date (negative = overdue). */
export function daysUntil(ymd: string | null | undefined): number | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const target = Date.parse(`${ymd}T00:00:00+05:00`);
  const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' }) + 'T00:00:00+05:00').getTime();
  return Math.round((target - today) / 86_400_000);
}

export function isOpenOrder(status: string) {
  return status !== 'Delivered' && status !== 'Cancelled';
}

export function statusClass(status: string) {
  return `badge_${status.replace(/\s+/g, '')}`;
}
