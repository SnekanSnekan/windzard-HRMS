import { jobsResource } from "@/server/crud/recruitment";
import { resourceItemGetRoute, resourceItemRoute } from "@/server/crud/resource-route";

/* Admin: one job by id (the editor screen), plus delete. */
export const { GET } = resourceItemGetRoute(jobsResource);
export const { DELETE } = resourceItemRoute(jobsResource);
