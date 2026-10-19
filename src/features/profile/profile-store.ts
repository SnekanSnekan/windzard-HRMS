"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { isDemoActive } from "@/lib/demo";
import { useSessionStore } from "@/features/session/session-store";
import type { SessionUser } from "@/queries/dashboard";

export type ProfileOverride = Pick<SessionUser, "firstName" | "lastName" | "email" | "mobileNumber" | "address">;

type ProfileOverridesState = {
  /** edits made on this device, keyed by user _id (mock persistence: no backend write) */
  overrides: Record<string, ProfileOverride>;
  save: (id: string, values: ProfileOverride) => void;
};

export const useProfileOverrides = create<ProfileOverridesState>()(
  persist(
    (set) => ({
      overrides: {},
      save: (id, values) => set((state) => ({ overrides: { ...state.overrides, [id]: values } })),
    }),
    { name: "wz-profile-overrides" }
  )
);

const fields: (keyof ProfileOverride)[] = ["firstName", "lastName", "email", "mobileNumber", "address"];

/** Session user with this device's saved edits applied. */
export function mergeOverride(user: SessionUser, override?: ProfileOverride): SessionUser {
  return override ? { ...user, ...override } : user;
}

/**
 * Re-applies saved edits to the session user whenever the session is (re)loaded,
 * so the header shows the edited name after a reload without opening /profile.
 * Mounted once from the app shell.
 */
export function useApplyProfileOverrides() {
  const user = useSessionStore((state) => state.user);
  const override = useProfileOverrides((state) => (user?._id ? state.overrides[user._id] : undefined));

  useEffect(() => {
    // overrides are the demo's stand-in for a backend write; with the real API the server record is the truth
    if (!isDemoActive() || !user || !override) return;
    if (fields.every((field) => user[field] === override[field])) return;
    useSessionStore.getState().setUser(mergeOverride(user, override));
  }, [user, override]);
}
