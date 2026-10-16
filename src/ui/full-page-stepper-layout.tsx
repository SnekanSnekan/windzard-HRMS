"use client";

import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import { StepperNav, type StepDef, type StepperState } from "@/ui/stepper";

type FullPageStepperLayoutProps = {
  title: string;
  description?: string;
  steps: StepDef[];
  stepper: StepperState;
  onBack: () => void;
  backLabel?: string;
  children: ReactNode;
  className?: string;
};

export function FullPageStepperLayout({
  title,
  description,
  steps,
  stepper,
  onBack,
  backLabel = "Back to list",
  children,
  className,
}: FullPageStepperLayoutProps) {
  return (
    <section className={cn("min-w-0 w-full space-y-6", className)}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        <Button type="button" variant="outline" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" /> {backLabel}
        </Button>
      </header>
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[190px_minmax(0,1fr)]">
        <StepperNav steps={steps} stepper={stepper} />
        <div className="min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-6">
          {children}
        </div>
      </div>
    </section>
  );
}
