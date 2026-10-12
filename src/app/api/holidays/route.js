import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import { NextRequest, NextResponse } from "next/server";
import Holiday from "../../../models/Holiday";
import User from "../../../models/User";

connectDB();

export async function GET(request) {
    try {
    
      const holidays  = await Holiday.find({})
      .populate("user", " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role" )
      .sort({createdAt:-1});
      return NextResponse.json({
        message: "All Holidays Fetched Successfully",
        data: holidays,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const holiday  = await Holiday.create(reqBody);
      return NextResponse.json({
        message: "Holiday created successfully",
        data: holiday,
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
     
      const updatedholiday = await Holiday.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Holiday Updated Successfully",
        data: updatedholiday,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
