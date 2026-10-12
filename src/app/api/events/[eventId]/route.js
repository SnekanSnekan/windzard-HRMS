
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import EventModel from "../../../../models/Event";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function DELETE(request, { params }) {
    try {
     validateJWT(request);
     await EventModel.findByIdAndDelete(params.eventId);
      return NextResponse.json({
        message: "Event deleted successfully",
       
      });
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  