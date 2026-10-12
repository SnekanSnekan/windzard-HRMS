import { connectDB } from "../../../../../config/dbConfig";
import { validateJWT } from "../../../../../helpers/validateJWT";
import StatusTracker from "../../../../../models/StatusTracker";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request, {params}) {
    const taskId =params.taskId
 
    try {
    
      const allstatusTracker  = await StatusTracker.find({
        task:taskId
      })
      .populate("updatedBy", "firstName lastName email userCode" )
      .populate('task', "candidateName")
      .sort({ createdAt: -1 })
      return NextResponse.json({
        message: "All Status Trackers Fetched Successfully",
        data: allstatusTracker,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
