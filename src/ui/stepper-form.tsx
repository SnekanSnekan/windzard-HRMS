"use client";

import type { FormEvent, ReactNode } from "react";

import { cn } from "@/lib/cn";
import { StepperFooter, StepperNav, type StepDef, type StepperState } from "@/ui/stepper";

/*
 * The shell every multi-step form wears, taken from the Add User page so the
 * five of them look and behave the same.
 *
 * Before this, each form built its own: two stacked the step nav above the
 * fields instead of beside them, two wrapped the fields in a surface card and
 * two did not, and the footer sat inside the content column in some and
 * outside it in others. The layout lives here now; a form supplies only its
 * steps and its fields.
 */

type StepperFormProps = {
  id?: string;
  steps: StepDef[];
  stepper: StepperState;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel?: () => void;
  submitting?: boolean;
  /** label of the final submit button (default "Submit") */
  submitLabel?: string;
  children: ReactNode;
  formRef?: React.Ref<HTMLFormElement>;
  className?: string;
};

export function StepperForm({
  id,
  steps,
  stepper,
  onSubmit,
  onCancel,
  submitting,
  submitLabel,
  children,
  formRef,
  className,
}: StepperFormProps) {
  return (
    <form
      id={id}
      ref={formRef}
      noValidate
      autoComplete="off"
      onSubmit={onSubmit}
      className={cn("grid grid-cols-1 items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]", className)}
    >
      <StepperNav steps={steps} stepper={stepper} />
      <div className="flex min-w-0 flex-col gap-4">
        {children}
        {/* Legacy "Submit" / "Cancel"; Cancel closes instead of reloading (ledger #40) */}
        <StepperFooter stepper={stepper} onCancel={onCancel} submitting={submitting} submitLabel={submitLabel} className="mt-auto" />
      </div>
    </form>
  );
}

/** One carded group of fields inside a step, as the Add User page draws them. */
export function FormSection({ id, heading, children }: { id: string; heading?: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={heading ? `${id}-heading` : undefined}
      className="flex flex-col gap-4 rounded-2xl bg-canvas/60 p-4 ring-1 ring-line sm:p-5"
    >
      {heading && (
        <h3 id={`${id}-heading`} className="text-[13px] font-semibold uppercase tracking-wide text-ink-2">
          {heading}
        </h3>
      )}
      {children}
    </section>
  );
}

/** The 12-column field grid the forms lay their inputs out on. */
export function FormGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-12", className)}>{children}</div>;
}
