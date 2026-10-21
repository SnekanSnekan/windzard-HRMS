import { resourceItemGetRoute, resourceItemRoute } from "@/server/crud/resource-route";
import { hrRecords } from "@/server/crud/hr-records";

/* One payslip by id (the editor screen), plus delete. */
export const { GET } = resourceItemGetRoute(hrRecords.payslips);
export const { DELETE } = resourceItemRoute(hrRecords.payslips);
