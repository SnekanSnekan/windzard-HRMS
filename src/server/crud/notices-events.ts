import Client from "@/models/Client";
import Department from "@/models/Department";
import Event from "@/models/Event";
import Notice from "@/models/Notice";
import { eventSchema, noticeSchema } from "@/features/notices-events/schemas";
import type { ResourceRouteConfig } from "./resource-route";
import { isObjectId } from "@/server/http/object-id";

/*
 * Notices and Events run on the shared CRUD route (resource-route.ts). Only the
 * differences live here.
 *
 * Message strings are carried over byte for byte (§7): note that Events create
 * and update say "event" in lower case while its list and delete say "Event".
 *
 * The Department and Client imports look unused — they register those models
 * with Mongoose so `.populate()` can resolve the refs in a fresh process.
 */
void Department;
void Client;

/* The All Notices / All Events Department and Company filters: rows addressed to that one. */
const audienceFilter = (params: URLSearchParams) => {
  const department = params.get("department");
  const client = params.get("client");
  return {
    ...(isObjectId(department) ? { departments: department } : {}),
    ...(isObjectId(client) ? { clients: client } : {}),
  };
};

export const noticesEvents = {
  notices: {
    // everyone reads them on the dashboard; managing them is CM-NTC
    rbac: { module: "CM-NTC", readAll: "authenticated" },
    model: Notice,
    label: "notices",
    fileFields: { files: "notices" },
    schema: noticeSchema,
    populate: [
      ["departments"],
      ["clients", "clientName clientIndustry"],
    ],
    searchFields: ["name", "description", "reason"],
    sortFields: { name: "name" },
    filters: audienceFilter,
    messages: {
      list: "All Notices Fetched Successfully",
      create: "Notice created successfully",
      update: "Notice Update Successfully",
      delete: "Notice deleted successfully",
    },
  },

  events: {
    // everyone reads them on the dashboard; managing them is CM-NTC
    rbac: { module: "CM-NTC", readAll: "authenticated" },
    model: Event,
    label: "events",
    fileFields: { files: "events" },
    schema: eventSchema,
    populate: [
      ["departments", "name"],
      ["clients", "clientName"],
    ],
    searchFields: ["name", "description", "reason"],
    sortFields: { name: "name", eventDate: "eventDate" },
    filters: audienceFilter,
    messages: {
      list: "All Events Fetched Successfully",
      /* lower case, as the legacy route returned it */
      create: "event created successfully",
      update: "event Update Successfully",
      delete: "Event deleted successfully",
    },
  },
} satisfies Record<string, ResourceRouteConfig>;
