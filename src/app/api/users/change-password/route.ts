import { connectDB } from "../../../../config/dbConfig";
import { readSession } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import User from "../../../../models/User";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { changePasswordSchema, firstIssue } from "../../../../features/auth/schemas";

/** Signed-in user changes their own password; the current password is the proof of identity. */
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const session = await readSession(request);
    if (!session) return NextResponse.json({ message: messages.errors.unauthenticated }, { status: 401 });

    const parsed = changePasswordSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });
    const { currentPassword, newPassword } = parsed.data;

    const user = await User.findById(session._id);
    if (!user || !user.isActive) return NextResponse.json({ message: messages.errors.sessionInvalid }, { status: 401 });

    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return NextResponse.json({ message: messages.auth.wrongCurrentPassword }, { status: 400 });
    }
    if (await bcrypt.compare(newPassword, user.password)) {
      return NextResponse.json({ message: messages.auth.samePassword }, { status: 400 });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    return NextResponse.json({ message: messages.auth.passwordUpdated });
  } catch (error) {
    console.error("change-password failed:", error);
    return NextResponse.json({ message: messages.errors.changePassword }, { status: 500 });
  }
}
