import { connectDB } from "../../../../config/dbConfig";
import { readSession } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import User from "../../../../models/User";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";


export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const session = await readSession(request);
    if (!session) {
      return NextResponse.json({ data: null, message: messages.errors.unauthenticated }, { status: 401 });
    }
    const user = await User.findById(session._id).select("-password");
    // a deleted or deactivated account loses its session at once, not when the token expires
    if (!user || !user.isActive) {
      return NextResponse.json({ data: null, message: messages.errors.sessionInvalid }, { status: 401 });
    }
    return NextResponse.json({ data: user, message: messages.auth.currentUserOk }, { status: 200 });
  } catch (error) {
    console.error("currentuser failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.currentUser }, { status: 500 });
  }
}
