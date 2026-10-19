"use client";

import { useForm } from "@tanstack/react-form";
import { ArrowRight, Loader2, Lock, Mail, ShieldCheck, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { demoAccounts, findDemoAccount, isDemoMode, startDemoSession } from "@/lib/demo";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/features/session/session-store";
import type { SessionUser } from "@/queries/dashboard";
import { FieldError, errorText } from "./field-error";
import { PasswordInput } from "./password-input";
import { loginSchema } from "./schemas";

const REMEMBER_KEY = "wz-remember-email";

const schema = loginSchema;

const demoIcons = { admin: ShieldCheck, employee: User } as const;

function readRemembered() {
  try {
    return window.localStorage.getItem(REMEMBER_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Only the email is remembered, never the password. */
function writeRemembered(email: string | null) {
  try {
    if (email) window.localStorage.setItem(REMEMBER_KEY, email);
    else window.localStorage.removeItem(REMEMBER_KEY);
  } catch {}
}

export function LoginForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [remember, setRemember] = useState(false);
  const [selectedDemo, setSelectedDemo] = useState<string | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);

  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onSubmit: schema },
    onSubmit: async ({ value }) => {
      setFormError(null);
      const email = value.email.trim();
      writeRemembered(remember ? email : null);

      // demo accounts never reach the API
      // with the real backend the demo accounts are ordinary seeded users: they go through the API
      const demo = isDemoMode ? findDemoAccount(email, value.password) : undefined;
      if (demo) {
        startDemoSession(demo);
        useSessionStore.getState().setUser(demo.user as SessionUser);
        toast.success("Login successful (demo)");
        router.push("/dashboard");
        return;
      }

      // Frontend-only phase: there is no backend to sign in to
      if (isDemoMode) {
        const message = "Demo mode: sign in with Demo Admin or Demo User.";
        setFormError(message);
        toast.error(message);
        return;
      }

      // a server that never answers (no database reachable) must not lock the form
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);
      try {
        const response = await fetch("/api/users/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password: value.password }),
          signal: controller.signal,
        });
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        if (!response.ok) throw new Error(data.message || "Login failed");
        toast.success(data.message);
        router.push("/dashboard");
      } catch (error) {
        const message =
          error instanceof DOMException && error.name === "AbortError"
            ? "The server did not respond. Please try again."
            : error instanceof Error
              ? error.message
              : "Login failed";
        setFormError(message);
        toast.error(message);
      } finally {
        window.clearTimeout(timer);
      }
    },
  });

  // prefill the remembered email (browser-only storage, so after mount)
  useEffect(() => {
    const saved = readRemembered();
    if (saved) {
      form.setFieldValue("email", saved);
      setRemember(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickDemo = (role: string) => {
    const account = demoAccounts.find((item) => item.role === role);
    if (!account) return;
    setSelectedDemo(role);
    setFormError(null);
    form.setFieldValue("email", account.email);
    form.setFieldValue("password", account.password);
  };

  return (
    <div className="rounded-2xl bg-white/95 p-6 shadow-2xl shadow-slate-900/10 ring-1 ring-slate-200/70 backdrop-blur sm:p-8 dark:bg-[#111c33]/85 dark:shadow-black/40 dark:ring-white/10">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">Sign In</h2>
        <p className="mt-1 text-sm text-ink-2">Access your account to continue</p>
      </div>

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
                <Label htmlFor="login-email">Email</Label>
                <div className="relative">
                  <Mail size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    placeholder="Enter your email"
                    className="h-11 pl-9"
                    value={field.state.value}
                    onChange={(event) => {
                      field.handleChange(event.target.value);
                      setSelectedDemo(null);
                    }}
                    onBlur={field.handleBlur}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? "login-email-error" : undefined}
                  />
                </div>
                <FieldError id="login-email-error" message={error} />
              </div>
            );
          }}
        </form.Field>

        <form.Field name="password">
          {(field) => {
            const error = field.state.meta.isTouched || form.state.submissionAttempts > 0 ? errorText(field.state.meta.errors) : undefined;
            return (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Lock size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <PasswordInput
                    id="login-password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="h-11 pl-9"
                    value={field.state.value}
                    onChange={(event) => {
                      field.handleChange(event.target.value);
                      setSelectedDemo(null);
                    }}
                    onBlur={field.handleBlur}
                    aria-invalid={Boolean(error) || undefined}
                    aria-describedby={error ? "login-password-error" : undefined}
                  />
                </div>
                <FieldError id="login-password-error" message={error} />
              </div>
            );
          }}
        </form.Field>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Checkbox id="login-remember" checked={remember} onCheckedChange={(checked) => setRemember(checked === true)} />
            <Label htmlFor="login-remember" className="font-normal">
              Remember me
            </Label>
          </div>
          <Link href="/forgot-password" className="text-[13px] font-medium text-brand hover:underline">
            Forgot password?
          </Link>
        </div>

        {formError && (
          <p role="alert" className="rounded-lg bg-brand-50 px-3 py-2 text-[13px] text-destructive">
            {formError}
          </p>
        )}

        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(submitting) => (
            <Button type="submit" size="lg" disabled={submitting} className="h-11 w-full">
              {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {submitting ? "Signing in…" : "Sign In"}
              {!submitting && <ArrowRight aria-hidden="true" />}
            </Button>
          )}
        </form.Subscribe>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-muted" role="separator">
        <span className="h-px flex-1 bg-line" />
        OR
        <span className="h-px flex-1 bg-line" />
      </div>

      <section aria-label="Demo accounts" className="flex flex-col gap-3">
        <Button type="button" variant="outline" size="lg" className="h-11 w-full" aria-expanded={demoOpen} onClick={() => setDemoOpen((open) => !open)}>
          <User aria-hidden="true" /> Use Demo Account
        </Button>
        {demoOpen && (
          <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Choose a demo account">
            {demoAccounts.map((account) => {
              const Icon = demoIcons[account.role as keyof typeof demoIcons] ?? User;
              const selected = selectedDemo === account.role;
              return (
                <button
                  key={account.role}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => pickDemo(account.role)}
                  className={cn(
                    "flex flex-col items-start gap-1 rounded-xl p-3 text-left text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    selected ? "bg-brand-50 ring-2 ring-brand" : "bg-well ring-1 ring-line hover:bg-accent"
                  )}
                >
                  <span className="flex items-center gap-2 font-medium text-ink">
                    <Icon size={16} className="text-brand" aria-hidden="true" />
                    {account.label}
                    {selected && <span className="text-xs font-normal text-brand">Selected</span>}
                  </span>
                  <span className="text-xs text-muted">{account.description}</span>
                </button>
              );
            })}
            <p className="text-xs text-muted sm:col-span-2">Choose an account to fill the form, then press Sign In.</p>
          </div>
        )}
      </section>

      <div className="mt-6 flex items-start gap-3">
        <ShieldCheck size={22} className="mt-0.5 shrink-0 text-ink-2" aria-hidden="true" />
        <div>
          <p className="text-[13px] font-medium text-ink-2">Secure Login</p>
          <p className="text-xs text-muted">Your data is protected with industry-standard security.</p>
        </div>
      </div>

      <p className="mt-5 text-center text-[13px] text-ink-2">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-medium text-brand hover:underline">
          Register
        </Link>
      </p>
    </div>
  );
}
