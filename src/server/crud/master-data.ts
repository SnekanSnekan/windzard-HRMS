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

const HOLIDAY_USER_FIELDS =
  " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role";

export const masterData = {
  states: {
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
    model: Status,
    label: "status",
    schema: statusSchema,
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
    model: SaleStatus,
    label: "sales-tasks/status",
    schema: saleStatusSchema,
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
    model: Holiday,
    label: "holidays",
    schema: holidaySchema,
    populate: [["user", HOLIDAY_USER_FIELDS]],
    searchFields: ["date", "reason"],
    sortFields: { date: "date", reason: "reason" },
    messages: {
      list: "All Holidays Fetched Successfully",
      create: "Holiday created successfully",
      update: "Holiday Updated Successfully",
      delete: "Holiday deleted successfully",
    },
  },
} satisfies Record<string, ResourceRouteConfig>;
