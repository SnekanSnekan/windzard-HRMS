import { cn } from "@/lib/utils";

export const passwordRules = [
  { test: (v: string) => v.length >= 8, label: "8+ characters" },
  { test: (v: string) => /[a-z]/.test(v) && /[A-Z]/.test(v), label: "upper and lower case" },
  { test: (v: string) => /\d/.test(v), label: "a number" },
  { test: (v: string) => /[^A-Za-z0-9]/.test(v), label: "a symbol" },
];

const levels = ["Weak", "Weak", "Fair", "Good", "Strong"] as const;
const bars = ["bg-destructive", "bg-destructive", "bg-brand", "bg-ink-2", "bg-ink"];

export function passwordScore(value: string) {
  return value ? passwordRules.filter((rule) => rule.test(value)).length : 0;
}

export function PasswordStrength({ value, id }: { value: string; id?: string }) {
  const score = passwordScore(value);
  const missing = passwordRules.filter((rule) => !rule.test(value)).map((rule) => rule.label);
  return (
    <div id={id} className="flex flex-col gap-1.5" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span key={segment} className={cn("h-1.5 flex-1 rounded-full bg-well ring-1 ring-line", score >= segment && bars[score] + " ring-0")} />
        ))}
      </div>
      <p className="text-xs text-muted">
        {value ? (
          <>
            Strength: <span className="font-medium text-ink">{levels[score]}</span>
            {missing.length > 0 && ` · add ${missing.join(", ")}`}
          </>
        ) : (
          "Use 8+ characters with upper and lower case, a number and a symbol."
        )}
      </p>
    </div>
  );
}
