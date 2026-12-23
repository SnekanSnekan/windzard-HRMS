import { useSyncExternalStore } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { getStorage } from '../lib/storage';
import { punch, roles, status } from './tokens';

// Theme choice (Light / Dark / System, as on the web). Adapted from the Enterprise app's
// lib/theme.ts (commit c0679c14); the values are HRMS's, generated into ./tokens.ts.

export type Colors = { readonly [K in keyof typeof roles.light]: string };
export type ThemeChoice = 'light' | 'dark' | 'system';
export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand';
export type ToneColors = Readonly<Record<Tone, { fg: string; bg: string }>>;

const KEY = 'wz-hrms.theme';
const listeners = new Set<() => void>();
let choice: ThemeChoice = 'system';

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function apply(next: ThemeChoice) {
  choice = next;
  try {
    Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
  } catch {
    // older native shells: the JS theme still switches
  }
  listeners.forEach((l) => l());
}

export function setThemeChoice(next: ThemeChoice): void {
  apply(next);
  void getStorage()
    ?.setItem(KEY, next)
    .catch(() => undefined);
}

/** Reads the saved choice; the root layout awaits it behind the splash (no flash). */
export async function loadThemeChoice(): Promise<void> {
  try {
    const saved = await getStorage()?.getItem(KEY);
    if (saved === 'light' || saved === 'dark') apply(saved);
  } catch {
    // storage unavailable: stay on System
  }
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, () => choice);
}

export function useIsDark(): boolean {
  const device = useColorScheme();
  const picked = useThemeChoice();
  return picked === 'system' ? device === 'dark' : picked === 'dark';
}

export function useColors(): Colors {
  return useIsDark() ? roles.dark : roles.light;
}

/** Status pill colours for the current theme (label always shown, never colour alone). */
export function useTones(): ToneColors {
  return useIsDark() ? status.dark : status.light;
}

/** The web's punch-step dot colours (Office In green, Lunch teal, Break purple, Office Out red). */
export const PUNCH_COLORS = punch;

/** The floating dock: the web's inverse surface in light mode, black in dark (as the Enterprise dock). */
export const DOCK = { light: roles.light.hero, dark: '#000000' } as const;
