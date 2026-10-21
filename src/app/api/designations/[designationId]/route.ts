import { resourceItemRoute } from "@/server/crud/resource-route";
import { masterData } from "@/server/crud/master-data";

/* Shared master-data delete (src/server/crud/resource-route.ts). */
export const { DELETE } = resourceItemRoute(masterData.designations);
