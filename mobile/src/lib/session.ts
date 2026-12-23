import { useSyncExternalStore } from 'react';
import { api, demo, setBearer } from '../api/client';
import type { Access, Session, User } from '../api/types';

// The signed-in person. A small store (as the Enterprise app's lib/drawer.ts) rather than a query:
// login, restore and logout are the only writers. The bearer token lives in the device's secure
// store (expo-secure-store), loaded lazily so a shell without the module still starts.

type SecureStore = {
  getItemAsync: (k: string) => Promise<string | null>;
  setItemAsync: (k: string, v: string) => Promise<void>;
  deleteItemAsync: (k: string) => Promise<void>;
};

function secureStore(): SecureStore | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- must be catchable
    return require('expo-secure-store') as SecureStore;
  } catch {
    return null;
  }
}

const TOKEN_KEY = 'wz-hrms.token';

export type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; session: Session };

let state: SessionState = { status: 'loading' };
const listeners = new Set<() => void>();
const set = (next: SessionState) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useSessionState = (): SessionState => useSyncExternalStore(subscribe, () => state);

/** The signed-in session, or null. Screens behind the auth guard can rely on it being set. */
export function useSession(): Session | null {
  const s = useSessionState();
  return s.status === 'signed-in' ? s.session : null;
}

export const useUser = (): User | null => useSession()?.user ?? null;
export const useAccess = (): Access | null => useSession()?.access ?? null;

/** On app start: a saved token becomes a session again, or the person signs in. */
export async function restoreSession(): Promise<void> {
  const token = await secureStore()
    ?.getItemAsync(TOKEN_KEY)
    .catch(() => null);
  if (!token) return set({ status: 'signed-out' });
  if (demo && !demo.restoreDemoToken(token)) return set({ status: 'signed-out' });
  setBearer(token);
  try {
    const res = await api.get<Session>('/api/mobile/session');
    set({ status: 'signed-in', session: res.data });
  } catch {
    setBearer(null);
    set({ status: 'signed-out' });
  }
}

export async function login(email: string, password: string): Promise<void> {
  const res = await api.post<{ token: string; user: User; access: Access }>('/api/mobile/auth/login', {
    email: email.trim(),
    password,
  });
  const { token, user, access } = res.data;
  setBearer(token);
  await secureStore()
    ?.setItemAsync(TOKEN_KEY, token)
    .catch(() => undefined); // non-fatal: the session lasts this run
  set({ status: 'signed-in', session: { user, access } });
}

export async function logout(): Promise<void> {
  await api.post('/api/mobile/auth/logout').catch(() => undefined);
  setBearer(null);
  await secureStore()
    ?.deleteItemAsync(TOKEN_KEY)
    .catch(() => undefined);
  set({ status: 'signed-out' });
}
