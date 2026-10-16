"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil } from "lucide-react";

import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";

/*
 * One multi-step helper for every long form: numbered steps with a progress
 * bar, Back / Next, and a final "Review & Submit" step. A form keeps all of its
 * values in its own state, so nothing is lost when moving between steps; it
 * only decides which step's fields to show and validates the current step
 * before `next()` moves on.
 */

export type StepDef = { id: string; title: string; description?: string };

export function useStepper(count: number) {
  const [index, setIndex] = useState(0);
  // the furthest step reached: earlier steps can be revisited from the header
  const [furthest, setFurthest] = useState(0);
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(count - 1, next));
    setIndex(clamped);
    setFurthest((current) => Math.max(current, clamped));
  };
  return {
    index,
    furthest,
    count,
    isFirst: index === 0,
    isLast: index === count - 1,
    /** the last data step: Next becomes "Review & Submit" */
    beforeReview: index === count - 2,
    go,
    next: () => go(index + 1),
    back: () => go(index - 1),
  };
}

export type StepperState = ReturnType<typeof useStepper>;

/** Windzard red (#EF4444) for the active and completed steps, the progress line and the primary buttons. */
const RED = "#ef4444";

/** Numbered steps joined by a line that fills red as you go, with a progress bar underneath. */
export function StepperNav({ steps, stepper, className }: { steps: StepDef[]; stepper: StepperState; className?: string }) {
  const { index, furthest, go } = stepper;
  const percent = Math.round(((index + 1) / steps.length) * 100);
  return (
    <nav aria-label="Form steps" className={cn("flex flex-col gap-4 rounded-2xl bg-canvas/90 p-4 ring-1 ring-line sm:p-5", className)}>
      <ol className="flex items-start">
        {steps.map((step, position) => {
          const done = position < index;
          const current = position === index;
          const reachable = position <= furthest;
          const last = position === steps.length - 1;
          return (
            <li key={step.id} className={cn("flex min-w-0 flex-col gap-2", !last && "flex-1")}>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => reachable && go(position)}
                  disabled={!reachable}
                  aria-current={current ? "step" : undefined}
                  aria-label={`Step ${position + 1}: ${step.title}`}
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold outline-none transition-all focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-default",
                    current && "text-white shadow-[0_8px_18px_-8px_#ef4444] ring-4 ring-[#ef4444]/20",
                    done && "text-white",
                    !current && !done && "bg-surface text-muted ring-1 ring-line"
                  )}
                  style={current || done ? { backgroundColor: RED } : undefined}
                >
                  {done ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : position + 1}
                </button>
                {!last && (
                  <span aria-hidden="true" className="mx-2 h-0.5 flex-1 overflow-hidden rounded-full bg-line">
                    <span className="block h-full transition-[width] duration-300" style={{ width: done ? "100%" : "0%", backgroundColor: RED }} />
                  </span>
                )}
              </div>
              <div className="hidden min-w-0 pr-2 sm:block">
                <p className={cn("text-[11px]", current ? "font-medium text-[#ef4444]" : "text-muted")}>Step {position + 1}</p>
                <p className={cn("truncate text-[13px] font-semibold", current || done ? "text-ink" : "text-muted")}>{step.title}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Form progress">
          <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${percent}%`, backgroundColor: RED }} />
        </div>
        <p className="shrink-0 text-xs text-muted">
          <span className="font-semibold text-ink">{percent}%</span>
          <span className="sm:hidden"> · {steps[index].title}</span>
        </p>
      </div>
    </nav>
  );
}

type FooterProps = {
  stepper: StepperState;
  onCancel?: () => void;
  submitting?: boolean;
  /** label of the final submit button (default "Submit") */
  submitLabel?: string;
  className?: string;
};

/** Back / Next, and Submit on the review step. Next and Submit are both form submits: the form decides what a submit means. */
export function StepperFooter({ stepper, onCancel, submitting = false, submitLabel = "Submit", className }: FooterProps) {
  return (
    <div // sticks to the bottom of the dialog's scroll area; the negative margins cancel the dialog body padding
    className={cn("sticky bottom-0 z-10 -mx-6 -mb-4 flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-6 py-4", className)}>
      <div>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
      </div>
      <div className="flex items-center gap-2">
        {!stepper.isFirst && (
          <Button variant="outline" onClick={stepper.back} disabled={submitting}>
            <ChevronLeft size={15} aria-hidden="true" /> Back
          </Button>
        )}
        {stepper.isLast ? (
          <Button type="submit" variant="primary" loading={submitting} className="bg-[#ef4444] hover:bg-[#dc2626]">
            {submitLabel}
          </Button>
        ) : (
          <Button type="submit" variant="primary" className="bg-[#ef4444] hover:bg-[#dc2626]">
            {stepper.beforeReview ? "Review & Submit" : "Next"} <ChevronRight size={15} aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}

export type ReviewGroup = {
  title: string;
  /** the step to jump to for edits */
  step?: number;
  items: { label: string; value: ReactNode }[];
};

/** Read-only summary of what was entered, with an Edit link per group. Empty values are left out. */
export function ReviewList({ groups, onEdit }: { groups: ReviewGroup[]; onEdit?: (step: number) => void }) {
  return (
    <div className="flex flex-col gap-3">
      {groups.map((group) => {
        const items = group.items.filter((item) => item.value !== "" && item.value != null);
        return (
          <section key={group.title} aria-label={group.title} className="rounded-2xl bg-canvas/60 p-4 ring-1 ring-line">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-ink">{group.title}</h3>
              {onEdit && group.step !== undefined && (
                <button
                  type="button"
                  onClick={() => onEdit(group.step!)}
                  className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-brand hover:bg-brand-50"
                >
                  <Pencil size={11} aria-hidden="true" /> Edit
                </button>
              )}
            </div>
            {items.length === 0 ? (
              <p className="text-xs text-muted">Nothing entered.</p>
            ) : (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                {items.map((item) => (
                  <div key={item.label} className="flex min-w-0 flex-col">
                    <dt className="text-[11px] text-muted">{item.label.trim()}</dt>
                    <dd className="break-words text-[13px] font-medium text-ink">{item.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        );
      })}
    </div>
  );
}
