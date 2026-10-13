/**
 * Demo data for /sales-tasks (module 9). Messages copied from
 * src/app/api/sales-tasks/route.js and [salesTaskId]/route.js.
 */
import { defineMockCollection, defineMockRoute, mockDocs, type MockDoc } from "../server";

/**
 * Seeds point at clients and sales statuses by list position (those collections
 * get generated ids and register after this file); saved records hold real ids.
 */
const ref = (path: string, value: unknown): MockDoc | null =>
  typeof value === "number" ? (mockDocs(path)[value] ?? null) : (mockDocs(path).find((doc) => doc._id === value) ?? null);
const pick = (doc: MockDoc | null, ...keys: string[]) =>
  doc ? Object.fromEntries([["_id", doc._id], ...keys.map((key) => [key, doc[key]])]) : null;

const storage = (name: string) =>
  `https://firebasestorage.googleapis.com/v0/b/windzard-hrms.appspot.com/o/products%2F${encodeURIComponent(name)}?alt=media`;

const day = 86_400_000;
const dateOnly = (offset: number) => `${new Date(Date.now() + offset * day).toISOString().slice(0, 10)}T00:00:00.000Z`;

defineMockCollection("/api/sales-tasks", {
  seed: [
    {
      date: dateOnly(2),
      client: 0,
      salesStatus: 1,
      assignedTo: "u-arun",
      assignedBy: "demo-admin",
      files: [storage("HDFC-Life-staffing-proposal.pdf")],
      remarks: "Sent revised proposal for 25 tele-sales advisors, Anna Salai branch. Follow up with HR head on Friday.",
    },
    {
      date: dateOnly(0),
      client: 1,
      salesStatus: 0,
      assignedTo: "u-hr",
      assignedBy: "demo-admin",
      files: [],
      remarks: "Intro call with Tata AIA Bengaluru regional office for relationship manager hiring.",
    },
    {
      date: dateOnly(-3),
      client: 2,
      salesStatus: 2,
      assignedTo: "u-arun",
      assignedBy: "u-hr",
      files: [storage("ICICI-Pru-agreement-signed.pdf"), storage("ICICI-Pru-rate-card.xlsx")],
      remarks: "Agreement signed for unit manager positions in Mumbai. Share candidate pipeline by next week.",
    },
    {
      date: dateOnly(-6),
      client: 4,
      salesStatus: 0,
      assignedTo: "u-hr",
      assignedBy: "demo-admin",
      files: [],
      remarks: "Max Life Coimbatore: meeting fixed with branch manager for bancassurance officer openings.",
    },
    {
      date: dateOnly(-10),
      client: 3,
      salesStatus: 1,
      assignedTo: "u-arun",
      assignedBy: "demo-admin",
      files: [storage("Bajaj-Allianz-claims-team-proposal.docx")],
      remarks: "Proposal for claims processing executives, Hyderabad. Awaiting procurement approval.",
    },
  ],
  messages: {
    list: "All Sales Task Fetched Successfully",
    create: "Sales Task created successfully",
    update: "Sales Task Update Successfully",
    delete: "Sales Task deleted successfully",
  },
  // populate('salesStatus').populate('client','clientName email mobile').populate('assignedTo'/'assignedBy','firstName lastName email')
  populate: (doc) => ({
    ...doc,
    salesStatus: ref("/api/sales-tasks/status", doc.salesStatus),
    client: pick(ref("/api/clients", doc.client), "clientName", "email", "mobile"),
    assignedTo: pick(ref("/api/users/allusers", doc.assignedTo), "firstName", "lastName", "email"),
    assignedBy: pick(ref("/api/users/allusers", doc.assignedBy), "firstName", "lastName", "email"),
  }),
});

/**
 * GET /api/sales-tasks/:userId — tasks assigned to that user, with full references.
 * Answers as the route will once its populate path is fixed (ledger #7); the real
 * route returns 500 until then.
 *
 * This pattern also matches GET /api/sales-tasks/status (custom routes are checked
 * before collections), so that path answers with the sales status list.
 */
defineMockRoute("GET", "/api/sales-tasks/:salesTaskId", ({ params }) => {
  if (params.salesTaskId === "status") {
    return { message: "All Status Fetched Successfully", data: mockDocs("/api/sales-tasks/status") };
  }
  const data = mockDocs("/api/sales-tasks")
    .filter((doc) => doc.assignedTo === params.salesTaskId)
    .map((doc) => ({
      ...doc,
      assignedTo: ref("/api/users/allusers", doc.assignedTo),
      assignedBy: ref("/api/users/allusers", doc.assignedBy),
      salesStatus: ref("/api/sales-tasks/status", doc.salesStatus),
      client: ref("/api/clients", doc.client),
    }));
  return { message: "AllSales Tasks Assigned To You Fetched Successfully", data };
});
