import type { ReactNode } from "react";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import { AppShell } from "@/ui/layout/app-shell";

/**
 * Layout for every rebuilt screen: the new shell and URL state (nuqs). The
 * toast layer, theme and query client live in the root LayoutProvider.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <NuqsAdapter>
      <AppShell>{children}</AppShell>
    </NuqsAdapter>
  );
}
