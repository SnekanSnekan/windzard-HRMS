
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import ClientModel from "../../../../models/Client";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function DELETE(request, { params }) {
        try {
         validateJWT(request);
            await ClientModel.findByIdAndDelete(params.clientId);
            return NextResponse.json({
                message: "Client deleted successfully",
             
            });
        } catch (error) {
            return NextResponse.json({ message: error.message }, { status: 500 });
        }
    }
  