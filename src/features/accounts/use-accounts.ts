"use client";

import { useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import { demoAccounts, isDemoMode, startDemoSession } from "@/lib/demo";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { useSessionUser, type SessionUser } from "@/queries/dashboard";

const CHANNEL = "wz-account";

/**
 * Opens the dashboard as the account that is now active.
 *
 * A full page load, not router.push: the query cache and every in-memory store
 * hold the previous account's data. Other open tabs are told to do the same,
 * or they would keep showing one person while saving as another.
 */
function openAsActiveAccount() {
  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage("changed");
    channel.close();
  }
  window.location.assign("/dashboard");
}

/** Mounted once, in the app shell. */
export function useFollowAccountChange() {
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => window.location.assign("/dashboard");
    return () => channel.close();
  }, []);
}

/** `actorId` is the admin who signed in; null means this session may not switch. */
type Switchable = { actorId: string; users: SessionUser[] } | null;

export function useSwitchableAccounts() {
  const { user } = useSessionUser();
  return useQuery({
    queryKey: ["switchable-accounts", user._id],
    queryFn: async (): Promise<Switchable> =>
      isDemoMode
        ? { actorId: user._id, users: demoAccounts.map((account) => account.user) }
        : ((await http.get<Switchable>("/api/users/accounts")).data ?? null),
  });
}

export function useSwitchAccount() {
  return useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode) {
        const demo = demoAccounts.find((account) => account.user._id === id);
        if (demo) startDemoSession(demo);
        return;
      }
      await http.post("/api/users/accounts", { id });
    },
    onSuccess: openAsActiveAccount,
    onError: (error) => notify.error(error),
  });
}
