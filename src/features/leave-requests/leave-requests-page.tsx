"use client";

import { useMemo } from "react";

import { ResourcePage } from "@/features/resources/resource-page";
import { useSession } from "@/features/resources/use-session";
import { leaveRequestsConfig } from "./config";

/** /leave-requests: admins see every request (edit, approve, delete); employees their own (edit). */
export function LeaveRequestsPage() {
  const { isAdmin } = useSession();
  const config = useMemo(() => leaveRequestsConfig(isAdmin), [isAdmin]);
  return <ResourcePage config={config} />;
}
