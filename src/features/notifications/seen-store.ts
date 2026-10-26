"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/*
 * When this browser last looked at each sidebar section.
 *
 * Used only for the EMPLOYEE badges, which announce events — "your leave was
 * approved", "a task was assigned to you". An event badge has to clear once it
 * has been read, and there is no "read" flag on the records, so the marker
 * lives here instead. That keeps the feature to the frontend: no schema change,
 * no migration, no new API.
 *
 * The admin badges deliberately do NOT use this. Theirs count work waiting in a
 * queue (leave requests still to approve), which stays true until the queue is
 * actually cleared — hiding it after a glance would hide the work.
 *
 * Per-browser, like any localStorage value: a different device starts with
 * everything unseen. For an in-app hint that is the right trade against adding
 * a per-user column.
 */
type SeenState = {
  /** nav group id → epoch ms of the last visit */
  seen: Record<string, number>;
  markSeen: (groupId: string) => void;
};

export const useSeenStore = create<SeenState>()(
  persist(
    (set) => ({
      seen: {},
      markSeen: (groupId) => set((state) => ({ seen: { ...state.seen, [groupId]: Date.now() } })),
    }),
    { name: "wz-nav-seen" }
  )
);

/**
 * Rows updated since this section was last opened.
 *
 * A section never opened has no marker. Counting everything as unseen then
 * would greet a new user with a badge on every icon, so the first visit sets
 * the marker and nothing is announced retroactively — only what changes from
 * then on.
 */
export function countUnseen(rows: Array<{ updatedAt?: string | null }>, lastSeen: number | undefined) {
  if (!lastSeen) return 0;
  return rows.filter((row) => {
    const at = row.updatedAt ? Date.parse(row.updatedAt) : NaN;
    return !Number.isNaN(at) && at > lastSeen;
  }).length;
}
