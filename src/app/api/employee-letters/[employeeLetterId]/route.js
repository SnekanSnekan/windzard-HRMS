import { resourceItemRoute } from "@/server/crud/resource-route";
import { hrRecords } from "@/server/crud/hr-records";

/* Shared delete (src/server/crud/resource-route.ts). */
export const { DELETE } = resourceItemRoute(hrRecords.employeeLetters);
