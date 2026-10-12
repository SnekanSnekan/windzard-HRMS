
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import LeaveReq from "../../../../models/LeaveRequest";
import { NextRequest, NextResponse } from "next/server";

connectDB();


export async function GET(request, { params }) {

  const leaveRequestId = params.leaveRequestId
  try {
    validateJWT(request);
  
      const CurrentUserLeaveRequests = await LeaveReq.find( {requestedBy:leaveRequestId} )
      .populate("requestedBy", "firstName lastName email" )
      .populate("approvedBy", "firstName lastName email" )
      .sort({ createdAt: -1 });
    return NextResponse.json({
      message: "All Leave Requests By You Fetched Successfully",
      data: CurrentUserLeaveRequests,
    });

    
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}


export async function DELETE(request, { params }) {
    try {
     validateJWT(request);
      const event = await LeaveReq.findByIdAndDelete(params.leaveRequestId);
      return NextResponse.json({
        message: "Leave Request deleted successfully",
       
      });
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  