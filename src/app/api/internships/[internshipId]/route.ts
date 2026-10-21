import { resourceItemGetRoute, resourceItemRoute } from "@/server/crud/resource-route";
import { hrRecords } from "@/server/crud/hr-records";

/* One internship by id (the full-page editor), plus delete. */
export const { GET } = resourceItemGetRoute(hrRecords.internships);
export const { DELETE } = resourceItemRoute(hrRecords.internships);
