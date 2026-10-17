
"use client";

import { forwardRef, type InputHTMLAttributes } from "react";
import { Check, Minus } from "lucide-react";

import { cn } from "@/lib/cn";

type CheckboxProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  indeterminate?: boolean;
};

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    { className, indeterminate = false, checked, disabled, ...props },
    ref
  ) {
    return (
      <label
        className={cn(
          "relative inline-flex size-5 shrink-0 cursor-pointer items-center justify-center align-middle",
          disabled && "cursor-not-allowed opacity-50",
          className
        )}
      >
        <input
          {...props}
          ref={ref}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-checked={indeterminate ? "mixed" : checked}
          className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />

        <span
          aria-hidden="true"
          className={cn(
  "flex size-[18px] items-center justify-center rounded-full border border-red-300 bg-surface text-red-500 transition-colors",
  "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-red-400",
  "peer-checked:border-red-500 peer-checked:bg-red-500 peer-checked:text-white",
  indeterminate && "border-red-500 bg-red-500 text-white"
)}
        >
          {indeterminate ? (
            <Minus size={13} strokeWidth={3} />
          ) : checked ? (
            <Check size={13} strokeWidth={3} />
          ) : null}
        </span>
      </label>
    );
  }
);

Checkbox.displayName = "Checkbox";
