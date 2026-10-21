import { resourceCollectionRoute } from "@/server/crud/resource-route";
import { hrRecords } from "@/server/crud/hr-records";

/* Shared CRUD (src/server/crud/resource-route.ts). */
export const { GET, POST, PUT } = resourceCollectionRoute(hrRecords.payslipRequests);
