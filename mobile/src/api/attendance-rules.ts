// Pure attendance rules and types, with no imports, so the demo engine can use them while it
// loads (src/mock/attendance.ts) without a cycle through the API client.

export type BreakSpan = { breakIn?: string | null; breakOut?: string | null };

export type AttendanceUser = {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  userCode?: string;
};

export type AttendanceRecord = {
  _id: string;
  user: AttendanceUser | string;
  date?: string | null;
  officeIn?: string | null;
  lunchIn?: string | null;
  lunchOut?: string | null;
  breakIn?: string | null;
  breakOut?: string | null;
  officeOut?: string | null;
  breaks?: BreakSpan[] | null;
  totalWorkingHours?: string | null;
  status?: string | null;
  ipAddress?: string | null;
  createdAt?: string;
  updatedAt?: string;
  buttonDisabledOfficeIn?: boolean;
  buttonDisabledLunchIn?: boolean;
  buttonDisabledLunchOut?: boolean;
  buttonDisabledBreakIn?: boolean;
  buttonDisabledBreakOut?: boolean;
  buttonDisabledOfficeOut?: boolean;
};

export type PunchField = 'officeIn' | 'lunchIn' | 'lunchOut' | 'breakIn' | 'breakOut' | 'officeOut';

const stamped = (v: string | null | undefined): v is string => typeof v === 'string' && v.trim() !== '';

/** Net worked ms up to `until`, minus lunch and breaks — the web's shared workedMs, line for line. */
export function workedMs(record: Partial<AttendanceRecord> | null | undefined, until: Date = new Date()): number {
  if (!record?.officeIn) return 0;
  const startedAt = new Date(record.officeIn).getTime();
  const endAt = (record.officeOut ? new Date(record.officeOut) : until).getTime();
  if (!Number.isFinite(startedAt) || !Number.isFinite(endAt)) return 0;
  let ms = endAt - startedAt;
  const pauses: [string | null | undefined, string | null | undefined][] = [
    [record.lunchIn, record.lunchOut],
    ...(record.breaks ?? []).map((b): [string | null | undefined, string | null | undefined] => [b.breakIn, b.breakOut]),
    [record.breakIn, record.breakOut],
  ];
  for (const [pausedAt, resumedAt] of pauses) {
    if (!pausedAt) continue;
    const from = new Date(pausedAt).getTime();
    if (!Number.isFinite(from)) continue;
    const to = resumedAt ? new Date(resumedAt).getTime() : endAt;
    if (!Number.isFinite(to)) continue;
    ms -= Math.max(0, Math.min(to, endAt) - Math.max(from, startedAt));
  }
  return Math.max(0, ms);
}

/** The web's refusal texts (PUNCH_REFUSALS). */
export const PUNCH_REFUSALS = {
  officeInFirst: 'Punch Office In first',
  lunchStarted: 'Lunch has already been started today',
  endBreakFirst: 'End the break before starting lunch',
  lunchInFirst: 'Punch Lunch In first',
  lunchEnded: 'Lunch has already been ended today',
  breakOpen: 'End the current break first',
  endLunchFirst: 'End lunch before starting a break',
  breakInFirst: 'Punch Break In first',
  dayClosed: 'The day is closed',
} as const;

export type PunchState = {
  closed: boolean;
  onLunch: boolean;
  onBreak: boolean;
  /** What each punch would answer now: null = allowed, else the refusal text. */
  refusal: Record<PunchField, string | null>;
};

/** Mirrors the web's pauseState + punchAvailability. */
export function punchState(record: AttendanceRecord | null | undefined): PunchState {
  const none = { officeIn: null, lunchIn: null, lunchOut: null, breakIn: null, breakOut: null, officeOut: null };
  if (!record || !stamped(record.officeIn)) {
    const r = PUNCH_REFUSALS.officeInFirst;
    return { closed: false, onLunch: false, onBreak: false, refusal: { ...none, lunchIn: r, lunchOut: r, breakIn: r, breakOut: r, officeOut: r } };
  }
  const closed = Boolean(record.buttonDisabledOfficeOut || stamped(record.officeOut));
  const onLunch = stamped(record.lunchIn) && !stamped(record.lunchOut);
  const onBreak = stamped(record.breakIn) && !stamped(record.breakOut);
  const lunchInDone = Boolean(record.buttonDisabledLunchIn) || stamped(record.lunchIn);
  const alreadyIn = 'You have already punched Office In for today';
  if (closed) {
    const r = PUNCH_REFUSALS.dayClosed;
    return { closed, onLunch: false, onBreak: false, refusal: { officeIn: alreadyIn, lunchIn: r, lunchOut: r, breakIn: r, breakOut: r, officeOut: r } };
  }
  return {
    closed,
    onLunch,
    onBreak,
    refusal: {
      officeIn: alreadyIn,
      lunchIn: lunchInDone ? PUNCH_REFUSALS.lunchStarted : onBreak ? PUNCH_REFUSALS.endBreakFirst : null,
      lunchOut: onLunch ? null : stamped(record.lunchIn) ? PUNCH_REFUSALS.lunchEnded : PUNCH_REFUSALS.lunchInFirst,
      breakIn: onBreak ? PUNCH_REFUSALS.breakOpen : onLunch ? PUNCH_REFUSALS.endLunchFirst : null,
      breakOut: onBreak ? null : PUNCH_REFUSALS.breakInFirst,
      officeOut: null,
    },
  };
}

/** Present / Absent as the record says (the web's attendanceStatus). */
export function attendanceStatus(r: Pick<AttendanceRecord, 'status' | 'officeIn'>): string {
  const stored = String(r.status ?? '').trim();
  if (stored) return stored;
  return r.officeIn ? 'Present' : 'Absent';
}

export type StatusTone = 'success' | 'danger' | 'warning' | 'neutral' | 'info';

export function statusTone(status: string): StatusTone {
  const s = status.toLowerCase();
  if (s === 'present') return 'success';
  if (s === 'absent') return 'danger';
  if (s.includes('leave') || s.includes('half')) return 'warning';
  if (s.includes('auto')) return 'neutral';
  return 'info';
}

