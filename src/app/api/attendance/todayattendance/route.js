import { connectDB } from "../../../../config/dbConfig";
import { validateTokenAndGetUserId } from "../../../../helpers/tokenValidation";
import { NextResponse } from "next/server";
import Attendance from "../../../../models/Attendance";
import User from "../../../../models/User";

connectDB();

export async function GET(request) {
    const today = new Date();
    const startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    try {
        const todayAttendance = await Attendance.find({createdAt: { $gte: startDate, $lt: endDate }})
       // .populate("user", "-password userType userCode titles firstName lastName email workEmail mobileNumber isAdmin isActive role" ) 
       .populate("user", " userType userCode titles firstName lastName email workEmail mobileNumber isAdmin isActive role" )
    return NextResponse.json(
      {
        data: todayAttendance,
        message: "Today's attendances fetched successfully",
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

