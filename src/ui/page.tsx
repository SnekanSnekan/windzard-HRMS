import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type PageProps = {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Sits right beside the title (e.g. a Filters button), not with the actions on the far side */
  titleAside?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** Standard page canvas: the dashboard's white rounded panel with a title row. */
export function Page({ title, description, actions, titleAside, children, className }: PageProps) {
  return (
    <section className={cn("flex flex-col gap-6 rounded-[2rem] bg-surface p-4 shadow-[0_24px_60px_-32px_rgb(28_28_32/0.18)] ring-1 ring-line sm:p-6", className)}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {description && <p className="text-xs text-muted">{description}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] font-bold leading-tight tracking-tight text-subtle text-shadow-xs dark:text-white">{title}</h1>
            {titleAside}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}
