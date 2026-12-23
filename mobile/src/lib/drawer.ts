import { useSyncExternalStore } from 'react';

// Open/closed state of the "More" drawer (copied from the Enterprise app's lib/drawer.ts).

const listeners = new Set<() => void>();
let open = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setDrawerOpen(next: boolean): void {
  open = next;
  listeners.forEach((l) => l());
}

export function useDrawerOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open);
}
