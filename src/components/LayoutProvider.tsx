"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { QueryProvider } from "@/lib/query-provider";
import { endDemoSession, isDemoMode, readDemoAccount } from "@/lib/demo";
import { notify } from "@/lib/toast";
import { useSessionStore } from "@/features/session/session-store";
import { ThemeProvider } from "@/features/theme/theme-provider";
import { BootScreen } from "@/ui/boot-screen";
import { Toaster } from "@/ui/toaster";

// Pages that need no session
const publicPaths = ["/", "/login", "/register", "/forgot-password"];
// Public page trees: /apply/<publicId> is the candidate application form, opened
// from a shared link by someone with no account (kept in step with proxy.ts).
const publicPrefixes = ["/apply"];

const isPublicPath = (pathname: string) =>
  publicPaths.includes(pathname) || publicPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
// Pages that bounce a signed-in user to the dashboard
const guestOnlyPaths = ["/login", "/register", "/forgot-password"];

/** The Windzard loading screen, held until the user is known (src/ui/boot-screen.tsx). */
function Loading() {
  return <BootScreen hold />;
}

/**
 * App-wide providers plus the session gate.
 *
 * Frontend-only demo mode (src/lib/demo.ts, the default): the only session is the
 * demo session (localStorage + `wz_demo` cookie). Nothing is fetched, so the gate
 * can never wait on, or be bounced by, a backend that is not there.
 *
 * Real backend mode (NEXT_PUBLIC_DASHBOARD_DEMO=false): the legacy flow, kept
 * as it was: GET /api/users/currentuser with the `token` cookie, and "Please
 * Login Again" when it fails.
 */
function SessionGate({ children }: { children: ReactNode }) {
  const user = useSessionStore((state) => state.user);
  const setUser = useSessionStore((state) => state.setUser);
  const setReady = useSessionStore((state) => state.setReady);
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = isPublicPath(pathname);

  useEffect(() => {
    // A demo session (restored from localStorage or the cookie) always wins
    const demo = readDemoAccount();
    if (demo) {
      if (user?._id !== demo.user._id) setUser(demo.user);
      setReady(true);
      if (guestOnlyPaths.includes(pathname)) router.replace("/dashboard");
      return;
    }

    if (isDemoMode) {
      // No demo session: a stale in-memory user must not outlive a logout, and a
      // protected page means "sign in first". No API is involved.
      if (user) setUser(null);
      setReady(true);
      if (!isPublic) router.replace("/login");
      return;
    }

    // Real backend mode: load the user once, then keep it
    if (user || isPublic) {
      setReady(true);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/users/currentuser");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message);
        if (!cancelled) setUser(payload.data);
      } catch {
        endDemoSession();
        await fetch("/api/users/logout", { method: "POST" }).catch(() => {});
        notify.success("Please Login Again");
        if (!cancelled) {
          setUser(null);
          router.push("/login");
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // `user` is read, not watched: re-running on every user change would re-fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Public pages render at once; a protected page shows a loader (never a blank
  // screen) until the session is known
  if (isPublic) return children;
  return user ? children : <Loading />;
}

export default function LayoutProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <SessionGate>{children}</SessionGate>
        <Toaster />
      </QueryProvider>
    </ThemeProvider>
  );
}
