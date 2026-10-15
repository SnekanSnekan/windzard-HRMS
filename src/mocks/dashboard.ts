/**
 * Dashboard fixtures (demo data only).
 *
 * The dashboard is built ahead of the API port (blueprint §13, Phase 4 runs
 * against fixture-backed mocks). Shapes match today's API responses, so the
 * query hooks in src/queries/dashboard.ts can switch to the real routes by
 * swapping their queryFn.
 */
import type {
  AttendanceRecord,
  HrmsEvent,
  Notice,
  PersonRef,
  SessionUser,
  Task,
} from "@/queries/dashboard";

import { demoAccounts } from "@/lib/demo";

const DAY = 24 * 60 * 60 * 1000;

/* deterministic pseudo-random, so the demo looks the same on every load */
let seed = 20261013;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <T,>(items: T[], skew = 1) => items[Math.floor(random() ** skew * items.length)];

// Same identity the app signs in with in demo mode
export const mockCurrentUser: SessionUser = demoAccounts[0].user;

export const mockRecruiters: PersonRef[] = [
  ["rec-arun", "Arun", "Kumar"],
  ["rec-priya", "Priya", "Sharma"],
  ["rec-karthik", "Karthik", "Raj"],
  ["rec-divya", "Divya", "Menon"],
  ["rec-rahul", "Rahul", "Verma"],
  ["rec-sneha", "Sneha", "Pillai"],
].map(([_id, firstName, lastName]) => ({ _id, firstName, lastName }));

const clients = [
  ["cl-hdfc", "HDFC Life"],
  ["cl-tata", "Tata AIA"],
  ["cl-icici", "ICICI Prudential"],
  ["cl-bajaj", "Bajaj Allianz"],
  ["cl-max", "Max Life"],
].map(([_id, clientName]) => ({ _id, clientName }));

const sources = ["Naukri", "LinkedIn", "Indeed", "Referral", "Walk-in", "Apna"];

// Status values as the task forms save them
const statuses = [
  "pending",
  "Followup",
  "Interview Scheduled",
  "Joined Organisation",
  "Call Back Later",
  "Interview Feedback Pending",
  "2nd Followup",
  "Not Interested ",
  "Assessment Link Shared",
];

const now = Date.now();

export const mockTasks: Task[] = Array.from({ length: 1400 }, (_, index) => ({
  _id: `task-${index}`,
  createdAt: new Date(now - Math.floor(random() ** 1.35 * 200 * DAY)).toISOString(),
  taskStatus: pick(statuses, 1.25),
  sourcedFrom: pick(sources, 1.6),
  candidateName: `Candidate ${index + 1}`,
  assignedTo: pick(mockRecruiters, 1.2),
  client: pick(clients, 1.45),
}));

export const mockUsers: SessionUser[] = Array.from({ length: 52 }, (_, index) => ({
  _id: `emp-${index}`,
  firstName: "Employee",
  lastName: String(index + 1),
  userType: index < 3 ? "employer" : "employee",
  isActive: index < 48,
}));

export const mockTodayAttendance: AttendanceRecord[] = mockUsers.slice(0, 41).map((user, index) => ({
  _id: `att-${index}`,
  createdAt: new Date().toISOString(),
  user,
  officeIn: new Date(now - (2 + random() * 2) * 60 * 60 * 1000).toISOString(),
}));

// The signed-in user's punch record for today (mutated by the demo punch clock)
export const mockMyAttendance: AttendanceRecord[] = [
  {
    _id: "att-me",
    createdAt: new Date().toISOString(),
    officeIn: new Date(now - 3.4 * 60 * 60 * 1000).toISOString(),
    lunchIn: new Date(now - 1.1 * 60 * 60 * 1000).toISOString(),
    buttonDisabledLunchIn: true,
  },
];

export const mockNotices: Notice[] = [
  { _id: "n1", name: "Relationship Manager – Chennai", reason: "12 openings · 1–3 yrs · life insurance", files: ["https://example.com/jd-rm.pdf"], createdAt: new Date(now - 1 * DAY).toISOString() },
  { _id: "n2", name: "Telecaller – Coimbatore", reason: "Freshers welcome · Tamil & English", files: [], createdAt: new Date(now - 3 * DAY).toISOString() },
  { _id: "n3", name: "Branch Sales Officer – Madurai", reason: "Bancassurance channel", files: [], createdAt: new Date(now - 6 * DAY).toISOString() },
  { _id: "n4", name: "Agency Development Manager", reason: "Bengaluru · 2–5 yrs", files: [], createdAt: new Date(now - 9 * DAY).toISOString() },
];

export const mockEvents: HrmsEvent[] = [
  { _id: "e1", name: "Diwali celebration", reason: "Office floor 3 · 4 PM", eventDate: new Date(now + 5 * DAY).toISOString(), createdAt: "" },
  { _id: "e2", name: "Quarterly town hall", reason: "All hands, Chennai HQ", eventDate: new Date(now + 12 * DAY).toISOString(), createdAt: "" },
  { _id: "e3", name: "Recruiter training", reason: "Assessment tooling refresher", eventDate: new Date(now + 19 * DAY).toISOString(), createdAt: "" },
];

/** Simulated network latency so loading states are exercised. */
export const mockDelay = <T,>(value: T, ms = 250) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));
