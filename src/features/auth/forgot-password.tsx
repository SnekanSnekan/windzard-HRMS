"use client";

import { useForm } from "@tanstack/react-form";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { AuthLayout } from "./auth-layout";
import { FieldError, errorText } from "./field-error";
import { OtpStep } from "./otp-step";
import { PasswordInput } from "./password-input";
import { PasswordStrength } from "./password-strength";
import { passwordSchema } from "./register-form";

type Step = "email" | "otp" | "password" | "done";

const titles: Record<Step, { title: string; subtitle: string }> = {
  email: { title: "Forgot password", subtitle: "Enter your email and we will send a verification code." },
  otp: { title: "Verify your email", subtitle: "Enter the code to continue." },
  password: { title: "Set a new password", subtitle: "Choose a strong password." },
  done: { title: "All done", subtitle: "" },
};

const emailSchema = z.object({ email: z.string().trim().min(1, "Email is required").email("Enter a valid email address") });
const passwordFormSchema = z
  .object({ password: passwordSchema, confirm: z.string().min(1, "Confirm your password") })
  .refine((value) => value.password === value.confirm, { path: ["confirm"], message: "Passwords do not match" });

function EmailStep({ initial, onNext }: { initial: string; onNext: (email: string) => void }) {
  const form = useForm({
    defaultValues: { email: initial },
    validators: { onSubmit: emailSchema },
    onSubmit: ({ value }) => onNext(value.email.trim()),
  });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-4"
    >
      <form.Field name="email">
        {(field) => {
          const error = field.state.meta.isTouched || form.state.submissionAttempts > 0 ? errorText(field.state.meta.errors) : undefined;
          return (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fp-email">Email</Label>
              <Input
                id="fp-email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="you@company.com"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? "fp-email-error" : undefined}
              />
              <FieldError id="fp-email-error" message={error} />
            </div>
          );
        }}
      </form.Field>
      <Button type="submit" size="lg" className="w-full">
        Send code
      </Button>
      <Link href="/login" className="text-center text-[13px] font-medium text-brand hover:underline">
        Back to sign in
      </Link>
    </form>
  );
}

function PasswordStep({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const form = useForm({
    defaultValues: { password: "", confirm: "" },
    validators: { onSubmit: passwordFormSchema },
    onSubmit: () => onDone(),
  });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-4"
    >
      <form.Field name="password">
        {(field) => {
          const error = field.state.meta.isTouched || form.state.submissionAttempts > 0 ? errorText(field.state.meta.errors) : undefined;
          return (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fp-password">New password</Label>
              <PasswordInput
                id="fp-password"
                autoComplete="new-password"
                autoFocus
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? "fp-password-error fp-password-strength" : "fp-password-strength"}
              />
              <PasswordStrength id="fp-password-strength" value={field.state.value} />
              <FieldError id="fp-password-error" message={error} />
            </div>
          );
        }}
      </form.Field>
      <form.Field name="confirm">
        {(field) => {
          const error = field.state.meta.isTouched || form.state.submissionAttempts > 0 ? errorText(field.state.meta.errors) : undefined;
          return (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fp-confirm">Confirm new password</Label>
              <PasswordInput
                id="fp-confirm"
                autoComplete="new-password"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                onBlur={field.handleBlur}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? "fp-confirm-error" : undefined}
              />
              <FieldError id="fp-confirm-error" message={error} />
            </div>
          );
        }}
      </form.Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }))}>
          Cancel
        </Link>
        <Button type="button" variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button type="submit">Reset password</Button>
      </div>
    </form>
  );
}

/** Three simulated steps; nothing is sent or changed on the server. */
export function ForgotPassword() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const { title, subtitle } = titles[step];

  return (
    <AuthLayout title={title} subtitle={subtitle || undefined}>
      {step === "email" && (
        <EmailStep
          initial={email}
          onNext={(value) => {
            setEmail(value);
            setStep("otp");
          }}
        />
      )}
      {step === "otp" && (
        <OtpStep email={email} onBack={() => setStep("email")} onCancel={() => router.push("/login")} onVerified={() => setStep("password")} />
      )}
      {step === "password" && <PasswordStep onBack={() => setStep("otp")} onDone={() => setStep("done")} />}
      {step === "done" && (
        <div className="flex flex-col items-center gap-4 text-center">
          <CheckCircle2 size={40} className="text-brand" aria-hidden="true" />
          <p role="status" className="text-[13px] text-ink-2">
            Password reset (simulated). No real password was changed.
          </p>
          <Link href="/login" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            Back to sign in
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
