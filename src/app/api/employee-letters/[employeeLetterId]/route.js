
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import EmployeeLetter from "../../../../models/EmployeeLetter";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function DELETE(request, { params }) {
        try {
         validateJWT(request);
            await EmployeeLetter.findByIdAndDelete(params.employeeLetterId);
            return NextResponse.json({
                message: "Employee Letter deleted successfully",
             
            });
        } catch (error) {
            return NextResponse.json({ message: error.message }, { status: 500 });
        }
    }
