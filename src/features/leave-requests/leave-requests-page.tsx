"use client";

import { useMemo } from "react";

import { ResourcePage } from "@/features/resources/resource-page";
import { useCan } from "@/features/rbac/use-permissions";
import { leaveRequestsConfig } from "./config";

/**
 * /leave-requests: LV-REQ:view sees every request (edit, approve, delete as
 * held); otherwise SS-LV shows the caller's own (the API scopes the rows).
 */
export function LeaveRequestsPage() {
  const allRows = useCan("LV-REQ", "view");
  const config = useMemo(() => leaveRequestsConfig(allRows), [allRows]);
  return <ResourcePage config={config} />;
}
