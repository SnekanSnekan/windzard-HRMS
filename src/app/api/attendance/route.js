import { connectDB } from "../../../config/dbConfig";
import { validateTokenAndGetUserId } from "../../../helpers/tokenValidation";
import { NextResponse } from "next/server";
import Attendance from "../../../models/Attendance";
import User from "../../../models/User";

connectDB();

export async function GET(request) {

  try {
    const attendances = await Attendance.find()
   //.populate("user")  
   .populate("user", " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role" )
    .sort({createdAt:-1})
    return NextResponse.json(
      {
        data: attendances,
        message: "All attendances fetched successfully",
      },
      { status: 200 }
    );
  } catch (error) {
   console.log(error.message);

    
  }
}


export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newattendance  = await Attendance.create(reqBody);
      return NextResponse.json({
        message: "attendance created successfully",
        data: newattendance,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }


  export async function PUT(request) {

    try {
      // get id from request
  
      const reqBody = await request.json();

      console.log("reqBody",reqBody);
     
      const updatedAttendance = await Attendance.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Attendance Updated Successfully",
        data: updatedAttendance,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
