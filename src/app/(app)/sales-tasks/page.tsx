"use client";

import { salesTasksConfig } from "@/features/sales-tasks/config";
import { ResourcePage } from "@/features/resources/resource-page";

export default function Page() {
  return <ResourcePage config={salesTasksConfig} />;
}
