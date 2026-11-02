"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/*
 * How this browser wants the dashboard shown.
 *
 * The timeframe switch used to be `useState(true)` inside DashboardPage. The
 * dashboard unmounts the moment you open any other page, so the choice went
 * with it: turn the timeframe off, walk to Attendance, come back, and it was
 * on again with the month pill beside it — the setting had not been ignored,
 * it had ceased to exist. Lifting it here keeps it for as long as the browser
 * does, which is what a view preference someone deliberately set should do.
 *
 * Persisted rather than held in memory on purpose: a reload is not a change of
 * mind. It is the same trade `wz-nav-seen` makes — per-browser, so another
 * device starts at the default, which for a display preference is fine.
 *
 * Safe to rehydrate from localStorage without guarding: a protected page is
 * served as <Loading /> (SessionGate), so the dashboard is only ever rendered
 * on the client, after the session resolves. Nothing here is in the server's
 * HTML to disagree with.
 *
 * Only the timeframe lives here. The selected client in the analytics card is
 * a drill-down, not a setting — coming back to a fresh dashboard rather than
 * one still filtered to "Acme Industries" is the behaviour you want.
 */
type DashboardPrefs = {
  /** false shows every task ever, and the range pill reads "All time" */
  timeframeOn: boolean;
  setTimeframeOn: (on: boolean) => void;
};

export const useDashboardPrefs = create<DashboardPrefs>()(
  persist(
    (set) => ({
      timeframeOn: true,
      setTimeframeOn: (on) => set({ timeframeOn: on }),
    }),
    { name: "wz-dashboard-prefs" }
  )
);
