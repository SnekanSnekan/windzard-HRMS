import type { ComponentType, ReactNode } from "react";

import { cn } from "@/lib/utils";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/**
 * Icon chip and title shared by every card on the settings page, the profile
 * page and the employee record (src/features/users/user-details-page.tsx),
 * which was redesigned to match this page and imports these two rather than
 * copying the class strings — so the look cannot drift between them.
 */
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
        {/* break-words because this carries the signed-in user's email on the
            settings page: one unbreakable token with no space to wrap at, so
            on a phone it ran past the card and widened the page. min-w-0 above
            lets the box shrink; only this lets the word itself break. */}
        {description && <p className="-mt-1 text-xs break-words text-muted">{description}</p>}
      </div>
    </div>
  );
}

export function SettingsCard({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5", className)} {...props} />;
}
