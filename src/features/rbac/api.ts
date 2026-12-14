"use client";

/*
 * The RBAC admin API client (blueprint §8, §12).
 *
 * Not src/lib/http.ts: that client throws ApiError(message, status) and drops
 * the error `code`, and these screens need it — a REVISION_CONFLICT offers a
 * reload, a ROLE_IN_USE says how many users hold the role, and so on. The
 * permissions-version signalling http.ts does is repeated here, so a write
 * through this client still makes usePermissions() refetch.
 */
import { useQueryClient } from "@tanstack/react-query";

import type { Action, Grants } from "@/lib/rbac/catalogue";
import { PERMISSIONS_QUERY_KEY } from "./use-permissions";
import { notePermissionDenied, notePermissionsVersion } from "./version-signal";

export type RbacErrorCode =
  | "FORBIDDEN"
  | "SYSTEM_ROLE_LOCKED"
  | "LAST_SUPER_ADMIN"
  | "SELF_ASSIGNMENT"
  | "ESCALATION"
  | "REASON_REQUIRED"
  | "ROLE_IN_USE"
  | "DUPLICATE_NAME"
  | "INVALID_NAME"
  | "REVISION_CONFLICT"
  | "UNSUPPORTED_ACTION"
  | (string & {});

export class RbacError extends Error {
  status: number;
  code: RbacErrorCode | null;
  details: Record<string, unknown> | null;
  constructor(message: string, status: number, code: RbacErrorCode | null, details: Record<string, unknown> | null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type ErrorBody = {
  message?: string;
  error?: { code?: string; message?: string; details?: Record<string, unknown> | null };
};

async function request<T>(method: Method, url: string, body?: unknown): Promise<{ data: T; message?: string; total?: number; page?: number; limit?: number }> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  notePermissionsVersion(response.headers.get("x-permissions-version"));
  if (response.status === 403) notePermissionDenied();
  const payload = (await response.json().catch(() => ({}))) as ErrorBody & { data?: T; total?: number; page?: number; limit?: number };
  if (!response.ok) {
    const code = payload.error?.code ?? (response.status === 403 ? "FORBIDDEN" : null);
    const message = payload.message ?? payload.error?.message ?? "Something went wrong";
    throw new RbacError(message, response.status, code, payload.error?.details ?? null);
  }
  return payload as { data: T; message?: string; total?: number; page?: number; limit?: number };
}

/* ---------- wire types ---------- */

export type Role = {
  _id: string;
  key: string | null;
  name: string;
  description: string;
  isSystem: boolean;
  superAdmin: boolean;
  revision: number;
  userCount: number;
  grants: Grants;
  copiedFrom: string | null;
  updatedAt: string | null;
  updatedBy: { _id: string; name: string } | null;
};

export type UserRoles = {
  userId: string;
  revision: number;
  roleIds: string[];
  roles: Array<{ _id: string; key: string | null; name: string; superAdmin: boolean }>;
  effective: { superAdmin: boolean; grants: Grants };
  /** "LV-REQ:view" → the names of the roles that grant it */
  sources: Record<string, string[]>;
  /** role ids this caller may hand out (rule R7) */
  assignable: string[];
  /** the caller is looking at their own record (rule R6: read only) */
  self: boolean;
};

export type AuditEntry = {
  _id: string;
  createdAt: string;
  actor: { _id: string; name: string; email?: string } | null;
  onBehalfOf: { _id: string; name: string; email?: string } | string | null;
  entityType: string;
  entityId: string;
  entityName: string | null;
  operation: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
};

export type AuditPage = { rows: AuditEntry[]; total: number; page: number; limit: number };

export type AuditFilters = {
  from?: string;
  to?: string;
  actorId?: string;
  entityType?: string;
  roleId?: string;
  userId?: string;
  page?: number;
  limit?: number;
};

/* ---------- calls ---------- */

export const rbacApi = {
  roles: async () => (await request<Role[]>("GET", "/api/roles")).data ?? [],
  role: async (roleId: string) => (await request<Role>("GET", `/api/roles/${encodeURIComponent(roleId)}`)).data,
  createRole: (body: { name: string; description?: string; copyFromRoleId?: string }) => request<Role>("POST", "/api/roles", body),
  updateRole: (roleId: string, body: { name?: string; description?: string; revision: number }) =>
    request<Role>("PATCH", `/api/roles/${encodeURIComponent(roleId)}`, body),
  savePermissions: (roleId: string, body: { revision: number; grants: Record<string, Action[]>; reason?: string }) =>
    request<Role>("PUT", `/api/roles/${encodeURIComponent(roleId)}/permissions`, body),
  deleteRole: (roleId: string, revision: number) =>
    request<unknown>("DELETE", `/api/roles/${encodeURIComponent(roleId)}`, { revision }),
  userRoles: async (userId: string) => (await request<UserRoles>("GET", `/api/users/${encodeURIComponent(userId)}/roles`)).data,
  setUserRoles: (userId: string, body: { roleIds: string[]; revision: number; reason?: string }) =>
    request<UserRoles>("PUT", `/api/users/${encodeURIComponent(userId)}/roles`, body),
  audit: async (filters: AuditFilters): Promise<AuditPage> => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== "" && value !== null) params.set(key, String(value));
    }
    const response = await request<AuditEntry[]>("GET", `/api/rbac/audit?${params}`);
    return {
      rows: response.data ?? [],
      total: response.total ?? response.data?.length ?? 0,
      page: response.page ?? filters.page ?? 1,
      limit: response.limit ?? filters.limit ?? 20,
    };
  },
};

/* ---------- query keys ---------- */

export const rbacKeys = {
  all: ["rbac"] as const,
  roles: () => ["rbac", "roles"] as const,
  role: (roleId: string) => ["rbac", "roles", roleId] as const,
  userRoles: (userId: string) => ["rbac", "user-roles", userId] as const,
  audit: (filters: AuditFilters) => ["rbac", "audit", filters] as const,
};

/** After any successful RBAC write: the permissions version moved, so refetch ours and every RBAC list. */
export function useInvalidateRbac() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: PERMISSIONS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: rbacKeys.all }),
    ]);
}

/* ---------- messages ---------- */

/**
 * A clear sentence for each RBAC refusal. The server's own message is used
 * where it is specific; the fallbacks cover a bare code.
 */
export function rbacErrorMessage(error: unknown): string {
  if (!(error instanceof RbacError)) return error instanceof Error ? error.message : "Something went wrong";
  const server = error.message && error.message !== "Something went wrong" ? error.message : null;
  switch (error.code) {
    case "FORBIDDEN":
      return server ?? "You don't have permission to do that.";
    case "SYSTEM_ROLE_LOCKED":
      return "Built-in roles can't be changed. Copy the role to customise it.";
    case "LAST_SUPER_ADMIN":
      return server ?? "At least one active user must keep the Admin role. Give it to someone else first.";
    case "SELF_ASSIGNMENT":
      return "You can't change your own roles. Ask another administrator.";
    case "ESCALATION":
      return server ?? "That includes rights you don't have yourself, so you can't grant it.";
    case "REASON_REQUIRED":
      return "This change touches sensitive permissions — please give a reason (at least 10 characters).";
    case "ROLE_IN_USE": {
      const count = Number(error.details?.userCount ?? 0);
      return count > 0
        ? `${count} user${count === 1 ? " holds" : "s hold"} this role — reassign them first.`
        : "Users still hold this role — reassign them first.";
    }
    case "DUPLICATE_NAME":
      return "A role with that name already exists. Choose another name.";
    case "INVALID_NAME":
      return server ?? "Role names must be 3–50 characters.";
    case "REVISION_CONFLICT":
      return "Someone else changed this while you were editing. Reload to see their changes.";
    case "UNSUPPORTED_ACTION":
      return server ?? "One of the permissions isn't supported by its module.";
    default:
      return server ?? "Something went wrong";
  }
}

export const isConflict = (error: unknown) => error instanceof RbacError && error.code === "REVISION_CONFLICT";
