import Link from "next/link";
import { ShieldOff } from "lucide-react";

import { Page } from "@/ui/page";
import { pageModuleName } from "@/ui/rbac/page-permissions";

/**
 * Where the page guard sends someone who may not open a page (RBAC blueprint
 * §10, S5). `?from=` is the page they tried; it only names the module.
 */
export default async function AccessDeniedPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { from } = await searchParams;
  const moduleName = typeof from === "string" ? pageModuleName(from) : null;

  return (
    <Page title="Access denied">
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-brand-50 text-brand">
          <ShieldOff size={22} aria-hidden="true" />
        </span>
        <p className="max-w-md text-[15px] text-ink">
          You don&apos;t have access to {moduleName ?? "this page"}. Ask your HR admin if you need it.
        </p>
        <Link
          href="/dashboard"
          className="rounded-full bg-brand px-4 py-2 text-[13px] font-semibold text-white hover:bg-brand-600"
        >
          Back to Home
        </Link>
      </div>
    </Page>
  );
}
