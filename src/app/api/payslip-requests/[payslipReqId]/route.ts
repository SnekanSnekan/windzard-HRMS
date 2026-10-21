import { resourceItemRoute, resourceOwnerListRoute } from "@/server/crud/resource-route";
import { hrRecords } from "@/server/crud/hr-records";

/*
 * §7 segment quirk kept: GET takes a USER id (that person's rows), DELETE takes
 * the record id.
 */
export const { GET } = resourceOwnerListRoute(hrRecords.payslipRequests);
export const { DELETE } = resourceItemRoute(hrRecords.payslipRequests);
