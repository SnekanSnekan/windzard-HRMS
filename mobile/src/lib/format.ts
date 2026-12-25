// Formatting in en-IN and IST, as the web (MOBILE-APP-PLAN.md §2.6).

const TZ = 'Asia/Kolkata';

const toDate = (v: string | number | Date | null | undefined): Date | null => {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** The text, or '' when it is blank or only the models' stored placeholder ("nil", "Nil", "null", "n/a"). Display only. */
export function noNil(v: string | null | undefined): string {
  const t = String(v ?? '').trim();
  return /^(nil|null|n\/a)$/i.test(t) ? '' : t;
}

/** 23 Dec 2026 */
export function formatDate(v: string | number | Date | null | undefined): string {
  const d = toDate(v);
  return d ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: TZ }) : '—';
}

/** Tue, 23 Dec */
export function formatDayShort(v: string | number | Date | null | undefined): string {
  const d = toDate(v);
  return d ? d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: TZ }) : '—';
}

/** 09:28 AM */
export function formatTime(v: string | number | Date | null | undefined): string {
  const d = toDate(v);
  return d
    ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ }).toUpperCase()
    : '—';
}

const timeOfDay = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZone: TZ });

/** 09:28:05 AM (the running clock; one shared formatter, as it is called every second) */
export const formatTimeOfDay = (d: Date) => timeOfDay.format(d).toUpperCase();

/** 23 Dec 2026, 4:30 PM */
export const formatDateTime = (v: string | number | Date | null | undefined) =>
  toDate(v) ? `${formatDate(v)}, ${formatTime(v)}` : '—';

/** December 2026 */
export function formatMonth(v: string | number | Date | null | undefined): string {
  const d = toDate(v);
  return d ? d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: TZ }) : '—';
}

/** ₹ 1,25,000.00 — Indian digit grouping. Accepts numbers or numeric strings (payslips store strings). */
export function formatRupees(v: number | string | null | undefined): string {
  const n = typeof v === 'string' ? Number.parseFloat(v.replace(/[,₹\s]/g, '')) : v;
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `₹ ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 4h 12m from milliseconds. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** 04:12:36 from milliseconds (the live timer). */
export function formatClock(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
}

/** yyyy-mm-dd of an instant, in IST. */
export function istDayOf(v: string | number | Date): string {
  const d = toDate(v);
  return d ? new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : '';
}

/** "Good morning" / "Good afternoon" / "Good evening", by the IST hour. */
export function greeting(now = new Date()): string {
  const h = Number(now.toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: TZ }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
