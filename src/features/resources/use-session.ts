"use client";

import { useSessionUser } from "@/queries/dashboard";
import type { Session } from "./types";

/**
 * The signed-in user and their role, as every screen checks it:
 * admin = userType "employer" (legacy `isAdmin`); everyone else is an employee.
 */
export function useSession(): Session {
  const { user, isAdmin } = useSessionUser();
  return { user, isAdmin };
}
