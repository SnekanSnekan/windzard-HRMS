"use client";

import { useState } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { OtpStep } from "@/features/auth/otp-step";
import { passwordSchema } from "@/features/auth/schemas";
import { isDemoActive } from "@/lib/demo";
import { ApiError, http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { useSessionUser } from "@/queries/dashboard";
import { PasswordField, StrengthMeter } from "./password-field";
import { CardHeading } from "./settings-card";

// Same rules the API enforces (src/features/auth/schemas.ts), plus this form's confirm field
const schema = z
  .object({
    current: z.string().min(1, "Current password is required"),
    next: passwordSchema,
    confirm: z.string().min(1, "Confirm your new password"),
  })
  .superRefine((value, ctx) => {
    if (value.next && value.next === value.current) {
      ctx.addIssue({ code: "custom", path: ["next"], message: "New password must be different from the current one" });
    }
    if (value.confirm && value.confirm !== value.next) {
      ctx.addIssue({ code: "custom", path: ["confirm"], message: "Passwords do not match" });
    }
  });

const empty = { current: "", next: "", confirm: "" };

type Step = 1 | 2 | "done";

const stepLabel = { 1: "Step 1 of 2 · Verify your password", 2: "Step 2 of 2 · Verify your email" } as const;
const realStepLabel = "Confirm your current password";

/** Real accounts change the password through the API; the demo flow (with its simulated OTP) sends nothing. */
export function ChangePassword() {
  const { user } = useSessionUser();
  const [step, setStep] = useState<Step>(1);
  const [currentError, setCurrentError] = useState<string>();

  const form = useForm({
    defaultValues: empty,
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      if (!isDemoActive()) {
        // Real account: the current password is the proof of identity. The OTP step is not used,
        // because the code is simulated and must never stand in for real verification.
        try {
          const response = await http.post<unknown>("/api/users/change-password", {
            currentPassword: value.current,
            newPassword: value.next,
          });
          form.reset(empty);
          setStep("done");
          notify.success(response.message);
        } catch (error) {
          if (error instanceof ApiError && error.message === "Current password is incorrect") setCurrentError(error.message);
          else notify.error(error);
        }
        return;
      }
      /*
       * Demo mode: nothing is stored, so there is no current password to check
       * against. It used to compare `demo.password`, a plaintext string on the
       * account — which was shipped in the /login chunk and has been removed
       * (src/lib/demo.ts). The mock flow simply advances; the real flow above
       * is the one that verifies anything.
       */
      setStep(2);
    },
  });

  const canContinue = useStore(form.store, (state) => state.canSubmit && state.isDirty && !state.isSubmitting);
  const submitting = useStore(form.store, (state) => state.isSubmitting);
  const demoFlow = isDemoActive();

  // Wipes every password from memory and returns to step 1
  const reset = () => {
    form.reset(empty);
    setCurrentError(undefined);
    setStep(1);
  };

  const messageOf = (errors: unknown[], show: boolean) => {
    if (!show) return undefined;
    const first = errors.find(Boolean);
    return typeof first === "string" ? first : (first as { message?: string } | undefined)?.message;
  };

  return (
    <section aria-labelledby="password-heading" className="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
      <CardHeading id="password-heading" icon={ShieldCheck} title="Security: change password" />
      {step !== "done" && (
        <p className="mt-2 text-xs text-muted" aria-live="polite">
          {demoFlow ? stepLabel[step] : realStepLabel}
        </p>
      )}
      {step !== "done" && demoFlow && (
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          {[1, 2].map((n) => (
            <span key={n} className={`h-1 flex-1 rounded-full ${n <= step ? "bg-brand" : "bg-well ring-1 ring-line"}`} />
          ))}
        </div>
      )}

      <div className="mt-5">
        {step === 1 && (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
            className="flex flex-col gap-4"
          >
            <form.Field name="current">
              {(field) => (
                <PasswordField
                  label="Current password"
                  autoComplete="current-password"
                  value={field.state.value}
                  onChange={(value) => {
                    setCurrentError(undefined);
                    field.handleChange(value);
                  }}
                  onBlur={field.handleBlur}
                  error={currentError ?? messageOf(field.state.meta.errors, field.state.meta.isTouched)}
                />
              )}
            </form.Field>
            <form.Field name="next">
              {(field) => (
                <PasswordField
                  label="New password"
                  autoComplete="new-password"
                  value={field.state.value}
                  onChange={field.handleChange}
                  onBlur={field.handleBlur}
                  error={messageOf(field.state.meta.errors, field.state.meta.isTouched)}
                >
                  <StrengthMeter password={field.state.value} />
                  <p className="text-xs text-muted">At least 8 characters with upper and lower case, a number and a symbol.</p>
                </PasswordField>
              )}
            </form.Field>
            <form.Field name="confirm">
              {(field) => (
                <PasswordField
                  label="Confirm new password"
                  autoComplete="new-password"
                  value={field.state.value}
                  onChange={field.handleChange}
                  onBlur={field.handleBlur}
                  error={messageOf(field.state.meta.errors, field.state.meta.isTouched)}
                />
              )}
            </form.Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={reset}>
                Cancel
              </Button>
              <Button type="submit" disabled={!canContinue}>
                {demoFlow ? "Continue" : submitting ? "Updating…" : "Update password"}
              </Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <OtpStep
            email={user.email ?? ""}
            verifyLabel="Verify"
            onBack={() => setStep(1)}
            onCancel={reset}
            onVerified={() => {
              // Drop the passwords now; the flow is simulated and never sends them
              form.reset(empty);
              setStep("done");
              notify.success("Password updated (simulated)");
            }}
          />
        )}

        {step === "done" && (
          <div className="flex flex-col items-start gap-4" role="status">
            <div className="flex items-start gap-3 text-[13px] text-ink-2">
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <p>{demoFlow ? "Password updated (simulated). No real password was changed." : "Your password has been updated."}</p>
            </div>
            <Button type="button" onClick={reset}>
              Done
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
