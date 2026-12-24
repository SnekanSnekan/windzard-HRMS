"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { Period } from "./lib/metrics";

/*
 * How this browser wants the dashboard shown.
 *
 * Kept outside DashboardPage because the dashboard unmounts the moment you open
 * any other page: a choice held in useState went with it. Persisted, per
 * browser, because a reload is not a change of mind.
 *
 * The period filter replaced the on/off "Timeframe" switch, which could only
 * show the current month or everything. Version 1 migrates the old switch:
 * on → "this-month", off → "all".
 *
 * The selected client in the analytics card is a drill-down, not a setting, so
 * it is not kept here.
 */
type DashboardPrefs = {
  /** "all" shows every task ever, and the range pill reads "All time" */
  period: Period;
  setPeriod: (period: Period) => void;
};

export const useDashboardPrefs = create<DashboardPrefs>()(
  persist(
    (set) => ({
      period: "this-month",
      setPeriod: (period) => set({ period }),
    }),
    {
      name: "wz-dashboard-prefs",
      version: 1,
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as { timeframeOn?: boolean; period?: Period };
        if (version < 1) return { period: old.timeframeOn === false ? "all" : "this-month" } as DashboardPrefs;
        return old as DashboardPrefs;
      },
    }
  )
);
