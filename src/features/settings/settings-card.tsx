import type { ComponentType, ReactNode } from "react";

import { cn } from "@/lib/utils";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** Icon chip and title shared by every card on the settings page and the profile page. */
export function CardHeading({ id, icon: IconComponent, title, description }: { id?: string; icon: Icon; title: string; description?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
        <IconComponent className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <h2 id={id} className="text-[15px] font-medium leading-8 text-ink">
          {title}
        </h2>
        {description && <p className="-mt-1 text-xs text-muted">{description}</p>}
      </div>
    </div>
  );
}

export function SettingsCard({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5", className)} {...props} />;
}
