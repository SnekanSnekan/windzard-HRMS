import { requireUser } from "@/server/auth/session";

/** @deprecated Kept for existing imports; use requireUser() from the server layer. */
export async function validateTokenAndGetUserId(request) {
  const session = await requireUser(request);
  return session._id;
}
