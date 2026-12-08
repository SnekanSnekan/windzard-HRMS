/**
 * Demo data for /attendance (module 6). Messages copied from
 * src/app/api/attendance/** routes. Records are generated around today so the
 * month, today and punch views always have data.
 */
import { archiveBreak } from "@/features/attendance/punch-state";
import type { WorkedTimes } from "@/features/attendance/worked-time";
import { defineMockCollection, defineMockRoute, mockDocs, newMockId, saveMockCollection, type MockDoc } from "../server";

const ATTENDANCE = "/api/attendance";
const USERS = "/api/users/allusers";

// Employee codes for the demo users (used when the users seed carries none)
const demoCodes: Record<string, string> = { "demo-admin": "WZ001", "u-hr": "WZ002", "u-arun": "WZ014" };
const demoIps: Record<string, string> = { "demo-admin": "49.204.130.17", "u-hr": "49.204.130.22", "u-arun": "106.198.42.91" };

const userFields = ["userType", "userCode", "titles", "firstName", "lastName", "email", "workEmail", "mobileNumber", "isAdmin", "isActive", "role"];

/** populate("user", "userType userCode titles firstName lastName email …") */
function populateUser(id: unknown) {
  const user = mockDocs(USERS).find((doc) => doc._id === id);
  if (!user) return null;
  const picked: Record<string, unknown> = Object.fromEntries([["_id", user._id], ...userFields.map((key) => [key, user[key]])]);
  picked.userCode ??= demoCodes[user._id];
  return picked;
}

const populate = (doc: MockDoc) => ({ ...doc, user: populateUser(doc.user) });

/* ---------- seed: working days of the last ~5 weeks ---------- */

const pad = (n: number) => n.toString().padStart(2, "0");
const hours = (from: Date, to: Date) => {
  const ms = to.getTime() - from.getTime();
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor((ms % 3_600_000) / 60_000))}:${pad(Math.floor((ms % 60_000) / 1000))}`;
};

function at(day: Date, hour: number, minute: number, second = 0) {
  const date = new Date(day);
  date.setHours(hour, minute, second, 0);
  return date;
}

/** A small deterministic spread so the times look real but stay stable between reloads */
const jitter = (seed: number, range: number) => Math.abs(Math.sin(seed) * 10_000) % range;

function fullDay(userId: string, day: Date, seed: number): Record<string, unknown> {
  const officeIn = at(day, 9, 10 + Math.floor(jitter(seed, 30)), Math.floor(jitter(seed + 1, 60)));
  const lunchIn = at(day, 13, Math.floor(jitter(seed + 2, 15)), 12);
  const lunchOut = at(day, 13, 35 + Math.floor(jitter(seed + 3, 15)), 40);
  const breakIn = at(day, 16, 20 + Math.floor(jitter(seed + 4, 10)), 5);
  const breakOut = at(day, 16, 35 + Math.floor(jitter(seed + 5, 10)), 51);
  const officeOut = at(day, 18, 15 + Math.floor(jitter(seed + 6, 40)), Math.floor(jitter(seed + 7, 60)));
  return {
    _id: newMockId(),
    user: userId,
    date: officeIn.toISOString(),
    officeIn: officeIn.toISOString(),
    lunchIn: lunchIn.toISOString(),
    lunchOut: lunchOut.toISOString(),
    breakIn: breakIn.toISOString(),
    breakOut: breakOut.toISOString(),
    officeOut: officeOut.toISOString(),
    buttonDisabledOfficeIn: true,
    buttonDisabledLunchIn: true,
    buttonDisabledLunchOut: true,
    buttonDisabledBreakIn: true,
    buttonDisabledBreakOut: true,
    buttonDisabledOfficeOut: true,
    totalWorkingHours: hours(officeIn, officeOut),
    ipAddress: demoIps[userId],
    status: "Present",
    createdAt: officeIn.toISOString(),
    updatedAt: officeOut.toISOString(),
  };
}

function seed() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const records: Record<string, unknown>[] = [];
  const users = ["u-arun", "u-hr", "demo-admin"];

  for (let back = 35; back >= 1; back -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - back);
    if (day.getDay() === 0) continue; // Sunday off
    users.forEach((userId, index) => {
      const seedNo = back * 7 + index;
      if (jitter(seedNo, 100) < 9) return; // the odd leave day
      const record = fullDay(userId, day, seedNo);
      // An admin-edited day: the form stores naive local "YYYY-MM-DDTHH:mm" strings
      if (back === 9 && userId === "u-arun") {
        record.officeOut = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T18:30`;
        record.totalWorkingHours = hours(new Date(record.officeIn as string), at(day, 18, 30));
      }
      // Forgot to punch out: no work hours, so the by-user views show Absent
      if (back === 4 && userId === "u-hr") {
        Object.assign(record, { officeOut: null, totalWorkingHours: null, buttonDisabledOfficeOut: false, breakIn: null, breakOut: null, buttonDisabledBreakIn: false, buttonDisabledBreakOut: false });
      }
      records.push(record);
    });
  }

  // Today: Kavya is back from lunch, Arun has only punched in, the demo admin has not punched yet
  const hr = fullDay("u-hr", today, 1);
  Object.assign(hr, { breakIn: null, breakOut: null, officeOut: null, totalWorkingHours: null, buttonDisabledBreakIn: false, buttonDisabledBreakOut: false, buttonDisabledOfficeOut: false });
  const arun = fullDay("u-arun", today, 2);
  Object.assign(arun, { lunchIn: null, lunchOut: null, breakIn: null, breakOut: null, officeOut: null, totalWorkingHours: null, buttonDisabledLunchIn: false, buttonDisabledLunchOut: false, buttonDisabledBreakIn: false, buttonDisabledBreakOut: false, buttonDisabledOfficeOut: false });
  records.push(hr, arun);

  // routes sort by createdAt descending
  return records.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

defineMockCollection(ATTENDANCE, {
  seed: seed(),
  messages: {
    list: "All attendances fetched successfully",
    create: "attendance created successfully",
    update: "Attendance Updated Successfully",
    delete: "Attendance deleted successfully",
  },
  populate,
});

/* ---------- non-CRUD routes (registered before the by-user route, which has the same shape) ---------- */

const createdBetween = (doc: MockDoc, from: Date, to: Date) => {
  const created = new Date(doc.createdAt).getTime();
  return created >= from.getTime() && created < to.getTime();
};

const todayWindow = () => {
  const today = new Date();
  return [
    new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
  ] as const;
};

defineMockRoute("GET", "/api/attendance/todayattendance", () => {
  const [from, to] = todayWindow();
  return {
    message: "Today's attendances fetched successfully",
    data: mockDocs(ATTENDANCE).filter((doc) => createdBetween(doc, from, to)).map(populate),
  };
});

defineMockRoute("GET", "/api/attendance/todayattendance/:userId", ({ params }) => {
  const [from, to] = todayWindow();
  return {
    message: "Today's Attendance Fetched Successfully",
    data: mockDocs(ATTENDANCE)
      .filter((doc) => doc.user === params.userId && createdBetween(doc, from, to))
      .map(populate),
  };
});

// The param is a USER id. Window as the real route: first of the month up to,
// but excluding, the last day of the month (ledger #10, kept and flagged).
defineMockRoute("GET", "/api/attendance/:userId", ({ params }) => {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    message: "All Attendance Fetched Successfully",
    data: mockDocs(ATTENDANCE)
      .filter((doc) => doc.user === params.userId && createdBetween(doc, first, last))
      .map(populate),
  };
});

// POST: apply the Attendance model defaults, which the generic collection does not know
defineMockRoute("POST", "/api/attendance", ({ body }) => {
  const now = new Date().toISOString();
  const doc: MockDoc = {
    officeOut: null,
    lunchIn: null,
    lunchOut: null,
    breakIn: null,
    breakOut: null,
    buttonDisabledOfficeIn: true,
    buttonDisabledLunchIn: false,
    buttonDisabledLunchOut: false,
    buttonDisabledBreakIn: false,
    buttonDisabledBreakOut: false,
    buttonDisabledOfficeOut: false,
    totalWorkingHours: null,
    ...body,
    // the real route sets this itself (services/attendance.ts PRESENT), so a
    // body without a status — or with a stale one — still opens the day Present
    status: "Present",
    // demo mode makes no ipify call; stand in for the browser's public address
    ipAddress: body.ipAddress || demoIps[String(body.user)] || "49.204.130.17",
    _id: newMockId(),
    createdAt: now,
    updatedAt: now,
  };
  mockDocs(ATTENDANCE).unshift(doc);
  return { message: "attendance created successfully", data: doc };
});

// PUT: a repeat Break In keeps the finished break, as the real route does
defineMockRoute("PUT", "/api/attendance", ({ body }) => {
  const doc = mockDocs(ATTENDANCE).find((item) => item._id === body._id);
  if (doc) Object.assign(doc, body, archiveBreak(doc as WorkedTimes, body), { updatedAt: new Date().toISOString() });
  saveMockCollection(ATTENDANCE);
  return { message: "Attendance Updated Successfully", data: doc ? populate(doc) : null };
});

// GET /api/users (active users, password excluded) feeds the attendance filters
defineMockRoute("GET", "/api/users", () => ({
  message: "All  users fetched successfully",
  data: mockDocs(USERS).map((user) => ({ ...user, userCode: user.userCode ?? demoCodes[user._id] })),
}));
