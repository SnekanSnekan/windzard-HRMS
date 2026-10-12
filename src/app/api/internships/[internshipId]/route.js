import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import Internship from "../../../../models/Internship";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function DELETE(request, { params }) {
    console.log("InternshipId:", params.internshipId);
        try {
         validateJWT(request);
           await Internship.findByIdAndDelete(params.internshipId);
            return NextResponse.json({
                message: "Internship deleted successfully",
             
            });
        } catch (error) {
            return NextResponse.json({ message: error.message }, { status: 500 });
        }
    }
  