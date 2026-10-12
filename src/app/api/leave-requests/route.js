import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import { NextRequest, NextResponse } from "next/server";
import LeaveRequest from "../../../models/LeaveRequest";
import User from "../../../models/User";

connectDB();

export async function GET(request) {
    
    try {
    
      const leaveRequests  = await LeaveRequest.find()
      .populate("requestedBy", "firstName lastName email" )
      .populate("approvedBy", "firstName lastName email" )
      .sort({createdAt:-1}); 
      return NextResponse.json({
        message: "All Client Fetched Successfully",
        data: leaveRequests,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const leaveRequest  = await LeaveRequest.create(reqBody);
      return NextResponse.json({
        message: "Leave Requests created successfully",
        data: leaveRequest,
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
     
      const updatedLeaveRequest = await LeaveRequest.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Leave Request Updated Successfully",
        data: updatedLeaveRequest,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  