import { cookies } from "next/headers";
import { decode, encode } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { SESSION_COOKIE_NAME, useSecureCookies } from "@/auth.config";
import { connectDB } from "@/config/dbConfig";
import AccountSwitch from "@/models/AccountSwitch";
import User from "@/models/User";
import { isAccountLive } from "@/server/auth/account-state";
import { HttpError, readSession, type Session } from "@/server/auth/session";
import { can as canAccess, holdsAll } from "@/lib/rbac/can";
import { errorBody } from "@/server/http/error-body";
import { computeAccess, currentVersion, forgetAccess, resolveAccess, rolesAt, rolesForUser, type Access } from "@/server/rbac/resolver";
import { messages } from "@/server/http/messages";
import { clientIp } from "@/server/http/rate-limit";

/*
 * The "Switch user" menu: an admin opens another account without its password.
 *
 *   GET   the accounts that can be opened, or `data: null` for anyone who may not switch
 *   POST  { id } makes that account the session
 *
 * Only the user behind the session (its `actorId`, or the signed-in user
 * themselves) may do this, and only while they hold AD-USR:edit — read fresh,
 * never from a cache. The new session carries that user's id (`actorId`),
 * which is what lets them move on to another account or back to their own.
 *
 * Rule R7, no privilege escalation: a caller who is not a super admin may only
 * open an account whose permissions they hold in full (holdsAll); anything
 * else is refused 403 ESCALATION, and is left out of the GET list.
 *
 * `actorId` is inside the encrypted session token, so the browser cannot set
 * it, and readSession() ends the session once that admin is deactivated or
 * demoted. A switch keeps the original expiry and is recorded first.
 */

type AccountRow = {
  _id: unknown;
  firstName?: string;
  lastName?: string;
  email?: string;
  userType?: string;
  role?: string;
  isActive?: unknown;
  roleIds?: unknown[];
};

/** The user behind this session: the one who switched, or the signed-in user. */
const userBehind = (session: Session) => session.actorId ?? session._id;

/** That user's permissions, re-resolved now (a role change must bite at once). */
async function freshAccess(userId: string): Promise<Access> {
  forgetAccess(userId);
  return resolveAccess(userId);
}

const maySwitch = (access: Access) => canAccess(access, "AD-USR", "edit");

export async function GET(request: NextRequest) {
  try {
    const session = await readSession(request);
    if (!session) return NextResponse.json({ message: messages.errors.unauthenticated }, { status: 401 });
    await connectDB();
    // not a 403: every account menu asks, and "no switcher" is a normal answer
    const actorId = userBehind(session);
    const actorAccess = await freshAccess(actorId);
    if (!maySwitch(actorAccess)) return NextResponse.json({ data: null, message: messages.accounts.listOk });

    const rows = await User.find({})
      .select("firstName lastName email userType role isActive roleIds")
      .sort({ firstName: 1, lastName: 1 })
      .lean<AccountRow[]>();
    // R7: a non-super-admin is only offered accounts they could not escalate through
    const roles = actorAccess.superAdmin ? null : await rolesAt(await currentVersion());
    const reachable = (row: AccountRow) =>
      !roles ||
      String(row._id) === actorId ||
      holdsAll(actorAccess, computeAccess(rolesForUser(row, roles), actorAccess.version));
    const users = rows
      .filter(isAccountLive)
      .filter(reachable)
      .map(({ _id, firstName, lastName, email, userType, role }) => ({ _id: String(_id), firstName, lastName, email, userType, role }));
    return NextResponse.json({ data: { actorId, users }, message: messages.accounts.listOk });
  } catch (error) {
    console.error("account list failed:", error);
    return NextResponse.json({ message: messages.accounts.listFailed }, { status: 500 });
  }
}

const switchSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });

export async function POST(request: NextRequest) {
  try {
    const session = await readSession(request);
    if (!session) return NextResponse.json({ message: messages.errors.unauthenticated }, { status: 401 });
    const actorId = userBehind(session);

    const parsed = switchSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });

    await connectDB();
    // both read fresh: readSession() may be up to a minute behind
    const [actor, target] = await Promise.all(
      [actorId, parsed.data.id].map((id) => User.findById(id).select("userType isActive").lean<AccountRow | null>())
    );
    const actorAccess = actor && isAccountLive(actor) ? await freshAccess(actorId) : null;
    if (!actorAccess || !maySwitch(actorAccess)) {
      const denied = new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module: "AD-USR", action: "edit" });
      return NextResponse.json(errorBody(denied), { status: 403 });
    }
    if (!target || !isAccountLive(target)) {
      return NextResponse.json({ message: messages.accounts.unavailable }, { status: 404 });
    }
    // R7: going back to your own account is always fine; anyone else must not out-rank you
    if (String(target._id) !== actorId && !actorAccess.superAdmin) {
      const targetAccess = await freshAccess(String(target._id));
      if (!holdsAll(actorAccess, targetAccess)) {
        const denied = new HttpError("You can't open an account that has permissions you don't hold.", 403, "ESCALATION");
        return NextResponse.json(errorBody(denied), { status: 403 });
      }
    }

    const store = await cookies();
    const secret = process.env.AUTH_SECRET;
    if (!secret) throw new Error("AUTH_SECRET is not set");
    const current = await decode({ token: store.get(SESSION_COOKIE_NAME)?.value, secret, salt: SESSION_COOKIE_NAME });
    const secondsLeft = Math.floor((current?.exp ?? 0) - Date.now() / 1000);
    if (secondsLeft <= 0) return NextResponse.json({ message: messages.errors.unauthenticated }, { status: 401 });

    const targetId = String(target._id);
    // recorded first: if this fails, nobody is switched
    await AccountSwitch.create({ actor: actorId, from: session._id, to: targetId, ip: clientIp(request) });

    const token = await encode({
      // back on their own account, the admin has an ordinary session again
      token: { sub: targetId, userType: target.userType, ...(targetId === actorId ? {} : { actorId }) },
      secret,
      salt: SESSION_COOKIE_NAME,
      maxAge: secondsLeft,
    });
    store.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: useSecureCookies,
      maxAge: secondsLeft,
    });
    return NextResponse.json({ message: messages.accounts.switchOk });
  } catch (error) {
    console.error("account switch failed:", error);
    return NextResponse.json({ message: messages.accounts.switchFailed }, { status: 500 });
  }
}
