import { connectDB } from "../../../../config/dbConfig";
import User from "../../../../models/User";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { isAdminType, readSession } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { firstIssue, registerSchema } from "../../../../features/auth/schemas";

/** Account fields an employee may change on their own record */
const SELF_FIELDS = ["firstName", "lastName", "email", "mobileNumber", "address"];

const isDuplicate = (error: unknown) => (error as { code?: number } | null)?.code === 11000;
const lower = (value: unknown) => (typeof value === "string" ? value.trim().toLowerCase() : value);

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json().catch(() => ({}));
    const session = await readSession(request);
    const byAdmin = Boolean(session && isAdminType(session.userType));

    // Anonymous sign-up creates an employee from name, email and password only (no role fields);
    // an admin adding a user (the user editor) may set the full record.
    let data;
    if (byAdmin) {
      const { _id, ...rest } = body;
      data = { ...rest, email: lower(rest.email) };
      if (!data.email || !data.password) {
        return NextResponse.json({ message: "Email and password are required" }, { status: 400 });
      }
    } else {
      const parsed = registerSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });
      const [firstName, ...rest] = parsed.data.name.split(/\s+/);
      data = {
        firstName,
        lastName: rest.join(" "),
        email: lower(parsed.data.email),
        password: parsed.data.password,
        userType: "employee",
        role: "employee",
        isAdmin: false,
        /*
         * §8: a stranger may ask for an account, not have one. /register is a
         * public page, so an anonymous sign-up lands deactivated and the login
         * route turns it away (403 "User is inactive") until an admin switches
         * it on from the user editor. An admin creating a user below is
         * unaffected — that branch sets the record itself.
         */
        isActive: false,
        activeStatus: "inactive",
      };
    }

    if (await User.findOne({ email: data.email })) {
      return NextResponse.json({ message: messages.auth.userExists }, { status: 400 });
    }

    data.password = await bcrypt.hash(data.password, 10);
    // §4b: crypto.randomUUID() replaces the uuid package
    data.userCode = crypto.randomUUID().replace(/-/g, "").substring(0, 7);
    await User.create(data);

    return NextResponse.json({ message: byAdmin ? messages.auth.registerOk : messages.auth.registerPending });
  } catch (error) {
    if (isDuplicate(error)) return NextResponse.json({ message: messages.auth.userExists }, { status: 400 });
    console.error("register failed:", error);
    return NextResponse.json({ message: messages.errors.register }, { status: 500 });
  }
}

/** Admin: update any user. Employee: update only their own profile fields. */
export async function PUT(request: NextRequest) {
  try {
    await connectDB();
    const session = await readSession(request);
    if (!session) return NextResponse.json({ message: messages.errors.unauthenticated }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const admin = isAdminType(session.userType);
    if (!admin && body._id !== session._id) {
      return NextResponse.json({ message: messages.errors.forbidden }, { status: 403 });
    }

    /*
     * D-register-status: a malformed `_id` used to reach findByIdAndUpdate and
     * come back as a Mongoose CastError, which the catch below reported as 500
     * "Could not update the user" — a client error answered as a server fault.
     * It is a bad request, so it is answered as one, with the same check and
     * the same message the rest of the API uses (resource-route.ts, the users
     * [userId] routes). The raw driver text is still never returned.
     *
     * This runs AFTER the ownership check above: an employee sending someone
     * else's id — malformed or not — is still refused with 403, not told
     * whether the id was well formed.
     */
    if (typeof body._id !== "string" || !/^[0-9a-fA-F]{24}$/.test(body._id)) {
      return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });
    }

    let update;
    if (admin) {
      update = { ...body, email: lower(body.email) };
      if (update.email === undefined) delete update.email;
      if (update.password) update.password = await bcrypt.hash(update.password, 10);
      else delete update.password;
    } else {
      update = Object.fromEntries(SELF_FIELDS.filter((field) => field in body).map((field) => [field, body[field]]));
      if ("email" in update) update.email = lower(update.email);
    }

    const updateUser = await User.findByIdAndUpdate(body._id, update, { new: true }).select("-password");
    if (!updateUser) return NextResponse.json({ message: messages.auth.noUser }, { status: 404 });

    return NextResponse.json({ message: messages.auth.userUpdated, data: updateUser });
  } catch (error) {
    if (isDuplicate(error)) return NextResponse.json({ message: messages.errors.duplicateUser }, { status: 400 });
    console.error("user update failed:", error);
    return NextResponse.json({ message: messages.errors.userUpdate }, { status: 500 });
  }
}
