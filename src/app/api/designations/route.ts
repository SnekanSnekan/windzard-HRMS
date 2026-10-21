import { resourceCollectionRoute } from "@/server/crud/resource-route";
import { masterData } from "@/server/crud/master-data";

/* Shared master-data CRUD (src/server/crud/resource-route.ts). */
export const { GET, POST, PUT } = resourceCollectionRoute(masterData.designations);
