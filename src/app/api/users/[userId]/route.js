
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import User from "../../../../models/User";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function DELETE(request, { params }) {
        try {
         validateJWT(request);
            await User.findByIdAndDelete(params.userId);
            return NextResponse.json({
                message: "User deleted successfully",
             
            });
        } catch (error) {
            return NextResponse.json({ message: error.message }, { status: 500 });
        }
    }
  