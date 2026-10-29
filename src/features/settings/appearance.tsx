"use client";

import { useRef, type KeyboardEvent } from "react";
import { Monitor, Moon, Palette, Sun, type LucideIcon } from "lucide-react";

import { useTheme } from "@/features/theme/theme-provider";
import type { Theme } from "@/features/theme/theme";
import { cn } from "@/lib/utils";
import { CardHeading } from "./settings-card";

const options: { value: Theme; label: string; description: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", description: "Bright surfaces, best in daylight.", icon: Sun },
  { value: "dark", label: "Dark", description: "Easy on the eyes in low light.", icon: Moon },
  { value: "system", label: "System", description: "Match your device setting.", icon: Monitor },
];

export function Appearance() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  // Radio-group keyboard model: arrows move and select, Tab leaves the group
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    setTheme(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <section aria-labelledby="appearance-heading" className="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
      <CardHeading id="appearance-heading" icon={Palette} title="Appearance" description="Applies immediately and is remembered on this device." />

      {/*
        Three across from sm, back to one at lg, three again at xl.

        The settings page itself goes two-column at lg, so this card gets
        NARROWER as the viewport gets wider: ~440px, of which three tiles leave
        about 100px each for "System (currently Dark)". The breakpoints follow
        the column the card is actually in, not the window.
      */}
      <div role="radiogroup" aria-labelledby="appearance-heading" className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
        {options.map((option, index) => {
          const checked = theme === option.value;
          const Icon = option.icon;
          return (
            <button
              key={option.value}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => setTheme(option.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "flex flex-col items-start gap-2 rounded-2xl p-4 text-left ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                checked ? "bg-brand-50 ring-2 ring-brand" : "bg-well ring-line hover:ring-brand-100"
              )}
            >
              <Icon size={20} aria-hidden="true" className={checked ? "text-brand" : "text-ink-2"} />
              <span className="text-[13px] font-medium text-ink">
                {option.value === "system" ? `System (currently ${resolvedTheme === "dark" ? "Dark" : "Light"})` : option.label}
              </span>
              <span className="text-xs text-muted">{option.description}</span>
              {checked && <span className="text-xs font-medium text-brand">Selected</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
