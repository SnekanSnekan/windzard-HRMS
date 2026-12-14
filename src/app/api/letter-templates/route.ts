import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import LetterTemplate from "@/models/LetterTemplate";
import User from "@/models/User";
import { HttpError, forbidden, requireAnyPermission, requireUser, can } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { errorBody } from "@/server/http/error-body";
import { letterTemplateSchema } from "@/features/letters/template-schemas";

/* registers the model so populate can resolve updatedBy */
void User;

const fail = (error: unknown, log: string, fallback: string) => {
  if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
  console.error(`${log}:`, error);
  return NextResponse.json({ data: null, message: fallback }, { status: 500 });
};

/**
 * `?key=` → that letter's current version (one object).
 * `?key=&history=1` → every version of it, newest first.
 * no key → the current version of each letter.
 *
 * Readable by any signed-in user, because the letter viewer needs it.
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await requireUser(request);

    const { searchParams } = request.nextUrl;
    const key = searchParams.get("key");
    const history = searchParams.get("history") === "1";

    if (key && history) {
      const versions = await LetterTemplate.find({ key })
        .populate("updatedBy", "firstName lastName email")
        .sort({ version: -1 });
      return NextResponse.json({ data: versions, message: messages.letters.historyOk });
    }

    const filter = { isCurrent: true, ...(key ? { key } : {}) };
    const current = await LetterTemplate.find(filter).populate("updatedBy", "firstName lastName email");

    return NextResponse.json({ data: key ? (current[0] ?? null) : current, message: messages.letters.templateOk });
  } catch (error) {
    return fail(error, "letter template read failed", messages.errors.loadFailed);
  }
}

/**
 * Save an edit as a NEW version: the previous one keeps its wording and stops
 * being current. Nothing is updated in place, so a letter issued last month
 * can always be read back under the template it was issued with.
 *
 * The first version of a key is LT-TPL:create; a new version of an existing
 * key is an edit of that template, LT-TPL:edit.
 */
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["LT-TPL:create", "LT-TPL:edit"]);

    const parsed = letterTemplateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const { key, title, body, design, letterhead } = parsed.data;

    const latest = await LetterTemplate.findOne({ key }).sort({ version: -1 }).select("version");
    const action = latest ? "edit" : "create";
    if (!can(session, "LT-TPL", action)) throw forbidden("LT-TPL", action);
    const version = (latest?.version ?? 0) + 1;

    const created = await LetterTemplate.create({
      key,
      version,
      title,
      body,
      design,
      letterhead: letterhead ?? null,
      isCurrent: true,
      updatedBy: session._id,
    });
    // only the new one is current; the earlier versions stay for the record
    await LetterTemplate.updateMany({ key, _id: { $ne: created._id } }, { $set: { isCurrent: false } });

    return NextResponse.json({ data: created, message: messages.letters.templateSaved });
  } catch (error) {
    return fail(error, "letter template save failed", messages.errors.createFailed);
  }
}
