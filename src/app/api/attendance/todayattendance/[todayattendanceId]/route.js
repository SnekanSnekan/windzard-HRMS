import { connectDB } from "../../../../../config/dbConfig";
import { validateTokenAndGetUserId } from "../../../../../helpers/tokenValidation";
import { NextResponse } from "next/server";
import validateJWT from '../../../../../helpers/validateJWT'
import Attendance from "../../../../../models/Attendance";
import User from "../../../../../models/User";

connectDB();


export async function GET(request, { params }) {
    const today = new Date();
    const startDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    const todayattendanceId =params.todayattendanceId
    try {
     
      if(todayattendanceId){
        const todayAttendance = await Attendance.find( {
            createdAt: { $gte: startDate, $lt: endDate },
            user:todayattendanceId,
        } )
        .populate("user", " userType userCode titles firstName lastName email workEmail mobileNumber isAdmin isActive role" ) 
      return NextResponse.json({
        message: "Today's Attendance Fetched Successfully",
        data: todayAttendance,
      });
  
      }else{
        const todayAttendance = await Attendance.find({})
        .populate("requestedBy")
        .populate("approvedBy")
        .sort({ createdAt: -1 });
      return NextResponse.json({
        message: "All Leave Requests Fetched Successfully",
        data: todayAttendance,
      });
      }
   
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  