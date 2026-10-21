"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { endDemoSession, isDemoMode, readDemoAccount } from "@/lib/demo";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { useSessionStore } from "./session-store";

/**
 * Sign out. In demo mode (and for any demo session) only localStorage and the
 * demo cookie are cleared; the API is never called. With the real backend a
 * session POSTs /api/users/logout as before.
 *
 * Signing out never touches attendance: an open day stays open and is closed
 * by the Office Out button, or automatically on the next Office In.
 *
 * It rethrows on failure, so the caller can keep its confirmation open and
 * show the error instead of navigating away from a session that is still
 * live. `/login` is reached only after the server has ended the session.
 */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const setUser = useSessionStore((state) => state.setUser);

  return async () => {
    try {
      if (isDemoMode || readDemoAccount()) {
        endDemoSession();
        notify.success("Logged out successfully");
      } else {
        const response = await http.post<unknown>("/api/users/logout", {});
        notify.success(response.message ?? "Logged out successfully");
      }
      setUser(null);
      queryClient.clear();
      router.push("/login");
    } catch (error) {
      notify.error(error);
      throw error;
    }
  };
}
