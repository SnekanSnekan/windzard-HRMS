import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import StatusTracker from "../../../../models/StatusTracker";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request) {
    try {
    
      const allstatusTracker  = await StatusTracker.find({})
      .populate("updatedBy", "firstName lastName email userCode" )
      .populate('task', "candidateName")
      .sort({ createdAt: -1 })
      return NextResponse.json({
        message: "All Status Fetched Successfully",
        data: allstatusTracker,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newStatus  = await StatusTracker.create(reqBody);
      return NextResponse.json({
        message: "Status created successfully",
        data: newStatus,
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

      const updatedstatus = await StatusTracker.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Status Update Successfully",
        data: updatedstatus,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  