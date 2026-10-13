import type { ReactNode } from "react";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { AppShell } from "@/ui/layout/app-shell";
import { Toaster } from "@/ui/toaster";

/**
 * Layout for every rebuilt screen: the new shell, URL state (nuqs) and the
 * house toast layer. Routes listed in src/ui/layout/modern-routes.js skip the
 * legacy antd layout in LayoutProvider.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <NuqsAdapter>
      <AppShell>{children}</AppShell>
      <Toaster />
    </NuqsAdapter>
  );
}
