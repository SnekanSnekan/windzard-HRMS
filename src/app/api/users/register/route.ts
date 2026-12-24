import { connectDB } from "../../../../config/dbConfig";
import User from "../../../../models/User";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { emailMatchFilter } from "@/server/auth/email";
import { HttpError, can, forbidden, forgetAccountFreshness, readSession, type Session } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { assertKeepsASuperAdmin } from "@/server/rbac/guards";
import { PAY_FIELDS } from "@/server/services/users";
import Role from "@/models/Role";
import { generateUserCode } from "@/features/users/user-code";
import { messages } from "@/server/http/messages";
import { StorageError, verifyPayloadKeys } from "@/server/storage/service";
import type { StorageModule } from "@/server/storage/paths";
import { firstIssue, registerSchema } from "../../../../features/auth/schemas";
import { userWriteSchema } from "@/features/users/schemas";

/** Account fields an employee may change on their own record */
const SELF_FIELDS = ["firstName", "lastName", "email", "mobileNumber", "address"];

/**
 * Never taken from a user write: roles are assigned through
 * PUT /api/users/[userId]/roles (AD-USR:edit), which audits and guards them.
 * `userType`/`isAdmin`/`role` are the legacy mirror of holding the Admin role.
 */
const ROLE_FIELDS = ["userType", "isAdmin", "role", "roleIds", "rolesRevision"];
/** Switching an account on or off is AD-USR:edit. */
const ACTIVE_FIELDS = ["isActive", "activeStatus"];

const omitFields = (source: Record<string, unknown>, fields: readonly string[]) =>
  Object.fromEntries(Object.entries(source).filter(([key]) => !fields.includes(key)));

/** Drops the fields this caller may not write on a user record (pay, activation, roles). */
function guardPrivilegedFields(data: Record<string, unknown>, session: Session) {
  let out = omitFields(data, ROLE_FIELDS);
  if (!can(session, "HR-PAY", "edit")) out = omitFields(out, PAY_FIELDS);
  if (!can(session, "AD-USR", "edit")) out = omitFields(out, ACTIVE_FIELDS);
  return out;
}

/** Does this update switch the account off? */
const deactivates = (update: Record<string, unknown>) =>
  ("isActive" in update && (update.isActive === false || update.isActive === "false")) ||
  ("activeStatus" in update && update.activeStatus !== "active");

/** The Employee system role every new account starts with, when the migration has created it. */
async function employeeRoleIds(): Promise<unknown[] | undefined> {
  const role = await Role.findOne({ key: "employee", isDeleted: { $ne: true } }).select("_id").lean<{ _id: unknown } | null>();
  return role ? [role._id] : undefined;
}

const isDuplicate = (error: unknown) => (error as { code?: number } | null)?.code === 11000;

/**
 * Which unique field a duplicate-key error was about.
 *
 * `User` is unique on userCode, email, workEmail and mobileNumber, and all
 * four reported "User already exists" — right for an email, misleading for the
 * other three. Only the employee code is split out, because that is the one
 * the form can now clash on (see the userCode note below); the rest keep the
 * recorded message.
 */
const duplicateKey = (error: unknown): string =>
  Object.keys((error as { keyPattern?: Record<string, unknown> } | null)?.keyPattern ?? {})[0] ?? "";

const duplicateMessage = (error: unknown) =>
  duplicateKey(error) === "userCode" ? messages.auth.userCodeExists : messages.auth.userExists;

/**
 * Confirms every storage key in a user write, or returns the response to send.
 *
 * Keeps the StorageError from escaping as a 500 and keeps the call sites to two
 * lines each.
 */
async function verifyKeysOrError(
  payload: Record<string, unknown>,
  fieldModules: Record<string, StorageModule>,
  ownerId?: string
): Promise<NextResponse | null> {
  try {
    await verifyPayloadKeys(payload, { fieldModules, ...(ownerId ? { ownerId } : {}) });
    return null;
  } catch (error) {
    if (error instanceof StorageError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
const lower = (value: unknown) => (typeof value === "string" ? value.trim().toLowerCase() : value);

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json().catch(() => ({}));
    const session = await readSession(request);
    const byAdmin = Boolean(session && can(session, "HR-EMP", "create"));

    // Anonymous sign-up creates an employee from name, email and password only (no role fields);
    // a holder of HR-EMP:create adding a user (the user editor) may set the full record,
    // less the fields guardPrivilegedFields keeps for other permissions.
    let data;
    if (byAdmin && session) {
      const { _id, ...rest } = body;
      /*
       * §7: the browser is never the only check.
       *
       * This branch writes whatever the body carries, and the model has no
       * format validators of its own, so an email, mobile number, PAN, Aadhaar,
       * IFSC or UPI id that never went through the form was stored as sent.
       * The schema is the form's own rules (src/features/users/schemas.ts) and
       * only REFUSES — the payload below is untouched, so nothing a working
       * client sends today can be dropped by validating it.
       */
      const checked = userWriteSchema.safeParse(rest);
      if (!checked.success) {
        return NextResponse.json({ message: firstIssue(checked.error) }, { status: 400 });
      }

      data = { ...guardPrivilegedFields(rest, session), email: lower(rest.email) } as Record<string, any>;
      if (!data.email || !data.password) {
        return NextResponse.json({ message: "Email and password are required" }, { status: 400 });
      }
      /*
       * The privileged fields are pinned instead of being taken from the body.
       * A new account is always an Employee: making someone an admin is a role
       * assignment (PUT /api/users/[userId]/roles), never a side effect of
       * creating the record.
       */
      data.userType = "employee";
      data.isAdmin = false;
      data.role = "employee";
      // Without AD-USR:edit the form never sends Status; a new account starts active.
      if (!("activeStatus" in data)) data.activeStatus = "active";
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

    /*
     * Case-insensitive, because the stored data is not all lower case.
     *
     * This app lower-cases what it writes, but the legacy application stored
     * the address as typed, so an existing database holds `Admin@Demo.com`
     * beside `admin@demo.com`. An exact match missed the legacy row, and the
     * unique index could not catch it either — it is on the raw string, so the
     * two cases are different keys. The result was a second account for the
     * same person, which sign-in (already case-insensitive) then chose between
     * arbitrarily.
     */
    if (await User.findOne(emailMatchFilter(String(data.email)))) {
      return NextResponse.json({ message: messages.auth.userExists }, { status: 400 });
    }

    /*
     * Requirements 2 and 4: every storage key in the body is confirmed before
     * the record is created.
     *
     * The admin branch above spreads the whole request (`{ ...rest }`), so a
     * key can arrive on ANY field — `photo`, `documentChecklist`, or something
     * added later. The scan walks the payload rather than a list of field
     * names, so a new field cannot slip past unverified.
     *
     * Ownership is not pinned here: the user does not exist yet, so a photo
     * uploaded a moment earlier is keyed under the ADMIN who uploaded it. The
     * object must still exist and pass its module's size and type limits.
     */
    const keyError = await verifyKeysOrError(data, { photo: "user-photos", documentChecklist: "user-documents" });
    if (keyError) return keyError;

    data.password = await bcrypt.hash(data.password, 10);
    /*
     * The Employee Code the form collected, or a generated one when it is
     * blank.
     *
     * This used to be an unconditional overwrite — and so did the legacy route
     * (`reqBody.userCode = usercode`, from uuidv4) — which made the form's
     * "Employee Code" box decorative: whatever an admin typed was discarded on
     * create. The EDIT path has always kept what is typed, so the system
     * already treats the code as the admin's to choose; create was the one
     * place that did not.
     *
     * The generated fallback stays, so leaving the box empty still produces a
     * code and the field does not need to become mandatory.
     *
     * §4b: crypto.randomUUID() replaces the uuid package.
     */
    const typedCode = typeof data.userCode === "string" ? data.userCode.trim() : "";
    data.userCode = typedCode || generateUserCode();
    // both paths: every account starts with the Employee system role (when it exists)
    const roleIds = await employeeRoleIds();
    if (roleIds) data.roleIds = roleIds;
    const created = await User.create(data);

    /* the admin's Add User form assigns the picked roles next, so it needs the new id */
    return NextResponse.json(
      byAdmin
        ? { message: messages.auth.registerOk, data: { _id: String(created._id) } }
        : { message: messages.auth.registerPending }
    );
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    if (isDuplicate(error)) return NextResponse.json({ message: duplicateMessage(error) }, { status: 400 });
    console.error("register failed:", error);
    return NextResponse.json({ message: messages.errors.register }, { status: 500 });
  }
}

/**
 * HR-EMP:edit: update any user (pay fields need HR-PAY:edit, activation
 * AD-USR:edit; roles never — see ROLE_FIELDS). SS-PRF:edit: only the caller's
 * own profile fields (SELF_FIELDS).
 */
export async function PUT(request: NextRequest) {
  try {
    await connectDB();
    const session = await readSession(request);
    if (!session) return NextResponse.json({ message: messages.errors.unauthenticated }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const admin = can(session, "HR-EMP", "edit");
    if (!admin && !can(session, "SS-PRF", "edit")) throw forbidden("HR-EMP", "edit");
    if (!admin && body._id !== session._id) {
      throw new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module: "HR-EMP", action: "edit" });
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

    /*
     * The same rules on the way in, for both branches: an admin's full edit and
     * an employee's own profile fields. Refusal only — the update built below
     * is exactly what it was before.
     */
    const checked = userWriteSchema.safeParse(body);
    if (!checked.success) {
      return NextResponse.json({ message: firstIssue(checked.error) }, { status: 400 });
    }

    let update;
    if (admin) {
      /*
       * Roles are never changed here (ROLE_FIELDS: they go through
       * PUT /api/users/[userId]/roles); pay fields need HR-PAY:edit and
       * switching the account on/off needs AD-USR:edit.
       */
      update = { ...guardPrivilegedFields(body, session), email: lower(body.email) } as Record<string, any>;
      if (update.email === undefined) delete update.email;
      if (update.password) update.password = await bcrypt.hash(update.password, 10);
      else delete update.password;
      // rule R5: switching off the last active super admin is refused
      if (deactivates(update)) await assertKeepsASuperAdmin(String(body._id));
    } else {
      update = Object.fromEntries(SELF_FIELDS.filter((field) => field in body).map((field) => [field, body[field]]));
      if ("email" in update) update.email = lower(update.email);
    }

    /*
     * An email change must not land on an address another account already
     * holds in a different case.
     *
     * The unique index is on the raw string, so changing someone to
     * `admin@demo.com` while a legacy `Admin@Demo.com` exists would succeed
     * and leave two accounts for one person. The index only catches an exact
     * collision, which is the case the catch below already reports; this
     * catches the one it cannot see. `_id` is excluded so re-saving a user
     * without changing their address is not reported as a duplicate.
     */
    if (typeof update.email === "string") {
      const clash = await User.findOne({ ...emailMatchFilter(update.email), _id: { $ne: body._id } })
        .select("_id")
        .lean();
      if (clash) return NextResponse.json({ message: messages.errors.duplicateUser }, { status: 400 });
    }

    /*
     * Same scan on update, and here ownership CAN be pinned: the record being
     * edited is known, so a photo must sit under that user's own prefix. That
     * stops one user's photo or document being attached to another's profile.
     */
    const keyError = await verifyKeysOrError(
      update,
      { photo: "user-photos", documentChecklist: "user-documents" },
      String(body._id)
    );
    if (keyError) return keyError;

    const updateUser = await User.findByIdAndUpdate(body._id, update, { new: true }).select("-password");
    if (!updateUser) return NextResponse.json({ message: messages.auth.noUser }, { status: 404 });

    /*
     * Deactivating someone, or changing their role, must bite now rather than
     * when their cached account state expires. The session layer re-reads the
     * account at most once a minute; dropping the cache entry here closes that
     * window for the case that matters most — an admin revoking access and
     * expecting it to have happened.
     */
    forgetAccountFreshness(String(body._id));

    return NextResponse.json({ message: messages.auth.userUpdated, data: updateUser });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    if (isDuplicate(error)) return NextResponse.json({ message: messages.errors.duplicateUser }, { status: 400 });
    console.error("user update failed:", error);
    return NextResponse.json({ message: messages.errors.userUpdate }, { status: 500 });
  }
}
