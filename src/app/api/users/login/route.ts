import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import bcrypt from "bcryptjs";

import { connectDB } from "@/config/dbConfig";
import User from "@/models/User";
import { SESSION_SECONDS, TOKEN_COOKIE, cookieOptions, signSession } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { LOGIN_LIMITS, check, clientIp, fail, reset } from "@/server/http/rate-limit";
import { firstIssue, loginSchema } from "@/features/auth/schemas";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const tooMany = (retryAfter: number) =>
  NextResponse.json(
    { message: messages.errors.tooManyLogins },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );

export async function POST(request: NextRequest) {
  try {
    // §8: only failures are counted, so a shared office IP is never locked out
    const ipKey = `login:ip:${clientIp(request)}`;
    const blockedIp = check(ipKey, LOGIN_LIMITS.perIp);
    if (!blockedIp.allowed) return tooMany(blockedIp.retryAfter);

    const parsed = loginSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });
    }
    const { email, password } = parsed.data;

    const accountKey = `login:user:${email.toLowerCase()}`;
    const blockedAccount = check(accountKey, LOGIN_LIMITS.perAccount);
    if (!blockedAccount.allowed) return tooMany(blockedAccount.retryAfter);

    const countFailure = () => {
      fail(ipKey, LOGIN_LIMITS.windowMs);
      fail(accountKey, LOGIN_LIMITS.windowMs);
    };

    await connectDB();

    // case-insensitive exact match: accounts created before emails were lower-cased still sign in
    const user = await User.findOne({ email: new RegExp(`^${escapeRegex(email)}$`, "i") });

    // one message for "no such user" and "wrong password" so accounts cannot be enumerated
    const validPassword = user ? await bcrypt.compare(password, user.password) : false;
    if (!user || !validPassword) {
      countFailure();
      return NextResponse.json({ message: messages.auth.loginFailed }, { status: 401 });
    }

    if (!user.isActive) {
      // a correct password for a disabled account: not a guess, so it is not counted
      return NextResponse.json({ message: messages.auth.inactive }, { status: 403 });
    }

    reset(accountKey);
    reset(ipKey);

    const response = NextResponse.json({ message: messages.auth.loginOk });
    response.cookies.set(TOKEN_COOKIE, await signSession(user), { ...cookieOptions, maxAge: SESSION_SECONDS });
    return response;
  } catch (error) {
    console.error("login failed:", error);
    return NextResponse.json({ message: messages.errors.loginFailed }, { status: 500 });
  }
}
