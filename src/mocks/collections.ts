/**
 * Demo-mode collections. Each module registers seed data and the exact
 * messages its real API route returns (copied from src/app/api/** route files).
 */
import { defineMockCollection, mockDocs, type MockDoc } from "./server";

// One file per module, so each module owns its seeds, messages and custom routes.
import "./modules/users";
import "./modules/attendance";
import "./modules/leave-requests";
import "./modules/tasks";
import "./modules/sales-tasks";
import "./modules/notices-events";
import "./modules/payslips";
import "./modules/letters";
import "./modules/recruitment";

const byId = (path: string, id: unknown) => mockDocs(path).find((doc) => doc._id === id) ?? null;
const pick = (doc: MockDoc | null, ...keys: string[]) =>
  doc ? Object.fromEntries([["_id", doc._id], ...keys.map((key) => [key, doc[key]])]) : null;

/* ---------- locations ---------- */
defineMockCollection("/api/states", {
  seed: ["Tamil Nadu", "Karnataka", "Kerala", "Maharashtra", "Telangana"].map((name, index) => ({ _id: `st-${index}`, name })),
  messages: {
    list: "All States Fetched Successfully",
    create: "State created successfully",
    update: "State Update Successfully",
    delete: "State deleted successfully",
  },
});

defineMockCollection("/api/cities", {
  seed: [
    ["Chennai", "st-0"],
    ["Coimbatore", "st-0"],
    ["Madurai", "st-0"],
    ["Bengaluru", "st-1"],
    ["Kochi", "st-2"],
    ["Mumbai", "st-3"],
    ["Hyderabad", "st-4"],
  ].map(([name, state], index) => ({ _id: `ct-${index}`, name, state })),
  messages: {
    list: "All Cities Fetched Successfully",
    create: "City created successfully",
    update: "City Updated Successfully",
    delete: "City deleted successfully",
  },
  // populate('state'): the full State document
  populate: (doc) => ({ ...doc, state: byId("/api/states", doc.state) }),
});

/* ---------- organisation ---------- */
defineMockCollection("/api/departments", {
  seed: [
    { name: "Human Resources", deptCode: "HR", description: "People operations and payroll" },
    { name: "Recruitment", deptCode: "REC", description: "Candidate sourcing and placement" },
    { name: "Sales", deptCode: "SLS", description: "Client acquisition" },
    { name: "Operations", deptCode: "OPS", description: "Back office and support" },
  ],
  messages: {
    list: "All Departments Fetched Successfully",
    create: "Deptartment created successfully",
    update: "Deptartment Update Successfully",
    delete: "Deptartment deleted successfully",
  },
});

defineMockCollection("/api/designations", {
  seed: [
    { name: "Senior Recruiter", slug: "senior-recruiter", description: "Owns client mandates" },
    { name: "Recruiter", slug: "recruiter", description: "Sources and screens candidates" },
    { name: "HR Executive", slug: "hr-executive", description: "Attendance, leave and payroll" },
  ],
  messages: {
    list: "All designation Fetched Successfully",
    create: "designation created successfully",
    update: "designation Update Successfully",
    delete: "Designation deleted successfully",
  },
});

defineMockCollection("/api/experiences", {
  seed: [
    { name: "Fresher", description: "0 years" },
    { name: "1-3 Years", description: "Junior" },
    { name: "3-5 Years", description: "Mid level" },
    { name: "5+ Years", description: "Senior" },
  ],
  messages: {
    list: "All Experiences Fetched Successfully",
    create: "Experience created successfully",
    update: "Experience Update Successfully",
    delete: "Experience deleted successfully",
  },
});

/* ---------- statuses ---------- */
defineMockCollection("/api/status", {
  seed: [
    { name: "pending", slug: "pending", department: "Recruitment", description: "Not contacted yet" },
    { name: "followup", slug: "followup", department: "Recruitment", description: "Call again" },
    { name: "interview scheduled", slug: "interview-scheduled", department: "Recruitment", description: "Date fixed" },
    { name: "joined organisation", slug: "joined-organisation", department: "Recruitment", description: "Placed" },
  ],
  messages: {
    list: "All Status Fetched Successfully",
    create: "Status created successfully",
    update: "Status Update Successfully",
    delete: "Status  deleted successfully",
  },
});

defineMockCollection("/api/sales-tasks/status", {
  seed: [
    { name: "new lead", slug: "newlead", description: "First contact" },
    { name: "proposal sent", slug: "proposalsent", description: "Waiting on client" },
    { name: "won", slug: "won", description: "Agreement signed" },
  ],
  messages: {
    list: "All Status Fetched Successfully",
    create: "Status created successfully",
    update: "Status Update Successfully",
    delete: "Status deleted successfully",
  },
});

/* ---------- clients ---------- */
defineMockCollection("/api/clients", {
  seed: [
    ["HDFC Life", "Life insurance", "ct-0", "st-0"],
    ["Tata AIA", "Life insurance", "ct-3", "st-1"],
    ["ICICI Prudential", "Life insurance", "ct-5", "st-3"],
    ["Bajaj Allianz", "General insurance", "ct-6", "st-4"],
    ["Max Life", "Life insurance", "ct-1", "st-0"],
  ].map(([clientName, clientIndustry, city, state], index) => ({
    clientName,
    clientIndustry,
    email: `hr@${clientName.toLowerCase().replace(/[^a-z]/g, "")}.example`,
    mobile: `98${String(40000000 + index * 1234567).slice(0, 8)}`,
    address1: `${12 + index}, Main Road`,
    address2: "",
    pincode: `6000${10 + index}`,
    city,
    state,
  })),
  messages: {
    list: "All allCompanies fetched successfully",
    create: "Company created successfully",
    update: "Company Update Successfully",
    delete: "Client deleted successfully",
  },
  // populate("city","name").populate("state","name")
  populate: (doc) => ({
    ...doc,
    city: pick(byId("/api/cities", doc.city), "name"),
    state: pick(byId("/api/states", doc.state), "name"),
  }),
});

/* ---------- holidays ---------- */
defineMockCollection("/api/holidays", {
  seed: [
    ["2026-10-20T00:00", "Diwali"],
    ["2026-12-25T00:00", "Christmas"],
    ["2027-01-15T00:00", "Pongal"],
    ["2027-01-26T00:00", "Republic Day"],
  ].map(([date, reason]) => ({ date, reason, user: "u-hr" })),
  messages: {
    list: "All Holidays Fetched Successfully",
    create: "Holiday created successfully",
    update: "Holiday Updated Successfully",
    delete: "Holiday deleted successfully",
  },
  populate: (doc) => ({ ...doc, user: pick(byId("/api/users/allusers", doc.user), "firstName", "lastName", "email") }),
});
