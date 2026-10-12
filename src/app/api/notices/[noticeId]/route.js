
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import { NextRequest, NextResponse } from "next/server";
import NoticeModel from "../../../../models/Notice";

connectDB();

export async function DELETE(request, { params }) {
    try {
     validateJWT(request);
     await NoticeModel.findByIdAndDelete(params.noticeId);
      return NextResponse.json({
        message: "Notice deleted successfully",
       
      });
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  