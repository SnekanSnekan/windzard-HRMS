
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import Designation from "../../../../models/Designation";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function DELETE(request, { params }) {
    try {
     validateJWT(request);
      const event = await Designation.findByIdAndDelete(params.designationId);
      return NextResponse.json({
        message: "Designation deleted successfully",
       
      });
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  