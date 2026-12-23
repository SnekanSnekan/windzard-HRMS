import { currentAccount, DEMO_ACCOUNTS, setCurrentAccount } from './db';
import { fail, ok, on } from './router';

// Mobile login (MOBILE-APP-PLAN.md §7 B1) and the session reads the app makes on start.
// The real server endpoints are planned, not built: these handlers define their contract.
//
//   POST /api/mobile/auth/login   { email, password }  → { data: { token, user, access } }
//   POST /api/mobile/auth/logout                       → { data: null }
//   GET  /api/mobile/session                           → { data: { user, access } }  (401 if none)
//   GET  /api/me/permissions                           → { data: { superAdmin, grants, roles } } (as the web)

on('POST', '/api/mobile/auth/login', ({ body }) => {
  const { email, password } = (body ?? {}) as { email?: string; password?: string };
  const account = DEMO_ACCOUNTS.find((a) => a.user.email.toLowerCase() === (email ?? '').trim().toLowerCase());
  if (!account || account.password !== password) return fail(401, 'Invalid email or password');
  setCurrentAccount(account);
  return ok(
    { token: `demo.${account.user._id}`, user: account.user, access: account.access },
    'Logged in successfully',
  );
});

on('POST', '/api/mobile/auth/logout', () => {
  setCurrentAccount(null);
  return ok(null, 'Logged out');
});

/** Restoring a saved demo token re-selects its account. */
export function restoreDemoToken(token: string): boolean {
  const id = token.startsWith('demo.') ? token.slice(5) : '';
  const account = DEMO_ACCOUNTS.find((a) => a.user._id === id);
  setCurrentAccount(account ?? null);
  return Boolean(account);
}

on('GET', '/api/mobile/session', () => {
  const a = currentAccount();
  return a ? ok({ user: a.user, access: a.access }, 'Session') : fail(401, 'Please log in');
});

on('GET', '/api/me/permissions', () => {
  const a = currentAccount();
  if (!a) return fail(401, 'Please log in');
  return ok({ version: 1, superAdmin: a.access.superAdmin, grants: a.access.grants, roles: [] }, 'Permissions fetched');
});
