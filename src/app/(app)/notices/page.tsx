"use client";

import { noticesConfig } from "@/features/notices-events/configs";
import { ResourcePage } from "@/features/resources/resource-page";

export default function Page() {
  return <ResourcePage config={noticesConfig} />;
}
