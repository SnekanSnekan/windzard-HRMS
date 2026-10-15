"use client";

import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { OTP_LENGTH, OTP_MAX_ATTEMPTS, maskEmail, useSimulatedOtp } from "./simulated-otp";

const messages = {
  wrong: (left: number) => `That code is not right. ${left} attempt${left === 1 ? "" : "s"} left.`,
  expired: () => "This code has expired. Request a new one.",
  locked: () => `Too many wrong attempts (${OTP_MAX_ATTEMPTS}). Request a new code.`,
  incomplete: () => `Enter all ${OTP_LENGTH} digits.`,
};

type OtpStepProps = {
  email: string;
  onVerified: () => void;
  /** previous step */
  onBack: () => void;
  /** leave the flow */
  onCancel: () => void;
  verifyLabel?: string;
  /** sends the first code on mount (default true) */
  autoSend?: boolean;
};

/**
 * Step 2 of change/forgot password: masked email, 6-digit code, Resend with a
 * countdown, Back and Cancel. Codes are simulated (see simulated-otp.ts).
 */
export function OtpStep({ email, onVerified, onBack, onCancel, verifyLabel = "Verify", autoSend = true }: OtpStepProps) {
  const otp = useSimulatedOtp();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (autoSend) otp.send();
    // send once when the step opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = () => {
    const result = otp.verify(value);
    if (result.ok) {
      setError(null);
      setVerified(true);
      onVerified();
      return;
    }
    setError(messages[result.reason](result.attemptsLeft));
    if (result.reason !== "incomplete") setValue("");
  };

  const resend = () => {
    otp.send();
    setValue("");
    setError(null);
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-5"
    >
      <div className="flex items-start gap-3 rounded-xl bg-well p-3 text-[13px] text-ink-2">
        <MailCheck size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
        <p>
          We sent a 6-digit code to <span className="font-medium text-ink">{maskEmail(email)}</span>. It expires in 5 minutes.
          <span className="mt-1 block text-xs text-muted">Demo only: the code appears in the notification at the top of the screen.</span>
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="otp-input">Verification code</Label>
        <InputOTP
          id="otp-input"
          maxLength={OTP_LENGTH}
          value={value}
          onChange={(next) => {
            setValue(next.replace(/\D/g, ""));
            setError(null);
          }}
          pattern="^[0-9]*$"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? "otp-error" : undefined}
          disabled={verified}
        >
          <InputOTPGroup>
            {Array.from({ length: OTP_LENGTH }, (_, index) => (
              <InputOTPSlot key={index} index={index} className="size-10 text-base" aria-invalid={Boolean(error) || undefined} />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error && (
          <p id="otp-error" role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between text-[13px]">
        <span className="text-muted">Didn&apos;t get it?</span>
        <Button type="button" variant="link" size="sm" disabled={!otp.canResend || verified} onClick={resend}>
          {otp.canResend ? "Resend code" : `Resend code in ${otp.resendIn}s`}
        </Button>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="outline" onClick={onBack} disabled={verified}>
          Back
        </Button>
        <Button type="submit" disabled={verified}>
          {verifyLabel}
        </Button>
      </div>
    </form>
  );
}
