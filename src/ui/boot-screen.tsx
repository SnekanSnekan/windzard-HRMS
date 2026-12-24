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
      {/* a tab that already booted: a skeleton of the app, while the signed-in user loads */}
      <AppSkeleton />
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

/** One grey placeholder block. */
const Bone = ({ className = "" }: { className?: string }) => <div className={`rounded-full bg-well ${className}`} />;

/**
 * The app's shape, greyed out: icon rail, top bar, page title, stat cards and
 * table rows. Shown instead of the logo once a tab has already opened the app,
 * so a reload or a slow user fetch looks like the page arriving, not a spinner.
 */
function AppSkeleton() {
  return (
    <div className="boot-mini absolute inset-0 flex animate-pulse bg-canvas" aria-hidden="true">
      {/* icon rail (tablet and up) */}
      <div className="hidden w-20 shrink-0 flex-col items-center gap-3 py-4 md:flex">
        <div className="size-11 rounded-full bg-surface ring-1 ring-line" />
        {Array.from({ length: 7 }, (_, index) => (
          <Bone key={index} className="mt-2 size-10" />
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-5 px-4 py-2 md:pr-6">
        {/* top bar: search pill, then the round buttons */}
        <div className="flex h-14 items-center gap-3">
          <div className="h-10 w-full max-w-80 rounded-full bg-surface ring-1 ring-line" />
          <div className="ml-auto flex gap-2">
            <div className="size-10 rounded-full bg-surface ring-1 ring-line" />
            <div className="size-10 rounded-full bg-surface ring-1 ring-line" />
            <Bone className="size-10" />
          </div>
        </div>

        {/* page title and its action */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Bone className="h-6 w-48" />
            <Bone className="h-3 w-28" />
          </div>
          <Bone className="h-10 w-32" />
        </div>

        {/* stat cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex flex-col gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line">
              <Bone className="h-3 w-20" />
              <Bone className="h-6 w-16" />
            </div>
          ))}
        </div>

        {/* table */}
        <div className="flex flex-col overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
          <div className="flex gap-6 border-b border-line px-5 py-4">
            {Array.from({ length: 5 }, (_, index) => (
              <Bone key={index} className="h-3 flex-1" />
            ))}
          </div>
          {Array.from({ length: 7 }, (_, row) => (
            <div key={row} className="flex items-center gap-6 border-b border-line px-5 py-4 last:border-b-0">
              <Bone className="size-8 shrink-0" />
              {Array.from({ length: 4 }, (_, cell) => (
                <Bone key={cell} className={`h-3 flex-1 ${cell === 3 ? "max-w-24" : ""}`} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
