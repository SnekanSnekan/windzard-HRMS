// Calculate the total

import { connectDB } from "../../../../config/dbConfig";
import { validateTokenAndGetUserId } from "../../../../helpers/tokenValidation";
import  Payslip  from "../../../../models/Payslip";
import { NextResponse } from "next/server";
connectDB();

export async function GET(request) {
  try {
    const { basics, hra, Conveyance } = req.body;
    const totalPaid = basics + hra + Conveyance;
    return NextResponse.json(
      {
        data: totalPaid,
        message: "All  users fetched successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        data: null,
        message: error.message,
      },
      { status: 500 }
    );
  }
}
