/**
 * Demo data for /notices, /events (module 10). Messages copied from
 * src/app/api/notices/** and src/app/api/events/** routes.
 */
import { defineMockCollection, mockDocs, type MockDoc } from "../server";

/**
 * Seeds point at departments and clients by list position (those collections get
 * generated ids and register after this file); saved records hold real ids.
 */
const refs = (path: string, list: unknown): MockDoc[] =>
  (Array.isArray(list) ? list : [])
    .map((value) => (typeof value === "number" ? mockDocs(path)[value] : mockDocs(path).find((doc) => doc._id === value)))
    .filter((doc): doc is MockDoc => Boolean(doc));
const pick = (doc: MockDoc, ...keys: string[]) => Object.fromEntries([["_id", doc._id], ...keys.map((key) => [key, doc[key]])]);

const storage = (name: string) =>
  `https://firebasestorage.googleapis.com/v0/b/windzard-hrms.appspot.com/o/products%2F${encodeURIComponent(name)}?alt=media`;

const at = (days: number, hour: number) => {
  const date = new Date(Date.now() + days * 86_400_000);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

defineMockCollection("/api/notices", {
  seed: [
    {
      name: "Relationship Managers - HDFC Life",
      description: "15 openings, Chennai (Anna Salai)",
      reason: "Graduates with 1-3 years of life insurance sales experience. CTC up to 4.2 LPA plus incentives. Share profiles with the recruitment team by Friday.",
      departments: [1, 2],
      clients: [0],
      files: [storage("HDFC-Life-RM-JD.pdf")],
    },
    {
      name: "Unit Managers - ICICI Prudential",
      description: "8 openings, Mumbai",
      reason: "Agency channel unit managers. Minimum 3 years in insurance agency recruitment. Interviews at the client office on Saturdays.",
      departments: [1],
      clients: [2],
      files: [],
    },
    {
      name: "Attendance policy update",
      description: "Punch-in window from 1 November",
      reason: "The punch-in window closes at 9:45 AM. Late punches after three instances in a month are counted as half-day leave.",
      departments: [0, 1, 2, 3],
      clients: [],
      files: [storage("Attendance-Policy-2026.pdf")],
    },
  ],
  messages: {
    list: "All Notices Fetched Successfully",
    create: "Notice created successfully",
    update: "Notice Update Successfully",
    delete: "Notice deleted successfully",
  },
  // populate('departments').populate('clients', "clientName clientIndustry")
  populate: (doc) => ({
    ...doc,
    departments: refs("/api/departments", doc.departments),
    clients: refs("/api/clients", doc.clients).map((client) => pick(client, "clientName", "clientIndustry")),
  }),
});

defineMockCollection("/api/events", {
  seed: [
    {
      name: "Diwali celebration",
      description: "Office floor 3",
      reason: "Rangoli contest, sweets and team lunch. Families are welcome after 4 PM.",
      eventDate: at(5, 16),
      departments: [0, 1, 2, 3],
      clients: [],
      files: [storage("Diwali-2026-invite.png")],
    },
    {
      name: "Campus drive - Tata AIA",
      description: "Loyola College, Chennai",
      reason: "Walk-in drive for 30 tele-sales advisors. Recruitment team to carry printed assessment sheets.",
      eventDate: at(9, 10),
      departments: [1],
      clients: [1],
      files: [],
    },
    {
      name: "Quarterly town hall",
      description: "All hands, Chennai HQ",
      reason: "Q3 placements review, new client wins and the incentive scheme for Q4.",
      eventDate: at(12, 15),
      departments: [0, 1, 2, 3],
      clients: [],
      files: [storage("Town-Hall-Q3-agenda.pdf")],
    },
  ],
  messages: {
    list: "All Events Fetched Successfully",
    create: "event created successfully",
    update: "event Update Successfully",
    delete: "Event deleted successfully",
  },
  // populate('departments', "name").populate('clients', "clientName")
  populate: (doc) => ({
    ...doc,
    departments: refs("/api/departments", doc.departments).map((department) => pick(department, "name")),
    clients: refs("/api/clients", doc.clients).map((client) => pick(client, "clientName")),
  }),
});
