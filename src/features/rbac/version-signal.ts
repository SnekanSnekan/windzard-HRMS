/*
 * The newest X-Permissions-Version any API response has carried (RBAC blueprint §10).
 *
 * src/lib/http.ts reports every response's header here; usePermissions()
 * subscribes and refetches /api/me/permissions when the server's version moves
 * past the one it holds. A 403 also forces a refetch, since it most often means
 * the browser's copy is stale. No React or query-client import, so http.ts can
 * use it without a cycle.
 */
type Listener = () => void;

let latest = 0;
let forced = 0;
const listeners = new Set<Listener>();

export function notePermissionsVersion(header: string | null) {
  const version = Number(header);
  if (!Number.isFinite(version) || version <= latest) return;
  latest = version;
  listeners.forEach((listener) => listener());
}

/** A 403 came back: whatever we hold may be stale. */
export function notePermissionDenied() {
  forced++;
  listeners.forEach((listener) => listener());
}

export const latestPermissionsVersion = () => latest;
export const permissionDenials = () => forced;

export function subscribePermissionsVersion(listener: Listener) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
