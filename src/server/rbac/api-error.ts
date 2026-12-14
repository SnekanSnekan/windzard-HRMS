import { NextResponse } from "next/server";

import { GrantError } from "@/lib/rbac/catalogue";
import { HttpError } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import type { Violation } from "@/server/rbac/rules";

/*
 * Response helpers for the RBAC administration routes (blueprint §9.5).
 *
 *   success  { data, message }
 *   error    { message, error: { code, message, details } }
 *
 * The top-level `message` is kept beside `error` because every existing client
 * (src/lib/http.ts) reads it.
 */

const DEFAULT_CODES: Record<number, string> = {
  400: "INVALID_INPUT",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "INVALID_INPUT",
  500: "INTERNAL",
};

export const fromViolation = (v: Violation) => new HttpError(v.message, v.status, v.code, v.details);

/** Throws when `v` is a violation; a no-op for null. */
export function enforce(v: Violation | null | undefined): void {
  if (v) throw fromViolation(v);
}

export function errorBody(message: string, status: number, code?: string, details?: Record<string, unknown>) {
  return {
    message,
    error: { code: code ?? DEFAULT_CODES[status] ?? "ERROR", message, details: details ?? {} },
  };
}

export function ok<T>(data: T, message: string, init: { status?: number; version?: number; extra?: Record<string, unknown> } = {}) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (init.version !== undefined) headers["X-Permissions-Version"] = String(init.version);
  return NextResponse.json({ data, ...(init.extra ?? {}), message }, { status: init.status ?? 200, headers });
}

export const badId = () => new HttpError(messages.errors.missingId, 400, "INVALID_ID");

/** One catch block for every RBAC route. */
export function errorResponse(error: unknown, label: string, fallback: string) {
  if (error instanceof HttpError) {
    return NextResponse.json(errorBody(error.message, error.status, error.code, error.details), { status: error.status });
  }
  if (error instanceof GrantError) {
    return NextResponse.json(errorBody(error.message, 422, error.code, error.details), { status: 422 });
  }
  console.error(`${label} failed:`, error);
  return NextResponse.json(errorBody(fallback, 500), { status: 500 });
}

/** The JSON body, or {} when there is none (DELETE may arrive without one). Malformed JSON is a 400. */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (!text.trim()) return {};
  try {
    const body = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new HttpError("The request body must be a JSON object.", 400, "INVALID_INPUT");
}

/** First entry of x-forwarded-for, and the user agent, for the audit row. */
export function requestMeta(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || null;
  return { ip, userAgent: request.headers.get("user-agent") || null };
}
