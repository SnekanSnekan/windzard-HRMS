
import { connectDB } from "../../../../../config/dbConfig";
import { validateJWT } from "../../../../../helpers/validateJWT";
import Status from "../../../../../models/SaleStatus";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function DELETE(request, { params }) {
    try {
     validateJWT(request);
      const event = await Status.findByIdAndDelete(params.statusId);
      return NextResponse.json({
        message: "Status deleted successfully",
       
      });
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  