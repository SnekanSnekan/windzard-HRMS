import { PUNCH_REFUSALS, workedMs, type AttendanceRecord } from '../api/attendance-rules';
import { ALL_USERS, currentUserId, isAdmin, istAt, istDay, userRef } from './db';
import { fail, mockId, ok, on } from './router';

// Demo attendance: ~30 past working days per person (Mon–Fri), a few absent / leave days, and
// today. The demo accounts start today with no punch; colleagues show a mixed "today" for the
// team view. Handlers mirror src/app/api/attendance/** in the web repo: same paths, messages,
// punch-order refusals and 409s. Stamps are taken here (server time), not from the body.

const MSG = {
  listOk: 'All attendances fetched successfully',
  createOk: 'attendance created successfully',
  updateOk: 'Attendance Updated Successfully',
  todayOk: "Today's attendances fetched successfully",
  todayForUserOk: "Today's Attendance Fetched Successfully",
  notFound: 'No attendance found',
  alreadyIn: 'You have already punched Office In for today',
  alreadyOut: "Today's attendance is already closed",
  unauthenticated: 'Please log in to continue',
  forbidden: 'You do not have permission to do this',
};

const pad = (n: number) => String(n).padStart(2, '0');
const hhmmss = (ms: number) => {
  const t = Math.floor(ms / 1000);
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
};
/** Deterministic 0..1 from a string, so the seed looks the same every launch. */
const rand = (seed: string) => {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};
const at = (day: string, minutes: number) => istAt(day, `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`);
const weekday = (day: string) => new Date(`${day}T12:00:00+05:30`).getUTCDay();

function closedDay(userId: string, day: string): AttendanceRecord {
  const r = (k: string) => rand(`${userId}${day}${k}`);
  const inMin = 9 * 60 + 5 + Math.floor(r('in') * 45);
  const lunchIn = 13 * 60 + Math.floor(r('li') * 20);
  const lunchOut = lunchIn + 30 + Math.floor(r('lo') * 20);
  const breakIn = 16 * 60 + Math.floor(r('bi') * 30);
  const breakOut = breakIn + 10 + Math.floor(r('bo') * 10);
  const outMin = 18 * 60 + 10 + Math.floor(r('out') * 50);
  const rec: AttendanceRecord = {
    _id: mockId(),
    user: userId,
    date: at(day, inMin),
    officeIn: at(day, inMin),
    lunchIn: at(day, lunchIn),
    lunchOut: at(day, lunchOut),
    breakIn: at(day, breakIn),
    breakOut: at(day, breakOut),
    officeOut: at(day, outMin),
    breaks: [],
    status: 'Present',
    ipAddress: '103.44.12.8',
    createdAt: at(day, inMin),
    updatedAt: at(day, outMin),
    buttonDisabledOfficeIn: true,
    buttonDisabledLunchIn: true,
    buttonDisabledLunchOut: true,
    buttonDisabledBreakIn: true,
    buttonDisabledBreakOut: true,
    buttonDisabledOfficeOut: true,
  };
  rec.totalWorkingHours = hhmmss(workedMs(rec));
  return rec;
}

function markedDay(userId: string, day: string, status: string): AttendanceRecord {
  const stamp = at(day, 9 * 60);
  return { _id: mockId(), user: userId, date: stamp, status, breaks: [], createdAt: stamp, updatedAt: stamp, totalWorkingHours: null };
}

const records: AttendanceRecord[] = [];

function seed() {
  const today = istDay();
  for (const u of ALL_USERS) {
    let made = 0;
    for (let back = 1; made < 30 && back < 60; back++) {
      const day = istDay(-back);
      const wd = weekday(day);
      if (wd === 0 || wd === 6) continue;
      made++;
      const roll = rand(`${u._id}${day}kind`);
      records.push(roll < 0.05 ? markedDay(u._id, day, 'Absent') : roll < 0.1 ? markedDay(u._id, day, 'On Leave') : closedDay(u._id, day));
    }
  }
  // colleagues' today: one in and on lunch-free day so far, one on leave; the rest not in yet
  const [karthik, divya] = ALL_USERS.slice(2);
  if (karthik) {
    const inAt = at(today, 9 * 60 + 22);
    records.push({ _id: mockId(), user: karthik._id, date: inAt, officeIn: inAt, status: 'Present', breaks: [], createdAt: inAt, updatedAt: inAt, buttonDisabledOfficeIn: true });
  }
  if (divya) records.push(markedDay(divya._id, today, 'On Leave'));
}
seed();

/** The web populates `user` with name fields on every attendance read. */
const populated = (r: AttendanceRecord): AttendanceRecord => ({ ...r, user: userRef(typeof r.user === 'string' ? r.user : r.user._id) });
const ownerOf = (r: AttendanceRecord) => (typeof r.user === 'string' ? r.user : r.user._id);
const isToday = (r: AttendanceRecord) => (r.createdAt ?? '').length > 0 && istDayOfIso(r.createdAt!) === istDay();
const istDayOfIso = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
const newestFirst = (a: AttendanceRecord, b: AttendanceRecord) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

/** Self-service callers see only themselves; an admin sees whoever is asked for, or everyone. */
function scope(requested: string | null): { userId: string | null } | { error: ReturnType<typeof fail> } {
  const me = currentUserId();
  if (!me) return { error: fail(401, MSG.unauthenticated) };
  if (isAdmin()) return { userId: requested || null };
  if (requested && requested !== me) return { error: fail(403, MSG.forbidden) };
  return { userId: me };
}

on('GET', '/api/attendance', ({ query }) => {
  const s = scope(query.get('user'));
  if ('error' in s) return s.error;
  const month = query.get('month');
  const from = query.get('from');
  const to = query.get('to');
  const status = (query.get('status') ?? '').toLowerCase();
  let rows = records.filter((r) => !s.userId || ownerOf(r) === s.userId);
  if (month) rows = rows.filter((r) => istDayOfIso(r.date ?? r.createdAt ?? '').startsWith(month));
  if (from) rows = rows.filter((r) => (r.createdAt ?? '') >= new Date(`${from}T00:00:00.000Z`).toISOString());
  if (to) rows = rows.filter((r) => (r.createdAt ?? '') <= new Date(`${to}T23:59:59.999Z`).toISOString());
  if (status) rows = rows.filter((r) => (r.status ?? '').toLowerCase().startsWith(status));
  rows = [...rows].sort(newestFirst);
  const limit = Number(query.get('limit') ?? 0);
  const page = Math.max(1, Number(query.get('page') ?? 1));
  if (limit > 0) {
    const total = rows.length;
    return ok(rows.slice((page - 1) * limit, page * limit).map(populated), MSG.listOk, { total, page, limit });
  }
  return ok(rows.map(populated), MSG.listOk);
});

on('GET', '/api/attendance/todayattendance', () => {
  const s = scope(null);
  if ('error' in s) return s.error;
  return ok(records.filter((r) => isToday(r) && (!s.userId || ownerOf(r) === s.userId)).map(populated), MSG.todayOk);
});

on('GET', '/api/attendance/todayattendance/:userId', ({ params }) => {
  const s = scope(params.userId ?? null);
  if ('error' in s) return s.error;
  return ok(records.filter((r) => isToday(r) && ownerOf(r) === params.userId).map(populated), MSG.todayForUserOk);
});

on('POST', '/api/attendance', () => {
  const me = currentUserId();
  if (!me) return fail(401, MSG.unauthenticated);
  const existing = records.find((r) => isToday(r) && ownerOf(r) === me);
  if (existing) return { status: 409, body: { message: MSG.alreadyIn, data: populated(existing) } };
  const stamp = new Date().toISOString();
  const rec: AttendanceRecord = {
    _id: mockId(),
    user: me,
    date: stamp,
    officeIn: stamp,
    status: 'Present',
    breaks: [],
    createdAt: stamp,
    updatedAt: stamp,
    buttonDisabledOfficeIn: true,
  };
  records.push(rec);
  return ok(populated(rec), MSG.createOk);
});

const stamped = (v: unknown) => typeof v === 'string' && v.trim() !== '';

/** The web's punchSequenceError, field for field. */
function sequenceError(r: AttendanceRecord, body: Record<string, unknown>): string | null {
  const punching = (f: string) => f in body && stamped(body[f]);
  if (!stamped(r.officeIn) && ['lunchIn', 'breakIn', 'lunchOut', 'breakOut'].some(punching)) return PUNCH_REFUSALS.officeInFirst;
  const onLunch = stamped(r.lunchIn) && !stamped(r.lunchOut);
  const onBreak = stamped(r.breakIn) && !stamped(r.breakOut);
  if (punching('lunchIn')) {
    if (stamped(r.lunchIn)) return PUNCH_REFUSALS.lunchStarted;
    if (onBreak) return PUNCH_REFUSALS.endBreakFirst;
  }
  if (punching('lunchOut')) {
    if (!stamped(r.lunchIn)) return PUNCH_REFUSALS.lunchInFirst;
    if (stamped(r.lunchOut)) return PUNCH_REFUSALS.lunchEnded;
  }
  if (punching('breakIn')) {
    if (onBreak) return PUNCH_REFUSALS.breakOpen;
    if (onLunch) return PUNCH_REFUSALS.endLunchFirst;
  }
  if (punching('breakOut') && !onBreak) return PUNCH_REFUSALS.breakInFirst;
  return null;
}

const PUNCHES = ['officeIn', 'lunchIn', 'lunchOut', 'breakIn', 'breakOut', 'officeOut'] as const;

on('PUT', '/api/attendance', ({ body }) => {
  const me = currentUserId();
  if (!me) return fail(401, MSG.unauthenticated);
  const { _id, status: _ignored, ...rest } = (body ?? {}) as Record<string, unknown> & { _id?: string };
  const rec = records.find((r) => r._id === _id);
  if (!rec) return fail(404, MSG.notFound);
  if (ownerOf(rec) !== me && !isAdmin()) return fail(403, MSG.forbidden);
  if (rec.officeOut) return { status: 409, body: { message: MSG.alreadyOut, data: populated(rec) } };
  if (!isAdmin()) {
    const invalid = sequenceError(rec, rest);
    if (invalid) return { status: 409, body: { message: invalid, data: populated(rec) } };
  }
  const now = new Date().toISOString();
  // server time: every punch in the body is stamped now
  const update: Partial<AttendanceRecord> = {};
  for (const [k, v] of Object.entries(rest)) {
    if ((PUNCHES as readonly string[]).includes(k)) (update as Record<string, unknown>)[k] = stamped(v) ? now : v;
    else if (k.startsWith('buttonDisabled')) (update as Record<string, unknown>)[k] = Boolean(v);
  }
  // a new break keeps the finished one (the web's archiveBreak)
  if (stamped(update.breakIn) && !('breakOut' in rest) && stamped(rec.breakIn) && stamped(rec.breakOut)) {
    update.breaks = [...(rec.breaks ?? []), { breakIn: rec.breakIn, breakOut: rec.breakOut }];
    update.breakOut = null;
    update.buttonDisabledBreakOut = false;
  }
  Object.assign(rec, update, { updatedAt: now });
  if ('officeOut' in rest) {
    rec.buttonDisabledOfficeOut = true;
    rec.totalWorkingHours = hhmmss(workedMs(rec, new Date(now)));
  }
  if (rec.officeIn && (!rec.status || rec.status.toLowerCase() === 'absent')) rec.status = 'Present';
  return ok(populated(rec), MSG.updateOk);
});

// The people directory, which the team view needs for "not in yet". Mirrors GET /api/users/allusers
// (HR-DIR:view): department and designation populated with their names.
on('GET', '/api/users/allusers', () => {
  if (!currentUserId()) return fail(401, MSG.unauthenticated);
  return ok(ALL_USERS, 'All users fetched successfully');
});
