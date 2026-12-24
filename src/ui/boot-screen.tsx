"use client";

import { useEffect, useState } from "react";

import { BOOT_KEY } from "@/ui/boot-script";
import { BrandMark } from "@/ui/brand-mark";

/*
 * The opening loading screen, as the Windzard Enterprise web and the HRMS mobile
 * app have it: the Windzard logo and a red bar that fills over MIN_BOOT_MS, then
 * a fade. Once per browser TAB, when the app is opened — never on moving between
 * screens, and not again on a reload or a full-page navigation in that tab.
 *
 * "Once" used to be module state only, which a full page load resets, so any
 * navigation that ended up as a document load (a hard link, a reload, the dev
 * server's full refresh) replayed the whole 3-second logo. It is now also kept
 * in sessionStorage, and `bootScript` (run in <head>, before first paint) marks
 * <html data-booted> so the server-rendered copy is hidden by CSS before it can
 * flash. sessionStorage is per tab, so a new tab still opens with the logo. Not on sign-in, as in Enterprise. Automated browsers
 * (navigator.webdriver, i.e. Playwright) skip it so tests do not wait on it.
 *
 * The session gate shows it too (`hold`) while the signed-in user loads, and the
 * page's own copy takes over after: the clock is shared, so the bar carries on
 * from where it was instead of starting again.
 */

/** The loading screen stays at least this long, as in Enterprise. */
export const MIN_BOOT_MS = 3000;
const FADE_MS = 300;


/** module state: survives client navigation; sessionStorage carries it across full page loads */
let booted = false;
let startedAt: number | null = null;

function alreadyBooted() {
  if (booted) return true;
  try {
    booted = sessionStorage.getItem(BOOT_KEY) === "1";
  } catch {
    // storage blocked (privacy mode): fall back to once per page load
  }
  return booted;
}

function markBooted() {
  booted = true;
  try {
    sessionStorage.setItem(BOOT_KEY, "1");
  } catch {
    // see alreadyBooted
  }
}

const elapsed = () => (startedAt === null ? 0 : Math.min(MIN_BOOT_MS, performance.now() - startedAt));

export function BootScreen({ hold = false }: { hold?: boolean }) {
  const [phase, setPhase] = useState<"on" | "fading" | "off">(() => (booted && !hold ? "off" : "on"));
  // where the bar starts (a copy taking over keeps the fill), then where it is going
  const [from] = useState(() => elapsed() / MIN_BOOT_MS);
  const [fill, setFill] = useState(false);

  useEffect(() => {
    // the gate's copy always shows (never a blank screen while the user loads);
    // after the first boot it is the small spinner (see the markup below)
    if (alreadyBooted() && !hold) {
      setPhase("off");
      return;
    }
    if (navigator.webdriver) {
      if (!hold) markBooted();
      setPhase("off");
      return;
    }
    startedAt ??= performance.now();
    const raf = requestAnimationFrame(() => setFill(true));
    // the gate's copy never fades: the page replaces it once the user is known
    if (hold) return () => cancelAnimationFrame(raf);
    let fade: ReturnType<typeof setTimeout> | undefined;
    const done = setTimeout(() => {
      markBooted();
      setPhase("fading");
      fade = setTimeout(() => setPhase("off"), FADE_MS);
    }, MIN_BOOT_MS - elapsed());
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(done);
      clearTimeout(fade);
    };
  }, [hold]);

  if (phase === "off") return null;
  const left = Math.max(0, MIN_BOOT_MS - (fill ? elapsed() : 0));
  return (
    <div
      role="progressbar"
      aria-label="Loading Windzard HRMS"
      aria-busy="true"
      data-boot-screen=""
      data-hold={hold ? "" : undefined}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center gap-7 bg-canvas transition-opacity duration-300 ${
        phase === "fading" ? "pointer-events-none opacity-0" : ""
      }`}
    >
      {/* a tab that already booted: only this spinner, while the signed-in user loads */}
      <div className="boot-mini size-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <div className="boot-full contents">
      <BrandMark variant="wordmark" width={185} height={96} alt="Windzard" priority className="h-24 w-auto dark:hidden" />
      {/* the light-ink wordmark (the mobile app's splash-logo-dark) on the dark canvas */}
      {/* eslint-disable-next-line @next/next/no-img-element -- a bundled file, drawn once while the app opens */}
      <img src="/brand/windzard-logo-dark.png" alt="Windzard" width={185} height={96} className="hidden h-24 w-auto dark:block" />
      <div className="h-1 w-40 overflow-hidden rounded-full bg-accent">
        <div
          className="h-1 rounded-full bg-primary"
          style={{
            width: fill ? "100%" : `${from * 100}%`,
            transition: fill ? `width ${left}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)` : "none",
          }}
        />
      </div>
      <p className="text-sm text-muted">Loading Windzard HRMS…</p>
      </div>
    </div>
  );
}
