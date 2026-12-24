import { z } from "zod";

import City from "@/models/City";
import Client from "@/models/Client";
import Department from "@/models/Department";
import Designation from "@/models/Designation";
import EmployeeLetter from "@/models/EmployeeLetter";
import Internship from "@/models/Internship";
import LeaveRequest from "@/models/LeaveRequest";
import Payslip from "@/models/Payslip";
import PayslipRequest from "@/models/PayslipRequest";
import SaleStatus from "@/models/SaleStatus";
import SalesTask from "@/models/SalesTask";
import User from "@/models/User";
import { objectId } from "@/features/master-data/schemas";
import type { ResourceRouteConfig } from "./resource-route";
import { legacyNumber } from "@/lib/zod-legacy";

/*
 * The HR record screens on the shared CRUD route (resource-route.ts):
 * leave requests, payslip requests, payslips, employee letters, internships
 * and sales tasks.
 *
 * Message strings are carried over byte for byte (§7), typos and double spaces
 * included — "All Client Fetched Successfully" really is the leave-request
 * list's message, and "Payslip Request deleted successfully" really is what
 * deleting a *payslip* answers.
 *
 * The model imports that look unused register those models with Mongoose so
 * `.populate()` can resolve the refs in a fresh process.
 */
void Department;
void Designation;
void City;
void Client;
void SaleStatus;
void User;

/** Mongo keeps "" for a cleared reference. An absent key stays absent (see master-data/schemas). */
const ref = z
  .union([objectId, z.literal(""), z.null()])
  .optional()
  .transform((value) => (value === undefined ? undefined : value || null));

/* §7.2: a number on a String path is cast with String(n), as Mongoose did */
const str = (max = 500) => legacyNumber(z.string().trim().max(max).optional());
/**
 * Dates are stored as strings or Dates in mixed formats; they are kept as sent.
 *
 * `null` is accepted because that is what the forms post for an empty date box:
 * `dateOrNull` in letters/form-parts.ts turns "" into null deliberately, so a
 * cleared date clears the stored one (these are Date paths defaulting to null).
 * Without it, saving an internship with no Completion Date — or ANY employee
 * letter with no Relieved Date, which is every Offer letter — was refused with
 * "Invalid input: expected string, received null". The form was posting a shape
 * its own schema rejected.
 */
const dateish = legacyNumber(z.string().trim().max(64).nullable().optional());

/*
 * The required counterparts.
 *
 * Every field below was optional on the server while the form marked it with a
 * red asterisk and refused to submit without it (§7: the browser is never the
 * only check). `POST /api/leave-requests {}` created a request with no dates
 * and no reason; the create forms could never produce one.
 *
 * Only POST is affected. `partialOf` in resource-route.ts drops the
 * required-field check for PUT, so a partial update still updates the two
 * fields it carries — the D-partial contract is unchanged.
 */
/** A required text field, named in its message like the master-data schemas. */
const required = (label: string, max = 500) =>
  legacyNumber(z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max));
/** A required date-ish field: kept as sent, but it has to be there. */
const requiredDate = (label: string) => required(label, 64);
/** A required reference: "" and null are "not set", which is not good enough. */
const requiredRef = (label: string) =>
  z.string({ error: `${label} is required` }).regex(/^[0-9a-fA-F]{24}$/, `${label} is required`);

/**
 * The All Payslips filter drawer: `?employee=<user id>` and a period range of
 * months, `?from=yyyy-MM` / `?to=yyyy-MM` (both inclusive, IST months).
 *
 * The employee goes in `$and`, never as a plain `user` key: the route spreads
 * these filters AFTER the owner filter, so a plain key would replace an
 * employee's own `user` scope and let them read someone else's pay.
 */
export function payslipFilters(params: URLSearchParams): Record<string, unknown> {
  const month = (value: string | null) => (value && /^\d{4}-\d{2}$/.test(value) ? value : null);
  const from = month(params.get("from"));
  const to = month(params.get("to"));
  const employee = params.get("employee");
  const startOf = (ym: string) => new Date(`${ym}-01T00:00:00+05:30`);
  const afterMonth = (ym: string) => {
    const [y, m] = ym.split("-").map(Number);
    const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
    return startOf(next);
  };
  const and: Record<string, unknown>[] = [];
  if (employee && /^[a-f\d]{24}$/i.test(employee)) and.push({ user: employee });
  if (from || to) {
    and.push({
      payslipDateAndTime: { ...(from ? { $gte: startOf(from) } : {}), ...(to ? { $lt: afterMonth(to) } : {}) },
    });
  }
  return and.length ? { $and: and } : {};
}

/* ---------- schemas ---------- */

export const leaveRequestSchema = z.object({
  requestedBy: ref,
  startDate: requiredDate("Start date"),
  endDate: requiredDate("End date"),
  reason: required("Reason", 1000),
  approvalStatus: str(32),
  approvalRemarks: str(1000),
  approvedBy: ref,
});

export const payslipRequestSchema = z.object({
  requestedBy: ref,
  payslipPeriod: dateish,
  status: str(32),
  remarks: str(1000),
  approvedBy: ref,
  payslip: ref,
});

/*
 * A payslip carries the employee's details as a SNAPSHOT (src/models/Payslip.ts).
 *
 * The amounts keep the 32-character cap the typed boxes have always had. The
 * detail fields take the caps their kinds declare in src/fields/kinds.ts, so a
 * value the form would accept is not then refused by the server, and one it
 * would refuse cannot be slipped past it by calling the API directly.
 */
export const payslipSchema = z.object({
  user: ref,
  payslipDateAndTime: dateish,

  /* typed deductions and the computed totals */
  lossOfPay: str(32),
  lossOfPayDays: str(32),
  pf: str(32),
  esi: str(32),
  tds: str(32),
  otherDeductions: str(32),
  totalEarnings: str(32),
  totalDeductions: str(32),
  netEarnings: str(32),
  status: str(32),

  /* basic details */
  titles: str(30),
  firstName: str(120),
  lastName: str(120),
  email: str(254),
  mobileNumber: str(10),
  altMobileNumber: str(10),
  location: str(250),
  role: str(30),
  joinedDate: str(250),
  relievedDate: str(250),
  relievedReason: str(250),
  shift: str(30),

  /* bank and professional details */
  bankName: str(120),
  accountHolderName: str(120),
  accountNumber: str(18),
  ifscCode: str(11),
  esiNumber: str(30),
  pfNumber: str(30),
  aadhar: str(12),
  panNumber: str(10),
  esiPercentage: str(6),
  pfPercentage: str(6),
  tdsPercentage: str(6),
  lopPerDay: str(32),

  /* earnings — the fields the print template reads (ledger #12) */
  basicSalary: str(32),
  hra: str(32),
  conveyance: str(32),
  telephoneAllowance: str(32),
  otherAllowance: str(32),
  stipend: str(32),
});

export const employeeLetterSchema = z.object({
  user: requiredRef("User"),
  letterType: required("Letter type", 120),
  signedBy: ref,
  relievedDate: dateish,
  /** printed as the monthly salary; blank falls back to the user's earnings */
  salary: str(32),
  reason: str(2000),
});

export const internshipSchema = z.object({
  user: requiredRef("User"),
  // the letter prints it as {{company}} ("For …"), so it cannot be left out;
  // "null" is what the old "Select One" option posted
  workingFor: required("Working for", 200).refine((value) => value !== "null", "Working for is required"),
  internshipLetterType: required("Letter type", 120),
  /* see the cross-field rule below: a completion letter needs this date */
  institutionName: str(200),
  registerNumber: str(64),
  completionDate: dateish,
  department: ref,
  /** printed as the monthly stipend; blank falls back to the user's earnings */
  stipend: str(32),
  remarks: str(2000),
  signedBy: ref,
}).refine((value) => value.internshipLetterType !== "completion" || Boolean(value.completionDate), {
  /*
   * A completion letter prints "completed his internship from {joinedDate} to
   * {completionDate}", so without the date the letter reads "… to -". The form
   * marks the field required as soon as Completion Letter is chosen; this is
   * the same rule on the server.
   *
   * POST only: `partialOf` drops the refinement for PUT, because a partial body
   * carrying one of the two fields cannot be judged against the other.
   */
  error: "Completion date is required for a completion letter",
  path: ["completionDate"],
});

export const salesTaskSchema = z.object({
  date: dateish,
  remarks: str(2000),
  files: z.array(z.string().trim().max(2048)).optional(),
  assignedBy: ref,
  /* both carry the form's own messages, verbatim */
  assignedTo: z
    .string({ error: "Please select an task assigned to member!" })
    .regex(/^[0-9a-fA-F]{24}$/, "Please select an task assigned to member!"),
  salesStatus: ref,
  client: z.string({ error: "Client is required" }).regex(/^[0-9a-fA-F]{24}$/, "Client is required"),
});

/* ---------- route configs ---------- */

/**
 * `?status=inprocessing` / `?status=yes,no` on the two request collections.
 *
 * Added for the sidebar badges, which need a count of what is waiting (admin)
 * or of what has been decided (employee) and previously had to fetch the whole
 * collection to work it out — the list route returns every row when no page or
 * limit is given. With this the badge asks for twenty rows of two columns
 * instead, and stays that size however large the collection grows.
 *
 * An allow-list, not free text: the value is matched against the statuses the
 * two models actually use, so nothing a caller sends reaches the query. That
 * also keeps the count EXACT, which the earlier idea of `?q=inprocessing`
 * could not — `q` is a regular expression over `reason` and `remarks` as well
 * as the status column, so it would sometimes match more than it should.
 *
 * Unknown or absent values add no condition at all, leaving every existing
 * caller — the tables, the option pickers — exactly as it was.
 */
const STATUS_VALUES = new Set(["inprocessing", "yes", "no"]);

function statusFilter(field: string) {
  return (searchParams: URLSearchParams): Record<string, unknown> => {
    const raw = searchParams.get("status");
    if (!raw) return {};
    const wanted = raw
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter((value) => STATUS_VALUES.has(value));
    if (wanted.length === 0) return {};
    /*
     * "inprocessing" is every row the screens label that way, not only the
     * ones carrying the model's default. A record written before the field had
     * a default holds "" or nothing, and both tables read any value that is
     * neither "yes" nor "no" as In Processing — so the filter has to agree, or
     * the list and the filter disagree about the same row.
     */
    const clause = (value: string) => (value === "inprocessing" ? { $nin: ["yes", "no"] } : value);
    return wanted.length === 1
      ? { [field]: clause(wanted[0]) }
      : { $or: wanted.map((value) => ({ [field]: clause(value) })) };
  };
}

const REQUESTED_BY = "firstName lastName email";
const PAYSLIP_USER =
  "firstName lastName email  mobileNumber userCode designation workLocation shift workingShift panNumber pfNumber bankName accountNumber ";
/* the payslip prints the employee's Designation and Location by name, and both
   are refs on the User document (to Designation and City) */
const PAYSLIP_REFS: Array<[string, string?]> = [
  ["designation", "name"],
  ["workLocation", "name"],
];

export const hrRecords = {
  leaveRequests: {
    model: LeaveRequest,
    label: "leave-requests",
    schema: leaveRequestSchema,
    populate: [
      ["requestedBy", REQUESTED_BY],
      ["approvedBy", REQUESTED_BY],
    ],
    searchFields: ["reason", "approvalStatus", "approvalRemarks", "requestedBy.email", "approvedBy.email", "approvedBy.firstName"],
    sortFields: { startDate: "startDate", endDate: "endDate", approvalStatus: "approvalStatus", updatedAt: "updatedAt" },
    filters: statusFilter("approvalStatus"),
    owner: {
      field: "requestedBy",
      employeeCreate: true,
      employeeUpdate: true,
      /* an employee may withdraw their own request; the stored requestedBy decides */
      employeeDelete: true,
      /* ...but only while it is undecided: approvalStatus is "yes"/"no" once reviewed */
      employeeDeleteStatusField: "approvalStatus",
      // deciding a leave is LV-REQ:approve; an employee never approves their own (§8)
      approvalFields: ["approvalStatus", "approvalRemarks", "approvedBy"],
    },
    rbac: { module: "LV-REQ", self: "SS-LV" },
    messages: {
      /* the legacy leave-request list really does answer "All Client …" */
      list: "All Client Fetched Successfully",
      create: "Leave Requests created successfully",
      update: "Leave Request Updated Successfully",
      delete: "Leave Request deleted successfully",
    },
    ownerMessage: "All Leave Requests By You Fetched Successfully",
  },

  payslipRequests: {
    model: PayslipRequest,
    label: "payslip-requests",
    schema: payslipRequestSchema,
    populate: [
      ["requestedBy", PAYSLIP_USER, PAYSLIP_REFS],
      ["approvedBy", "firstName lastName email  mobileNumber userCode"],
      ["payslip"],
    ],
    searchFields: ["status", "remarks", "requestedBy.email", "approvedBy.email", "approvedBy.firstName"],
    sortFields: { payslipPeriod: "payslipPeriod", status: "status", updatedAt: "updatedAt" },
    filters: statusFilter("status"),
    owner: {
      field: "requestedBy",
      employeeCreate: true,
      employeeUpdate: true,
      /* an employee may withdraw their own request; the stored requestedBy decides */
      employeeDelete: true,
      /* ...but only while it is undecided: status is "yes"/"no" once reviewed */
      employeeDeleteStatusField: "status",
      // deciding a payslip request (and attaching the payslip) is PY-REQ:approve
      approvalFields: ["status", "approvedBy", "payslip"],
    },
    rbac: { module: "PY-REQ", self: "SS-PSL" },
    messages: {
      list: "All Payslips Requests Fetched Successfully",
      create: "Payslip Requests Created Successfully",
      update: "Payslip Requests Updated Successfully",
      delete: "Payslip Request deleted successfully",
    },
    ownerMessage: "All Payslips Requests Fetched Successfully",
  },

  payslips: {
    model: Payslip,
    label: "payslips",
    schema: payslipSchema,
    /*
     * §8: an employee reads only their own. Without this every signed-in user
     * could list everyone's pay, and the populated user carries bank and PAN details — src/helpers/access.ts lets any
     * session through on a GET, and the row filter is what stops it. Writes
     * were already admin-only and stay that way (no employeeCreate/Update).
     */
    owner: { field: "user" },
    rbac: { module: "PY-PSL", self: "SS-PSL" },

    populate: [
      [
        "user",
        " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role userCode designation workLocation shift workingShift panNumber pfNumber bankName accountNumber",
        PAYSLIP_REFS,
      ],
    ],
    searchFields: ["status", "netEarnings", "user.firstName", "user.lastName", "user.email", "user.mobileNumber"],
    sortFields: { payslipDateAndTime: "payslipDateAndTime", netEarnings: "netEarnings", status: "status" },
    filters: payslipFilters,
    messages: {
      list: "All payslips Fetched Successfully",
      create: "payslip created successfully",
      update: "Payslip Update Successfully",
      /* yes, deleting a payslip answers "Payslip Request deleted successfully" */
      delete: "Payslip Request deleted successfully",
    },
  },

  employeeLetters: {
    model: EmployeeLetter,
    label: "employee-letters",
    schema: employeeLetterSchema,
    /*
     * §8: an employee reads only their own. Without this every signed-in user
     * could list everyone's offer and relieving letters — src/helpers/access.ts lets any
     * session through on a GET, and the row filter is what stops it. Writes
     * were already admin-only and stay that way (no employeeCreate/Update).
     */
    owner: { field: "user" },
    rbac: { module: "LT-ISS", self: "SS-LTR" },

    populate: [
      [
        "user",
        /* the earnings parts are selected because the offer letter adds them up
           when no salary is typed on the letter itself; designation, work
           location, shift and joined date are what the offer and relieving
           letters print above the body */
        "userType userCode titles firstName lastName email workEmail location mobileNumber altMobileNumber isAdmin isActive role basicSalary hra conveyance telephoneAllowance otherAllowance stipend designation workLocation workingShift joinedDate",
        /* both are refs: the letters print their names, not their ids */
        [
          ["designation", "name"],
          ["workLocation", "name"],
        ],
      ],
      /* the signature block prints the signer's name and designation */
      ["signedBy", `${REQUESTED_BY} designation`, [["designation", "name"]]],
    ],
    searchFields: ["letterType", "reason"],
    sortFields: { letterType: "letterType", relievedDate: "relievedDate" },
    messages: {
      list: "All Employee letters fetched successfully",
      create: "Employee Letter created successfully",
      update: "Employee Letter Update Successfully",
      delete: "Employee Letter deleted successfully",
    },
  },

  internships: {
    model: Internship,
    label: "internships",
    schema: internshipSchema,
    /*
     * §8: an employee reads only their own. Without this every signed-in user
     * could list everyone's internship records — src/helpers/access.ts lets any
     * session through on a GET, and the row filter is what stops it. Writes
     * were already admin-only and stay that way (no employeeCreate/Update).
     */
    owner: { field: "user" },
    rbac: { module: "LT-ISS", self: "SS-LTR" },

    /*
     * `designation` and `workLocation` are selected AND populated, which is the
     * one contract change the OLD/NEW comparison found on a read path
     * (contract-diff.md: `GET /api/internships [admin]` — NEW omitted
     * user.designation and user.workLocation, and returned as ids what OLD
     * returned populated). Both findings were the same omission: this select
     * left the two fields out, so the nested populate had nothing to resolve.
     *
     * The employee-letters resource below already does exactly this, and for
     * the same reason — both are refs on the User document, so without the
     * nested populate they reach the client as bare ids.
     */
    populate: [
      [
        "user",
        " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber joinedDate isAdmin isActive role basicSalary hra conveyance telephoneAllowance otherAllowance stipend designation workLocation",
        [
          ["designation", "name"],
          ["workLocation", "name"],
        ],
      ],
      ["department"],
      ["signedBy", REQUESTED_BY],
    ],
    searchFields: ["institutionName", "registerNumber", "internshipLetterType", "workingFor", "remarks"],
    sortFields: { institutionName: "institutionName", completionDate: "completionDate" },
    messages: {
      list: "All internships fetched successfully",
      create: "Internship created successfully",
      update: "Internship Update Successfully",
      delete: "Internship deleted successfully",
    },
  },

  salesTasks: {
    model: SalesTask,
    label: "sales-tasks",
    fileFields: { files: "sales-tasks" },
    schema: salesTaskSchema,
    populate: [
      ["assignedBy", "firstName lastName email "],
      ["assignedTo", "firstName lastName email "],
      ["salesStatus"],
      ["client", "clientName email mobile"],
    ],
    searchFields: [
      "remarks",
      "client.clientName",
      "client.email",
      "client.mobile",
      "assignedTo.firstName",
      "assignedTo.email",
      "assignedBy.firstName",
      "assignedBy.email",
    ],
    sortFields: { date: "date", remarks: "remarks" },
    /* the Sales Tasks screen's own filter panel */
    filters: (params: URLSearchParams) => {
      const from = params.get("from");
      const to = params.get("to");
      const client = params.get("client");
      const assignedTo = params.get("assignedTo");
      const status = params.get("status");
      // `to` is inclusive of that whole day, as the date inputs read
      const range = {
        ...(from ? { $gte: new Date(`${from}T00:00:00.000Z`) } : {}),
        ...(to ? { $lt: new Date(`${to}T23:59:59.999Z`) } : {}),
      };
      return {
        ...(from || to ? { date: range } : {}),
        ...(client ? { client } : {}),
        ...(assignedTo ? { assignedTo } : {}),
        ...(status ? { salesStatus: status } : {}),
      };
    },
    owner: {
      // a sales task belongs to whoever it is assigned to
      field: "assignedTo",
      employeeUpdate: true,
      // (re)assigning is SL-TSK:edit, not an approval
      adminFields: ["assignedTo", "assignedBy"],
    },
    rbac: { module: "SL-TSK", self: "SS-SLS" },
    messages: {
      /* §7 ICPR: the old route's literal, singular "Task" and all (route.js:21) */
      list: "All Sales Task Fetched Successfully",
      create: "Sales Task created successfully",
      update: "Sales Task Update Successfully",
      delete: "Sales Task deleted successfully",
    },
    ownerMessage: "AllSales Tasks Assigned To You Fetched Successfully",
  },
} satisfies Record<string, ResourceRouteConfig & { ownerMessage?: string }>;
