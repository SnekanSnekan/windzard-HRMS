import { resourceItemGetRoute, resourceItemRoute } from "@/server/crud/resource-route";
import { hrRecords } from "@/server/crud/hr-records";

/* One employee letter by id (the full-page editor), plus delete. */
export const { GET } = resourceItemGetRoute(hrRecords.employeeLetters);
export const { DELETE } = resourceItemRoute(hrRecords.employeeLetters);
