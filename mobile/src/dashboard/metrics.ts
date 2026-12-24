import type { PersonRef, Task } from '../api/dashboard';

// Copied from the web's src/features/dashboard/lib/metrics.ts (pure functions, same results).

export const JOINED_STATUS = 'Joined Organisation';

export const isJoined = (task: Task) => task.taskStatus === JOINED_STATUS;
export const isInterview = (task: Task) => (task.taskStatus ?? '').toLowerCase().includes('interview');
export const isDropped = (task: Task) => /not interested|not suitable|not attended|not cleared/i.test(task.taskStatus ?? '');
export const isPending = (task: Task) => (task.taskStatus ?? '').trim().toLowerCase() in { '': 1, pending: 1 };
export const isFollowUp = (task: Task) => /follow/i.test(task.taskStatus ?? '');

/* ---------- dates ---------- */

export type Range = { start: Date; end: Date };

export function monthRange(offset = 0, from = new Date()): Range {
  const start = new Date(from.getFullYear(), from.getMonth() + offset, 1);
  const end = new Date(from.getFullYear(), from.getMonth() + offset + 1, 1);
  return { start, end };
}

export const inRange = (iso: string, range: Range) => {
  const time = new Date(iso).getTime();
  return time >= range.start.getTime() && time < range.end.getTime();
};

const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const dayMonthYear = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function formatRange(range: Range) {
  const last = new Date(range.end.getTime() - 1);
  return `${dayMonth.format(range.start)} – ${dayMonthYear.format(last)}`;
}

/* ---------- period filter (replaces the on/off Timeframe switch) ---------- */

export type Period =
  | 'all'
  | 'this-month'
  | 'last-month'
  | 'last-3-months'
  | 'last-6-months'
  | 'this-year'
  | `month:${string}`;

export const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'last-3-months', label: 'Last 3 months' },
  { value: 'last-6-months', label: 'Last 6 months' },
  { value: 'this-year', label: 'This year' },
];

/** 'month:2026-11' — one chosen calendar month. */
export const isMonthPeriod = (period: string): period is `month:${string}` => /^month:\d{4}-\d{2}$/.test(period);

/**
 * The tasks window for a period, and the window of the same length right before
 * it (what 'vs prev.' compares against). `null` for All time: no window, no
 * comparison. Calendar months in local time, like monthRange.
 */
export function periodRanges(period: Period, now = new Date()): { range: Range | null; previous: Range | null } {
  const span = (year: number, month: number, count: number) => ({
    range: { start: new Date(year, month, 1), end: new Date(year, month + count, 1) },
    previous: { start: new Date(year, month - count, 1), end: new Date(year, month, 1) },
  });
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (period) {
    case 'this-month':
      return span(y, m, 1);
    case 'last-month':
      return span(y, m - 1, 1);
    case 'last-3-months':
      return span(y, m - 2, 3);
    case 'last-6-months':
      return span(y, m - 5, 6);
    case 'this-year':
      return span(y, 0, 12);
    default: {
      if (isMonthPeriod(period)) {
        const [yy = y, mm = m + 1] = period.slice(6).split('-').map(Number);
        return span(yy, mm - 1, 1);
      }
      return { range: null, previous: null };
    }
  }
}

export const formatDate = (iso?: string) => (iso ? dayMonthYear.format(new Date(iso)) : '-');
export const formatDayMonth = (d: Date) => dayMonth.format(d);

/* ---------- numbers ---------- */

export const formatNumber = (value: number) => value.toLocaleString('en-IN');
export const percent = (part: number, whole: number) => (whole === 0 ? 0 : (part / whole) * 100);
export const formatPercent = (value: number, digits = 1) => `${value.toFixed(digits)}%`;
/** Percentage change, or null when there is no previous value to compare. */
export const change = (current: number, previous: number) => (previous === 0 ? null : ((current - previous) / previous) * 100);

/* ---------- people ---------- */

export const fullName = (person?: PersonRef | null) => [person?.firstName, person?.lastName].filter(Boolean).join(' ') || 'Unassigned';

export const shortName = (person?: PersonRef | null) => {
  if (!person?.firstName) return 'Unassigned';
  const initial = person.lastName?.charAt(0);
  return initial ? `${person.firstName} ${initial}.` : person.firstName;
};

export const initialsOf = (person?: PersonRef | null) =>
  `${person?.firstName?.charAt(0) ?? ''}${person?.lastName?.charAt(0) ?? ''}`.toUpperCase() || '?';

/* ---------- grouping ---------- */

export type Group<K> = { key: string; label: string; meta: K; tasks: Task[] };

export function groupBy<K>(tasks: Task[], keyOf: (task: Task) => { key: string; label: string; meta: K } | null): Group<K>[] {
  const groups = new Map<string, Group<K>>();
  for (const task of tasks) {
    const id = keyOf(task);
    if (!id) continue;
    const group = groups.get(id.key) ?? { ...id, tasks: [] };
    group.tasks.push(task);
    groups.set(id.key, group);
  }
  return [...groups.values()].sort((a, b) => b.tasks.length - a.tasks.length);
}

export const byRecruiter = (tasks: Task[]) =>
  groupBy<PersonRef>(tasks, (task) =>
    task.assignedTo?._id ? { key: task.assignedTo._id, label: shortName(task.assignedTo), meta: task.assignedTo } : null,
  );

export const byClient = (tasks: Task[]) =>
  groupBy<unknown>(tasks, (task) =>
    task.client?._id ? { key: task.client._id, label: task.client.clientName ?? 'Client', meta: task.client } : null,
  );

const cleanSource = (task: Task) => {
  const source = task.sourcedFrom?.trim();
  if (!source || source === 'Nil') return null;
  if (/^others?$/i.test(source)) {
    const other = task.sourcedFromOthers?.trim();
    return other && other !== 'Nil' ? other : 'Other';
  }
  return source;
};

export const bySource = (tasks: Task[]) =>
  groupBy<null>(tasks, (task) => {
    const source = cleanSource(task);
    return source ? { key: source.toLowerCase(), label: source, meta: null } : null;
  });

export const byStatus = (tasks: Task[]) =>
  groupBy<null>(tasks, (task) => {
    const status = task.taskStatus?.trim() || 'pending';
    return { key: status.toLowerCase(), label: status, meta: null };
  });

/* ---------- series ---------- */

const monthLabelFmt = new Intl.DateTimeFormat('en-IN', { month: 'short' });
export const monthLabel = (d: Date) => monthLabelFmt.format(d);

export function monthlySeries(tasks: Task[], months = 6, now = new Date()) {
  return Array.from({ length: months }, (_, index) => {
    const range = monthRange(index - months + 1, now);
    const inMonth = tasks.filter((task) => inRange(task.createdAt, range));
    return { label: monthLabel(range.start), range, tasks: inMonth.length, joined: inMonth.filter(isJoined).length };
  });
}

const DAY = 24 * 60 * 60 * 1000;

/** Equal buckets ending today: `count` buckets of `days` days each. */
export function bucketSeries(tasks: Task[], count: number, days: number, now = new Date()) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const size = days * DAY;
  return Array.from({ length: count }, (_, index) => {
    const range = { start: new Date(end - (count - index) * size), end: new Date(end - (count - index - 1) * size) };
    const inBucket = tasks.filter((task) => inRange(task.createdAt, range));
    return { range, tasks: inBucket.length, joined: inBucket.filter(isJoined).length };
  });
}
