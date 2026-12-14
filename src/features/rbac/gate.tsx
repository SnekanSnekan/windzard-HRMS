"use client";

import type { ReactNode } from "react";
import { ShieldOff } from "lucide-react";

import { isDemoActive } from "@/lib/demo";
import type { Action, ModuleKey } from "@/lib/rbac/catalogue";
import { Page } from "@/ui/page";
import { useCan, usePermissions } from "./use-permissions";

/**
 * Renders `children` only for a caller holding `module:action`. Nothing while
 * permissions load, nothing without the right: the central route guard and the
 * API are the real fences, this only keeps a page from flashing.
 */
export function RequirePermission({ module, action, children }: { module: ModuleKey; action: Action; children: ReactNode }) {
  const { isLoading } = usePermissions();
  const allowed = useCan(module, action);
  if (isLoading || !allowed) return null;
  return <>{children}</>;
}

/** Roles live only on the real server; demo mode has no backend for them. */
export const DEMO_NOTICE = "Roles are managed against the live server and aren't available in demo mode.";

export function DemoUnavailable({ title }: { title: string }) {
  return (
    <Page title={title}>
      <EmptyState icon={<ShieldOff className="size-5" aria-hidden />} title="Not available in demo mode">
        {DEMO_NOTICE}
      </EmptyState>
    </Page>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl px-4 py-12 text-center ring-1 ring-line">
      {icon && <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand">{icon}</span>}
      <p className="font-medium text-ink-2">{title}</p>
      {children && <p className="max-w-md text-[13px] text-muted">{children}</p>}
      {action}
    </div>
  );
}

/** A page that needs the live RBAC API: demo notice in demo mode, else gated on the permission. */
export function RbacPage({ title, module, action, children }: { title: string; module: ModuleKey; action: Action; children: ReactNode }) {
  if (isDemoActive()) return <DemoUnavailable title={title} />;
  return (
    <RequirePermission module={module} action={action}>
      {children}
    </RequirePermission>
  );
}
