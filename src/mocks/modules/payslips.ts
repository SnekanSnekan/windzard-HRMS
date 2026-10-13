/**
 * Demo data for /payslips, /payslip-requests (module 11). Messages copied from
 * src/app/api/payslips/** and src/app/api/payslip-requests/** byte-for-byte.
 *
 * POST/PUT keep only the schema's keys, like Mongoose strict mode, so the
 * earnings parts the form posts are dropped exactly as in production (ledger #12).
 */
import { defineMockCollection, defineMockRoute, mockDocs, newMockId, type MockDoc } from "../server";

const USERS = "/api/users/allusers";
const PAYSLIPS = "/api/payslips";
const REQUESTS = "/api/payslip-requests";

/** Payroll profile used when the users mock has no such fields (keyed by user id). */
const profiles: Record<string, Record<string, unknown>> = {
  "demo-admin": {
    userCode: "WZT001",
    designationIndex: 0,
    workLocation: "ct-0",
    workingShift: "day",
    panNumber: "AJKPD4821M",
    pfNumber: "TNMAS0048213000001",
    bankName: "HDFC Bank",
    accountNumber: "50100248913372",
  },
  "u-hr": {
    userCode: "WZT004",
    designationIndex: 2,
    workLocation: "ct-0",
    workingShift: "day",
    panNumber: "BQRPR7314K",
    pfNumber: "TNMAS0048213000004",
    bankName: "ICICI Bank",
    accountNumber: "002101547893",
  },
  "u-arun": {
    userCode: "WZT017",
    designationIndex: 1,
    workLocation: "ct-1",
    workingShift: "day",
    panNumber: "CLMPK2290F",
    pfNumber: "TNMAS0048213000017",
    bankName: "State Bank of India",
    accountNumber: "38611954027",
  },
};

const pick = (doc: Record<string, unknown> | undefined, keys: string) =>
  doc ? Object.fromEntries(["_id", ...keys.split(/\s+/).filter(Boolean)].filter((key) => key in doc).map((key) => [key, doc[key]])) : null;

const byId = (path: string, id: unknown) => mockDocs(path).find((doc) => doc._id === id);

/** `.populate({ path, select, populate: [designation name, workLocation name] })` */
function populateEmployee(id: unknown) {
  const user = byId(USERS, id);
  if (!user) return null;
  const profile = profiles[user._id] ?? {};
  const designationId =
    user.designation ?? mockDocs("/api/designations")[Number(profile.designationIndex ?? 1)]?._id;
  const merged: Record<string, unknown> = { ...profile, ...user };
  delete merged.designationIndex;
  const fields = pick(merged, "firstName lastName email  mobileNumber userCode workingShift panNumber pfNumber bankName accountNumber");
  return {
    ...fields,
    designation: pick(byId("/api/designations", designationId), "name"),
    workLocation: pick(byId("/api/cities", merged.workLocation), "name"),
  };
}

/** Mongoose casts the month box ("2026-09") to a Date. */
const toDate = (value: unknown) => {
  if (value == null || value === "") return value === "" ? null : value;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
};

/* ---------- /api/payslips ---------- */

const payslipKeys = [
  "user",
  "payslipDateAndTime",
  "lossOfPay",
  "lossOfPayDays",
  "pf",
  "esi",
  "tds",
  "otherDeductions",
  "totalEarnings",
  "totalDeductions",
  "netEarnings",
  "status",
];
/** Mongoose stores the amounts as String */
const asStored = (key: string, value: unknown) =>
  key === "user" || key === "payslipDateAndTime" || value == null ? (key === "payslipDateAndTime" ? toDate(value) : value) : String(value);

function strict(body: Record<string, unknown>, keys: string[]) {
  return Object.fromEntries(keys.filter((key) => key in body && body[key] !== undefined).map((key) => [key, asStored(key, body[key])]));
}

const payslipMessages = {
  list: "All payslips Fetched Successfully",
  create: "payslip created successfully",
  update: "Payslip Update Successfully",
  delete: "Payslip Request deleted successfully",
};

const populatePayslip = (doc: MockDoc) => ({ ...doc, user: populateEmployee(doc.user) });

// basic 18000 + conveyance 1600 + other allowance 2400 (+ stipend), as the form adds it
const payslipSeed: Array<[string, string, string, string, string, string, string, string, string]> = [
  // [id, user, month, lossOfPayDays, lossOfPay, pf, esi, tds, otherDeductions]
  ["ps-0", "u-arun", "2026-09-01T00:00:00.000Z", "0", "0", "2160", "165", "0", "200"],
  ["ps-1", "u-hr", "2026-09-01T00:00:00.000Z", "1", "1500", "3240", "0", "1250", "0"],
  ["ps-2", "u-arun", "2026-08-01T00:00:00.000Z", "2", "1467", "2160", "165", "0", "200"],
  ["ps-3", "demo-admin", "2026-08-01T00:00:00.000Z", "0", "0", "4320", "0", "3800", "500"],
  ["ps-4", "u-arun", "2026-07-01T00:00:00.000Z", "0", "0", "2160", "165", "0", "0"],
];
const earningsByUser: Record<string, number> = { "u-arun": 22000, "u-hr": 33500, "demo-admin": 48000 };

defineMockCollection(PAYSLIPS, {
  seed: payslipSeed.map(([_id, user, payslipDateAndTime, lossOfPayDays, lossOfPay, pf, esi, tds, otherDeductions]) => {
    const totalEarnings = earningsByUser[user];
    const totalDeductions = [lossOfPay, pf, esi, tds, otherDeductions].reduce((sum, value) => sum + Number(value), 0);
    return {
      _id,
      user,
      payslipDateAndTime,
      lossOfPayDays,
      lossOfPay,
      pf,
      esi,
      tds,
      otherDeductions,
      totalEarnings: String(totalEarnings),
      totalDeductions: String(totalDeductions),
      netEarnings: String(totalEarnings - totalDeductions),
    };
  }),
  messages: payslipMessages,
  populate: populatePayslip,
});

defineMockRoute("POST", PAYSLIPS, ({ body }) => {
  const now = new Date().toISOString();
  const doc: MockDoc = { ...strict(body, payslipKeys), _id: newMockId(), createdAt: now, updatedAt: now };
  mockDocs(PAYSLIPS).unshift(doc);
  return { message: payslipMessages.create, data: doc };
});

defineMockRoute("PUT", PAYSLIPS, ({ body }) => {
  const doc = mockDocs(PAYSLIPS).find((item) => item._id === body._id);
  if (doc) Object.assign(doc, strict(body, payslipKeys), { updatedAt: new Date().toISOString() });
  return { message: payslipMessages.update, data: doc ?? null };
});

/* ---------- /api/payslip-requests ---------- */

const requestKeys = ["requestedBy", "payslipPeriod", "status", "remarks", "approvedBy", "payslip"];
const requestMessages = {
  list: "All Payslips Requests Fetched Successfully",
  create: "Payslip Requests Created Successfully",
  update: "Payslip Requests Updated Successfully",
  delete: "Payslip Request deleted successfully",
};

function populateRequest(doc: MockDoc) {
  const approver = byId(USERS, doc.approvedBy);
  return {
    ...doc,
    requestedBy: populateEmployee(doc.requestedBy),
    approvedBy: approver ? pick({ ...profiles[approver._id], ...approver }, "firstName lastName email  mobileNumber userCode") : null,
    payslip: byId(PAYSLIPS, doc.payslip) ?? null,
  };
}

const requestFields = (body: Record<string, unknown>) =>
  Object.fromEntries(
    requestKeys
      .filter((key) => key in body && body[key] !== undefined)
      .map((key) => [key, key === "payslipPeriod" ? toDate(body[key]) : body[key] === "" ? null : body[key]])
  );

defineMockCollection(REQUESTS, {
  seed: [
    {
      _id: "pr-0",
      requestedBy: "u-arun",
      payslipPeriod: "2026-09-01T00:00:00.000Z",
      status: "inprocessing",
      remarks: "nil",
      approvedBy: null,
      payslip: null,
    },
    {
      _id: "pr-1",
      requestedBy: "u-arun",
      payslipPeriod: "2026-08-01T00:00:00.000Z",
      status: "yes",
      remarks: "Shared for HDFC home loan application",
      approvedBy: "u-hr",
      payslip: "ps-2",
    },
    {
      _id: "pr-2",
      requestedBy: "u-hr",
      payslipPeriod: "2026-09-01T00:00:00.000Z",
      status: "yes",
      remarks: "Visa appointment, Chennai VFS",
      approvedBy: "demo-admin",
      payslip: "ps-1",
    },
    {
      _id: "pr-3",
      requestedBy: "u-arun",
      payslipPeriod: "2026-06-01T00:00:00.000Z",
      status: "no",
      remarks: "Payroll for June was processed by the previous vendor",
      approvedBy: "u-hr",
      payslip: null,
    },
  ],
  messages: requestMessages,
  populate: populateRequest,
});

// GET /api/payslip-requests/:userId: one employee's requests (DELETE /:id stays with the collection)
defineMockRoute("GET", `${REQUESTS}/:userId`, ({ params }) => ({
  message: requestMessages.list,
  data: mockDocs(REQUESTS)
    .filter((doc) => doc.requestedBy === params.userId)
    .map(populateRequest),
}));

defineMockRoute("POST", REQUESTS, ({ body }) => {
  const now = new Date().toISOString();
  const doc: MockDoc = {
    status: "inprocessing",
    remarks: "nil",
    approvedBy: null,
    payslip: null,
    payslipPeriod: null,
    ...requestFields(body),
    _id: newMockId(),
    createdAt: now,
    updatedAt: now,
  };
  mockDocs(REQUESTS).unshift(doc);
  return { message: requestMessages.create, data: doc };
});

defineMockRoute("PUT", REQUESTS, ({ body }) => {
  const doc = mockDocs(REQUESTS).find((item) => item._id === body._id);
  if (doc) Object.assign(doc, requestFields(body), { updatedAt: new Date().toISOString() });
  return { message: requestMessages.update, data: doc ?? null };
});
