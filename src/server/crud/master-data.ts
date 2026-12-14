import City from "@/models/City";
import Client from "@/models/Client";
import Department from "@/models/Department";
import Designation from "@/models/Designation";
import Experience from "@/models/Experience";
import Holiday from "@/models/Holiday";
import SaleStatus from "@/models/SaleStatus";
import State from "@/models/State";
import Status from "@/models/Status";
import {
  citySchema,
  clientSchema,
  departmentSchema,
  designationSchema,
  experienceSchema,
  holidaySchema,
  saleStatusSchema,
  stateSchema,
  statusSchema,
} from "@/features/master-data/schemas";
import type { ResourceRouteConfig } from "./resource-route";

/*
 * One entry per master-data resource. Everything that differs between the nine
 * screens lives here; the behaviour lives in resource-route.ts.
 *
 * The message strings are carried over byte for byte (§7 contract freeze),
 * including "Deptartment", the lower-case "designation" and the double space
 * in "Status  deleted successfully".
 */

/*
 * ledger #17 ("Status names are lower-cased on create", decision Keep).
 *
 * Both status routes rewrite the body themselves before saving, and the two do
 * it differently. Copied from the legacy source and confirmed against the
 * running old app on identical data:
 *
 *   POST /api/status              name → lower case, then slug ← that name
 *                                 (old route.js:28-29)
 *   PUT  /api/status              slug ← name; the name itself is left alone
 *                                 (old route.js:49)
 *   POST /api/sales-tasks/status  name → lower case; the slug is stored as sent
 *                                 (old route.js:26)
 *   PUT  /api/sales-tasks/status  slug ← name (old route.js:46)
 *
 * So the slug a form computes is kept only when creating a sale status; every
 * other write overwrites it.
 */
const lower = (value: unknown) => (typeof value === "string" ? value.toLowerCase() : value);

/*
 * `name.replace(/\s+/g, "-").trim().toLowerCase()`, in that order, exactly as
 * the legacy routes wrote it. The order matters and is not a tidy slugifier:
 *
 *   - replace runs BEFORE trim, so padded input keeps its edges as dashes:
 *     "  ZZPDELTA Pad  " → "-zzpdelta-pad-" (trim cannot strip a dash);
 *   - a run of spaces collapses to ONE dash: "a   b" → "a-b".
 *
 * It is derived from the RAW body value, because the schema trims `name`
 * before it reaches here while the legacy route saw the untrimmed string.
 * Measured on the old app: name "zzpdelta pad", slug "-zzpdelta-pad-".
 */
const slugFrom = (name: unknown) => String(name).replace(/\s+/g, "-").trim().toLowerCase();

/** The raw name if the request carried one, else the validated (trimmed) one. */
const rawName = (data: Record<string, unknown>, raw: Record<string, unknown>) =>
  typeof raw.name === "string" ? raw.name : data.name;

/**
 * PUT re-derives the slug from the name (ledger #17) — but only when the body
 * actually carried one.
 *
 * D-partial allows a PUT to send a subset of the record, and a body without a
 * name has no slug to derive. The legacy route crashed on exactly that body
 * (`reqBody?.name.replace(...)` on `undefined`, answered 500), so it never
 * stored a slug for it either: there is no legacy value to reproduce here. The
 * stored slug is therefore left as it is, like every other omitted field.
 */
const slugUpdate = (data: Record<string, unknown>, raw: Record<string, unknown>) => {
  const source = rawName(data, raw);
  return source === undefined ? data : { ...data, slug: slugFrom(source) };
};

const statusWrite = {
  create: (data: Record<string, unknown>, raw: Record<string, unknown>) => ({
    ...data,
    name: lower(data.name),
    slug: slugFrom(rawName(data, raw)),
  }),
  update: slugUpdate,
};

const saleStatusWrite = {
  /* no slug here: the legacy create stored whatever the form sent */
  create: (data: Record<string, unknown>) => ({ ...data, name: lower(data.name) }),
  update: slugUpdate,
};

const HOLIDAY_USER_FIELDS =
  " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role";

export const masterData = {
  states: {
    rbac: { module: "HR-ORG", readAll: "authenticated" },
    model: State,
    label: "states",
    schema: stateSchema,
    searchFields: ["name"],
    sortFields: { name: "name" },
    // ledger #31: was Mongo natural order; now an explicit, equivalent order
    defaultSort: { _id: 1 },
    messages: {
      list: "All States Fetched Successfully",
      create: "State created successfully",
      update: "State Update Successfully",
      delete: "State deleted successfully",
    },
  },

  cities: {
    rbac: { module: "HR-ORG", readAll: "authenticated" },
    model: City,
    label: "cities",
    schema: citySchema,
    populate: [["state"]],
    searchFields: ["name"],
    sortFields: { name: "name", state: "state" },
    messages: {
      list: "All Cities Fetched Successfully",
      create: "City created successfully",
      update: "City Updated Successfully",
      delete: "City deleted successfully",
    },
  },

  departments: {
    rbac: { module: "HR-ORG", readAll: "authenticated" },
    model: Department,
    label: "departments",
    schema: departmentSchema,
    searchFields: ["name", "deptCode", "description"],
    sortFields: { name: "name", deptCode: "deptCode" },
    messages: {
      list: "All Departments Fetched Successfully",
      create: "Deptartment created successfully",
      update: "Deptartment Update Successfully",
      delete: "Deptartment deleted successfully",
    },
  },

  designations: {
    rbac: { module: "HR-ORG", readAll: "authenticated" },
    model: Designation,
    label: "designations",
    schema: designationSchema,
    searchFields: ["name", "slug", "description"],
    sortFields: { name: "name", slug: "slug" },
    messages: {
      list: "All designation Fetched Successfully",
      create: "designation created successfully",
      update: "designation Update Successfully",
      delete: "Designation deleted successfully",
    },
  },

  experiences: {
    rbac: { module: "TK-MST", readAll: "authenticated" },
    model: Experience,
    label: "experiences",
    schema: experienceSchema,
    searchFields: ["name", "description"],
    sortFields: { name: "name" },
    defaultSort: { _id: 1 },
    messages: {
      list: "All Experiences Fetched Successfully",
      create: "Experience created successfully",
      update: "Experience Update Successfully",
      delete: "Experience deleted successfully",
    },
  },

  status: {
    rbac: { module: "TK-MST", readAll: "authenticated" },
    model: Status,
    label: "status",
    schema: statusSchema,
    write: statusWrite,
    populate: [["department"]],
    searchFields: ["name", "slug", "department", "description"],
    sortFields: { name: "name", slug: "slug", department: "department" },
    messages: {
      list: "All Status Fetched Successfully",
      create: "Status created successfully",
      update: "Status Update Successfully",
      /* two spaces, as the legacy route returned it */
      delete: "Status  deleted successfully",
    },
  },

  saleStatus: {
    rbac: { module: "SL-MST", readAll: "authenticated" },
    model: SaleStatus,
    label: "sales-tasks/status",
    schema: saleStatusSchema,
    write: saleStatusWrite,
    searchFields: ["name", "slug", "description"],
    sortFields: { name: "name", slug: "slug" },
    messages: {
      list: "All Status Fetched Successfully",
      create: "Status created successfully",
      update: "Status Update Successfully",
      delete: "Status deleted successfully",
    },
  },

  clients: {
    rbac: { module: "SL-MST", readAll: "authenticated" },
    model: Client,
    label: "clients",
    schema: clientSchema,
    populate: [
      ["city", "name"],
      ["state", "name"],
    ],
    searchFields: ["clientName", "clientIndustry", "email", "mobile", "address1", "pincode"],
    sortFields: {
      clientName: "clientName",
      clientIndustry: "clientIndustry",
      email: "email",
      mobile: "mobile",
      city: "city",
    },
    messages: {
      list: "All allCompanies fetched successfully",
      create: "Company created successfully",
      update: "Company Update Successfully",
      delete: "Client deleted successfully",
    },
  },

  holidays: {
    rbac: { module: "LV-POL", readAll: "authenticated" },
    model: Holiday,
    label: "holidays",
    schema: holidaySchema,
    populate: [["user", HOLIDAY_USER_FIELDS]],
    searchFields: ["date", "reason", "user.email", "user.firstName", "user.lastName"],
    sortFields: { date: "date", reason: "reason" },
    messages: {
      list: "All Holidays Fetched Successfully",
      create: "Holiday created successfully",
      update: "Holiday Updated Successfully",
      delete: "Holiday deleted successfully",
    },
  },
} satisfies Record<string, ResourceRouteConfig>;
