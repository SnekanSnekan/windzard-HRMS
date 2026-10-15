import { create } from "zustand";

import type { SessionUser } from "@/queries/dashboard";

/**
 * The signed-in user (blueprint §9.1: app-wide UI state lives in Zustand, not
 * Redux). Filled by LayoutProvider from the real `/api/users/currentuser` or
 * from a demo session; never persisted here (the cookie and localStorage are the
 * sources of truth).
 */
type SessionState = {
  user: SessionUser | null;
  /** false until the first session check finished */
  ready: boolean;
  setUser: (user: SessionUser | null) => void;
  setReady: (ready: boolean) => void;
};

export const useSessionStore = create<SessionState>((set) => ({
  user: null,
  ready: false,
  setUser: (user) => set({ user }),
  setReady: (ready) => set({ ready }),
}));
