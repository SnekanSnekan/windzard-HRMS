"use client";

import { useForm } from "@tanstack/react-form";
import { ArrowRight, Loader2, Lock, Mail, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { isDemoMode } from "@/lib/demo";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, errorText } from "./field-error";
import { PasswordInput } from "./password-input";
import { PasswordStrength } from "./password-strength";

export const passwordSchema = z
  .string()
  .min(1, "Password is required")
  .min(8, "Use at least 8 characters")
  .regex(/[a-z]/, "Add a lower-case letter")
  .regex(/[A-Z]/, "Add an upper-case letter")
  .regex(/\d/, "Add a number")
  .regex(/[^A-Za-z0-9]/, "Add a symbol");

const schema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Full name is required")
      .min(2, "Enter at least 2 characters")
      .max(80, "Use at most 80 characters"),
    email: z
      .string()
      .trim()
      .min(1, "Email is required")
      .email("Enter a valid email address"),
    password: passwordSchema,
    confirm: z.string().min(1, "Confirm your password"),
    terms: z
      .boolean()
      .refine(Boolean, "You must accept the Terms and Privacy Policy"),
  })
  .refine((value) => value.password === value.confirm, {
    path: ["confirm"],
    message: "Passwords do not match",
  });

export function RegisterForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const form = useForm({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirm: "",
      terms: false,
    },
    validators: { onSubmit: schema },
    onSubmit: async ({ value }) => {
      setFormError(null);
      // Frontend-only phase: nothing is created. Say so, and point to the demo accounts.
      if (isDemoMode) {
        toast.success(
          "Registration is simulated in demo mode. Sign in with Demo Admin or Demo User.",
        );
        router.push("/login");
        return;
      }
      // a server that never answers (no database reachable) must not lock the form
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch("/api/users/register", {
          signal: controller.signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // exactly the legacy payload: the route stores every key it receives
          body: JSON.stringify({
            name: value.name.trim(),
            email: value.email.trim().toLowerCase(),
            password: value.password,
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        if (!response.ok)
          throw new Error(data.message || "Registration failed");
        toast.success(data.message);
        router.push("/login");
      } catch (error) {
        const message =
          error instanceof DOMException && error.name === "AbortError"
            ? "The server did not respond. Please try again."
            : error instanceof Error
              ? error.message
              : "Registration failed";
        setFormError(message);
        toast.error(message);
      } finally {
        window.clearTimeout(timer);
      }
    },
  });

  const shown = (meta: { isTouched: boolean; errors: unknown[] }) =>
    meta.isTouched || form.state.submissionAttempts > 0
      ? errorText(meta.errors)
      : undefined;

  const icon =
    "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted";

  return (
    <div className="rounded-2xl bg-white/95 p-6 shadow-2xl shadow-slate-900/10 ring-1 ring-slate-200/70 backdrop-blur sm:p-8 dark:bg-[#111c33]/85 dark:shadow-black/40 dark:ring-white/10">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">
          Create Account
        </h2>
        <p className="mt-1 text-sm text-ink-2">Join Windzard to get started</p>
      </div>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
        className="flex flex-col gap-4"
      >
        <form.Field name="name">
          {(field) => {
            const error = shown(field.state.meta);
            return (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-name">Full name</Label>
                <div className="relative">
                  <User size={16} aria-hidden="true" className={icon} />
                  <Input
                    id="reg-name"
                    className="h-11 pl-9"
                    placeholder="Enter your full name"
                    autoComplete="name"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? "reg-name-error" : undefined}
                  />
                </div>
                <FieldError id="reg-name-error" message={error} />
              </div>
            );
          }}
        </form.Field>

        <form.Field name="email">
          {(field) => {
            const error = shown(field.state.meta);
            return (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-email">Email</Label>
                <div className="relative">
                  <Mail size={16} aria-hidden="true" className={icon} />
                  <Input
                    id="reg-email"
                    className="h-11 pl-9"
                    type="email"
                    autoComplete="email"
                    placeholder="Enter your email"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? "reg-email-error" : undefined}
                  />
                </div>
                <FieldError id="reg-email-error" message={error} />
              </div>
            );
          }}
        </form.Field>

        <form.Field name="password">
          {(field) => {
            const error = shown(field.state.meta);
            return (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-password">Password</Label>
                <div className="relative">
                  <Lock size={16} aria-hidden="true" className={icon} />
                  <PasswordInput
                    id="reg-password"
                    className="h-11 pl-9"
                    placeholder="Create a password"
                    autoComplete="new-password"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={
                      error
                        ? "reg-password-error reg-password-strength"
                        : "reg-password-strength"
                    }
                  />
                </div>
                <PasswordStrength
                  id="reg-password-strength"
                  value={field.state.value}
                />
                <FieldError id="reg-password-error" message={error} />
              </div>
            );
          }}
        </form.Field>

        <form.Field name="confirm">
          {(field) => {
            const error = shown(field.state.meta);
            return (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-confirm">Confirm password</Label>
                <div className="relative">
                  <Lock size={16} aria-hidden="true" className={icon} />
                  <PasswordInput
                    id="reg-confirm"
                    className="h-11 pl-9"
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? "reg-confirm-error" : undefined}
                  />
                </div>
                <FieldError id="reg-confirm-error" message={error} />
              </div>
            );
          }}
        </form.Field>

        <form.Field name="terms">
          {(field) => {
            const error = shown(field.state.meta);
            return (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="reg-terms"
                    checked={field.state.value}
                    onCheckedChange={(checked) =>
                      field.handleChange(checked === true)
                    }
                    onBlur={field.handleBlur}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? "reg-terms-error" : undefined}
                    className="mt-0.5"
                  />
                  <Label
                    htmlFor="reg-terms"
                    className="block font-normal leading-snug"
                  >
                    I agree to the{" "}
                    <button
                      type="button"
                      className="font-medium text-brand hover:underline"
                    >
                      Terms
                    </button>{" "}
                    and{" "}
                    <button
                      type="button"
                      className="font-medium text-brand hover:underline"
                    >
                      Privacy Policy
                    </button>
                  </Label>
                </div>
                <FieldError id="reg-terms-error" message={error} />
              </div>
            );
          }}
        </form.Field>

        {formError && (
          <p
            role="alert"
            className="rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-destructive"
          >
            {formError}
          </p>
        )}

        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(submitting) => (
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="h-11 w-full"
            >
              {submitting && (
                <Loader2 className="animate-spin" aria-hidden="true" />
              )}
              {submitting ? "Creating account…" : "Create Account"}
              {!submitting && <ArrowRight aria-hidden="true" />}
            </Button>
          )}
        </form.Subscribe>

        <p className="text-center text-[13px] text-ink-2">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-brand hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
