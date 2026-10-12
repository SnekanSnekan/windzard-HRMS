
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import States from "../../../../models/State";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function DELETE(request, { params }) {
    try {
     validateJWT(request);
      const event = await States.findByIdAndDelete(params.stateId);
      return NextResponse.json({
        message: "State deleted successfully",
       
      });
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  