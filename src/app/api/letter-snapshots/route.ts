import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import LetterSnapshot from "@/models/LetterSnapshot";
import User from "@/models/User";
import { HttpError, requirePermission, requireUser } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { errorBody } from "@/server/http/error-body";
import { letterSnapshotSchema } from "@/features/letters/template-schemas";

void User;

const fail = (error: unknown, log: string, fallback: string) => {
  if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
  console.error(`${log}:`, error);
  return NextResponse.json({ data: null, message: fallback }, { status: 500 });
};

/** `?record=<id>` → the letters issued for that record, newest first. */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await requireUser(request);

    const record = request.nextUrl.searchParams.get("record");
    const snapshots = await LetterSnapshot.find(record ? { record } : {})
      .populate("generatedBy", "firstName lastName email")
      .sort({ createdAt: -1 })
      .limit(100);

    return NextResponse.json({ data: snapshots, message: messages.letters.snapshotsOk });
  } catch (error) {
    return fail(error, "letter snapshot read failed", messages.errors.loadFailed);
  }
}

/**
 * Freeze a letter as issued. The template may be edited and the record may
 * change afterwards, so neither can reproduce what was handed out; this keeps
 * the filled-in paragraphs and the template version behind them.
 */
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    /*
     * LT-ISS:create, matching the proxy (route-permissions.ts).
     *
     * This was `requireUser`, which reads as "any signed-in user may issue a
     * letter", but `/api/letter-snapshots` is not in EMPLOYEE_WRITE, so the
     * proxy answered an employee 403 before the route ever ran. The route's
     * apparent permission could not take effect; issuing a letter is an admin
     * action (now the LT-ISS:create permission), so the two layers agree. GET is unchanged — an
     * employee may still read the letters issued to them.
     */
    const session = await requirePermission(request, "LT-ISS", "create");

    const parsed = letterSnapshotSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }

    const created = await LetterSnapshot.create({ ...parsed.data, generatedBy: session._id });
    return NextResponse.json({ data: created, message: messages.letters.snapshotSaved });
  } catch (error) {
    return fail(error, "letter snapshot save failed", messages.errors.createFailed);
  }
}
