import { useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { homeFor } from './nav';
import { useSessionState } from './session';

// Signed out → /login; signed in on /login or / → the person's home.
const PUBLIC = new Set(['login']);

export function useAuthGuard(ready: boolean): void {
  const state = useSessionState();
  const segments = useSegments();
  const router = useRouter();
  useEffect(() => {
    if (!ready || state.status === 'loading') return;
    const first = segments[0] ?? '';
    if (state.status === 'signed-out' && !PUBLIC.has(first)) router.replace('/login');
    if (state.status === 'signed-in' && (first === '' || PUBLIC.has(first))) router.replace(homeFor(state.session.access));
  }, [ready, state, segments, router]);
}
