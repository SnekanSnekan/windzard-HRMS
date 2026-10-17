"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

import { DARK_QUERY, THEME_KEY, applyTheme, isTheme, type Theme } from "./theme";

type ThemeContextValue = {
  /** what the user picked */
  theme: Theme;
  /** what is actually applied (System resolves to the OS preference) */
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/*
 * Theme state lives in two external stores (localStorage choice, OS preference)
 * read with useSyncExternalStore: the server snapshot is "system"/light so
 * hydration matches, and the client snapshot is the real value from the first
 * client render. The `dark` class is set by the inline script in <head> before
 * paint and afterwards only by applyTheme() when the resolved theme changes, so
 * mounting never strips it (the old effect did, causing a light flash).
 */

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function readStoredTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    return isTheme(stored) ? stored : "system";
  } catch {
    return "system";
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const query = window.matchMedia(DARK_QUERY);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) listener();
  };
  query.addEventListener("change", listener);
  window.addEventListener("storage", onStorage); // another tab changed the theme
  return () => {
    listeners.delete(listener);
    query.removeEventListener("change", listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getTheme = readStoredTheme;
const getSystemDark = () => window.matchMedia(DARK_QUERY).matches;

/**
 * Light / Dark / System for the whole app. The choice is saved in localStorage;
 * System follows the OS setting live.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "system" as Theme);
  const systemDark = useSyncExternalStore(subscribe, getSystemDark, () => false);

  const resolvedTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  // Keeps <html> in step when the choice or the OS preference changes. It reads the stores, not
  // the render values: during hydration those are the server snapshot and would undo the inline script.
  useEffect(() => {
    const sync = () => applyTheme(getTheme() === "dark" || (getTheme() === "system" && getSystemDark()));
    sync();
    return subscribe(sync);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {}
    notify();
  }, []);

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside <ThemeProvider>");
  return context;
}
