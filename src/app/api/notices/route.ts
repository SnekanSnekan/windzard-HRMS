import { resourceCollectionRoute } from "@/server/crud/resource-route";
import { noticesEvents } from "@/server/crud/notices-events";

/* Shared CRUD (src/server/crud/resource-route.ts). */
export const { GET, POST, PUT } = resourceCollectionRoute(noticesEvents.notices);
