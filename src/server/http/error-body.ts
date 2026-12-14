import { NextResponse } from "next/server";

/*
 * The JSON body for a refused request (RBAC blueprint §7).
 *
 * Every existing client reads the top-level `message`, so it stays. When the
 * error carries a code (FORBIDDEN, ESCALATION, LAST_SUPER_ADMIN, …) the
 * structured form rides beside it:
 *
 *   { "message": "...", "error": { "code": "FORBIDDEN", "message": "...", "details": { "module", "action" } } }
 *
 * Duck-typed rather than `instanceof HttpError`, so this file imports nothing
 * from the session module and works on any error with status/code/details.
 */

export type CodedError = { message: string; status?: number; code?: string; details?: Record<string, unknown> };

/** `{ message, error? }`, plus `data: null` when the route's envelope has one. */
export function errorBody(error: CodedError, options: { withData?: boolean } = {}) {
  return {
    ...(options.withData ? { data: null } : {}),
    message: error.message,
    ...(error.code ? { error: { code: error.code, message: error.message, details: error.details ?? {} } } : {}),
  };
}

/** NextResponse for an HttpError-shaped error. */
export function errorResponse(error: CodedError & { status: number }, options: { withData?: boolean } = {}) {
  return NextResponse.json(errorBody(error, options), { status: error.status });
}
