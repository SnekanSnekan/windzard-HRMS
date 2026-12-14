"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { usePermissions } from "@/features/rbac/use-permissions";
import { canAny } from "@/lib/rbac/can";
import { pagePermissions } from "./page-permissions";

function PageStatus({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex min-h-[50vh] items-center justify-center text-[13px] text-muted">
      {children}
    </div>
  );
}

/**
 * The page guard (RBAC blueprint §10, S5), wrapped around every page in the
 * app shell.
 *
 * A page the user may not open is never rendered — so it never fetches its
 * data — and the browser is sent to /access-denied, which names the module.
 * While the permissions load, the loading state shows instead of the page.
 * Which permission opens which page is ./page-permissions.ts.
 *
 * Convenience only: the API refuses the data regardless.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { access, isLoading } = usePermissions();

  const perms = pagePermissions(pathname);
  const open = perms !== null && perms.length === 0;
  const allowed = open || (access !== null && perms !== null && canAny(access, perms));
  const denied = !allowed && access !== null;

  useEffect(() => {
    if (denied) router.replace(`/access-denied?from=${encodeURIComponent(pathname)}`);
  }, [denied, pathname, router]);

  if (allowed) return <>{children}</>;
  if (!access && !isLoading) {
    return <PageStatus>Could not load your permissions. Refresh the page to try again.</PageStatus>;
  }
  return <PageStatus>Loading…</PageStatus>;
}
