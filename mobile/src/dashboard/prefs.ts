import { useEffect, useSyncExternalStore } from 'react';
import { getStorage } from '../lib/storage';
import type { Period } from './metrics';

// The web's prefs-store (wz-dashboard-prefs): the dashboard period filter, remembered on the
// device. It replaced the on/off Timeframe switch; a value saved by the switch ('1' / '0') is
// read as This month / All time, the same migration the web does.

const KEY = 'wz-hrms.dashboard.timeframe';
let period: Period = 'this-month';
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setPeriod(next: Period) {
  period = next;
  emit();
  void getStorage()?.setItem(KEY, next).catch(() => undefined);
}

export function usePeriod(): Period {
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    void getStorage()
      ?.getItem(KEY)
      .then((v) => {
        if (!v) return;
        period = v === '1' ? 'this-month' : v === '0' ? 'all' : (v as Period);
        emit();
      })
      .catch(() => undefined);
  }, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => period,
  );
}
