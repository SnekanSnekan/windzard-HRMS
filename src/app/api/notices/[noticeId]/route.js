import { resourceItemRoute } from "@/server/crud/resource-route";
import { noticesEvents } from "@/server/crud/notices-events";

/* Shared delete (src/server/crud/resource-route.ts). */
export const { DELETE } = resourceItemRoute(noticesEvents.notices);
