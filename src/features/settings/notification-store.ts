"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type NotificationKey = "email" | "leave" | "tasks" | "payslips";

type NotificationState = {
  prefs: Record<NotificationKey, boolean>;
  setPref: (key: NotificationKey, value: boolean) => void;
};

/** Demo only: preferences are kept in this browser and nothing is ever sent. */
export const useNotificationPrefs = create<NotificationState>()(
  persist(
    (set) => ({
      prefs: { email: true, leave: true, tasks: true, payslips: false },
      setPref: (key, value) => set((state) => ({ prefs: { ...state.prefs, [key]: value } })),
    }),
    { name: "wz-notification-prefs" }
  )
);
