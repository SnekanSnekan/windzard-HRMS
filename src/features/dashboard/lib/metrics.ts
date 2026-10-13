import type { PersonRef, Task } from "@/queries/dashboard";

export const JOINED_STATUS = "Joined Organisation";

export const isJoined = (task: Task) => task.taskStatus === JOINED_STATUS;
export const isInterview = (task: Task) =>
  (task.taskStatus ?? "").toLowerCase().includes("interview");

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

const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const dayMonthYear = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatRange(range: Range) {
  const last = new Date(range.end.getTime() - 1);
  return `${dayMonth.format(range.start)} – ${dayMonthYear.format(last)}`;
}

export const formatDate = (iso?: string) =>
  iso ? dayMonthYear.format(new Date(iso)) : "-";

/* ---------- numbers ---------- */

export const formatNumber = (value: number) => value.toLocaleString("en-IN");

export const percent = (part: number, whole: number) =>
  whole === 0 ? 0 : (part / whole) * 100;

export const formatPercent = (value: number, digits = 1) =>
  `${value.toFixed(digits)}%`;

/** Percentage change, or null when there is no previous value to compare. */
export const change = (current: number, previous: number) =>
  previous === 0 ? null : ((current - previous) / previous) * 100;

/* ---------- people ---------- */

export const fullName = (person?: PersonRef | null) =>
  [person?.firstName, person?.lastName].filter(Boolean).join(" ") || "Unassigned";

export const shortName = (person?: PersonRef | null) => {
  if (!person?.firstName) return "Unassigned";
  const initial = person.lastName?.charAt(0);
  return initial ? `${person.firstName} ${initial}.` : person.firstName;
};

export const initials = (person?: PersonRef | null) =>
  `${person?.firstName?.charAt(0) ?? ""}${person?.lastName?.charAt(0) ?? ""}`.toUpperCase() ||
  "?";

/* ---------- grouping ---------- */

export type Group<K> = { key: string; label: string; meta: K; tasks: Task[] };

export function groupBy<K>(
  tasks: Task[],
  keyOf: (task: Task) => { key: string; label: string; meta: K } | null
): Group<K>[] {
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
  groupBy(tasks, (task) =>
    task.assignedTo?._id
      ? { key: task.assignedTo._id, label: shortName(task.assignedTo), meta: task.assignedTo }
      : null
  );

export const byClient = (tasks: Task[]) =>
  groupBy(tasks, (task) =>
    task.client?._id
      ? { key: task.client._id, label: task.client.clientName ?? "Client", meta: task.client }
      : null
  );

const cleanSource = (task: Task) => {
  const source = task.sourcedFrom?.trim();
  if (!source || source === "Nil") return null;
  if (/^others?$/i.test(source)) {
    const other = task.sourcedFromOthers?.trim();
    return other && other !== "Nil" ? other : "Other";
  }
  return source;
};

export const bySource = (tasks: Task[]) =>
  groupBy(tasks, (task) => {
    const source = cleanSource(task);
    return source ? { key: source.toLowerCase(), label: source, meta: null } : null;
  });

export const byStatus = (tasks: Task[]) =>
  groupBy(tasks, (task) => {
    const status = task.taskStatus?.trim() || "pending";
    return { key: status.toLowerCase(), label: status, meta: null };
  });

/* ---------- series ---------- */

const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "short" });

export function monthlySeries(tasks: Task[], months = 6, now = new Date()) {
  return Array.from({ length: months }, (_, index) => {
    const range = monthRange(index - months + 1, now);
    const inMonth = tasks.filter((task) => inRange(task.createdAt, range));
    return {
      label: monthLabel.format(range.start),
      range,
      tasks: inMonth.length,
      joined: inMonth.filter(isJoined).length,
    };
  });
}

const DAY = 24 * 60 * 60 * 1000;

/** Equal buckets ending today: `count` buckets of `days` days each. */
export function bucketSeries(tasks: Task[], count: number, days: number, now = new Date()) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const size = days * DAY;
  return Array.from({ length: count }, (_, index) => {
    const range = {
      start: new Date(end - (count - index) * size),
      end: new Date(end - (count - index - 1) * size),
    };
    const inBucket = tasks.filter((task) => inRange(task.createdAt, range));
    return {
      range,
      tasks: inBucket.length,
      joined: inBucket.filter(isJoined).length,
    };
  });
}

/** Last `weeks` weeks, labelled W1…Wn (oldest first). */
export const weeklySeries = (tasks: Task[], weeks = 12, now = new Date()) =>
  bucketSeries(tasks, weeks, 7, now).map((bucket, index) => ({ ...bucket, label: `W${index + 1}` }));
