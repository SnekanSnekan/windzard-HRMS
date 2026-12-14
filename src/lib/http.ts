import { useSessionStore } from "@/features/session/session-store";
import { isDemoActive } from "@/lib/demo";
import { recordServerDate } from "@/lib/server-clock";
import { toast } from "sonner";
import { handleMockRequest } from "@/mocks/server";
import { notePermissionDenied, notePermissionsVersion } from "@/features/rbac/version-signal";

/** Every API route answers `{ message, data }` (blueprint §7). */
export type Envelope<T> = { message?: string; data: T };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * The server says the session is gone (cookie expired, user deactivated): drop the
 * local user and send the visitor to the login page once, whatever call noticed first.
 */
let expiring = false;
function expireSession() {
  if (expiring || typeof window === "undefined") return;
  expiring = true;
  useSessionStore.getState().setUser(null);
  toast.error("Your session has expired. Please log in again.");
  window.location.assign("/login");
}

/**
 * Small typed client over fetch (blueprint §4b: axios is removed).
 * In demo mode every call is answered by the in-memory mock server, so the
 * deployed demo works without a database.
 */
async function request<T>(method: Method, url: string, body?: unknown): Promise<Envelope<T>> {
  if (isDemoActive()) return handleMockRequest<T>(method, url, body);

  /*
   * The round trip is timed so the response's `Date` header can be turned into
   * a server-clock offset (src/lib/server-clock.ts). Every API call feeds it,
   * so the attendance timer is never at the mercy of the workstation clock —
   * and nothing extra is requested to achieve it. Taken before and after the
   * fetch only, never around `json()`, whose cost is local parsing.
   */
  const sentAt = Date.now();
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  recordServerDate(response.headers.get("date"), sentAt, Date.now(), response.headers.has("age"));

  // RBAC: a newer permissions version, or a 403, makes usePermissions() refetch
  notePermissionsVersion(response.headers.get("x-permissions-version"));
  if (response.status === 403) notePermissionDenied();

  const payload = (await response.json().catch(() => ({}))) as Partial<Envelope<T>>;
  if (response.status === 401) expireSession();
  if (!response.ok) {
    throw new ApiError(payload.message ?? "Something went wrong", response.status);
  }
  return payload as Envelope<T>;
}

export const http = {
  get: <T>(url: string) => request<T>("GET", url),
  post: <T>(url: string, body: unknown) => request<T>("POST", url, body),
  put: <T>(url: string, body: unknown) => request<T>("PUT", url, body),
  patch: <T>(url: string, body: unknown) => request<T>("PATCH", url, body),
  delete: <T>(url: string, body?: unknown) => request<T>("DELETE", url, body),
};
