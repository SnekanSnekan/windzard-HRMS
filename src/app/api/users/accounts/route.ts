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
import { isAdminType, readSession, type Session } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { clientIp } from "@/server/http/rate-limit";

/*
 * The "Switch user" menu: an admin opens another account without its password.
 *
 *   GET   the accounts that can be opened, or `data: null` for anyone who may not switch
 *   POST  { id } makes that account the session
 *
 * Only a session that began with an ADMIN's own sign-in may do this. The new
 * session carries that admin's id (`actorId`), which is what lets them move on
 * to another account or back to their own while the open account is an
 * employee's. An employee's own session has no actorId and is refused.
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
};

/** The admin behind this session, or null when it may not switch. */
const adminBehind = (session: Session) => session.actorId ?? (isAdminType(session.userType) ? session._id : null);

export async function GET(request: NextRequest) {
  try {
    const session = await readSession(request);
    if (!session) return NextResponse.json({ message: messages.errors.unauthenticated }, { status: 401 });
    // not a 403: every account menu asks, and "no switcher" is a normal answer
    const actorId = adminBehind(session);
    if (!actorId) return NextResponse.json({ data: null, message: messages.accounts.listOk });

    await connectDB();
    const rows = await User.find({})
      .select("firstName lastName email userType role isActive")
      .sort({ firstName: 1, lastName: 1 })
      .lean<AccountRow[]>();
    const users = rows
      .filter(isAccountLive)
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
    const actorId = adminBehind(session);
    if (!actorId) return NextResponse.json({ message: messages.errors.forbidden }, { status: 403 });

    const parsed = switchSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });

    await connectDB();
    // both read fresh: readSession() may be up to a minute behind
    const [actor, target] = await Promise.all(
      [actorId, parsed.data.id].map((id) => User.findById(id).select("userType isActive").lean<AccountRow | null>())
    );
    if (!actor || !isAccountLive(actor) || !isAdminType(actor.userType)) {
      return NextResponse.json({ message: messages.errors.forbidden }, { status: 403 });
    }
    if (!target || !isAccountLive(target)) {
      return NextResponse.json({ message: messages.accounts.unavailable }, { status: 404 });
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
