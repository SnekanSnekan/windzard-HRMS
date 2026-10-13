"use client";

import { citiesConfig } from "@/features/master-data/configs";
import { ResourcePage } from "@/features/resources/resource-page";

export default function Page() {
  return <ResourcePage config={citiesConfig} />;
}
