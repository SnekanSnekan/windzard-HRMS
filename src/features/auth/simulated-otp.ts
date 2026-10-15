"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * Simulated one-time passcode, for the change-password and forgot-password
 * flows. No email is sent and no password is changed: the code is generated in
 * the browser and shown as a notification, so the UI can be demonstrated without
 * a mail service. Replace `send()` with a real API call when the backend ships.
 */
export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 300;
export const OTP_RESEND_SECONDS = 30;
export const OTP_MAX_ATTEMPTS = 3;

/** "arun.kumar@windzard.com" → "a*********@w******.com" */
export function maskEmail(email: string) {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return email;
  const dot = domain.lastIndexOf(".");
  const host = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot) : "";
  const hide = (value: string) => (value.length <= 1 ? value : value[0] + "*".repeat(Math.min(value.length - 1, 8)));
  return `${hide(local)}@${hide(host)}${tld}`;
}

export type OtpResult =
  | { ok: true }
  | { ok: false; reason: "wrong" | "expired" | "locked" | "incomplete"; attemptsLeft: number };

export function useSimulatedOtp() {
  const code = useRef("");
  const expiresAt = useRef(0);
  const attempts = useRef(0);
  const [resendIn, setResendIn] = useState(0);
  const [sent, setSent] = useState(false);

  // countdown for the Resend button
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const send = useCallback(() => {
    code.current = String(Math.floor(Math.random() * 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
    expiresAt.current = Date.now() + OTP_TTL_SECONDS * 1000;
    attempts.current = 0;
    setResendIn(OTP_RESEND_SECONDS);
    setSent(true);
    toast.info(`Demo OTP: ${code.current}`, {
      description: "Simulated. No email is sent and nothing is changed.",
      duration: 15000,
    });
  }, []);

  const verify = useCallback((input: string): OtpResult => {
    if (input.length < OTP_LENGTH) return { ok: false, reason: "incomplete", attemptsLeft: OTP_MAX_ATTEMPTS - attempts.current };
    if (attempts.current >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "locked", attemptsLeft: 0 };
    if (Date.now() > expiresAt.current) return { ok: false, reason: "expired", attemptsLeft: OTP_MAX_ATTEMPTS - attempts.current };
    if (input !== code.current) {
      attempts.current += 1;
      const attemptsLeft = OTP_MAX_ATTEMPTS - attempts.current;
      return { ok: false, reason: attemptsLeft > 0 ? "wrong" : "locked", attemptsLeft };
    }
    return { ok: true };
  }, []);

  return { send, verify, resendIn, canResend: resendIn <= 0, sent };
}
