import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "../../../../../config/dbConfig";
import Task from "../../../../../models/Task"
import User from "../../../../../models/User"
import Client from "../../../../../models/Client"
connectDB();


export async function GET(request, { params }) {
  const taskId = params.taskId;

    try {
      const allEmpTaskStats  = await Task.find({assignedTo: taskId })
      .populate({ path: 'assignedTo', model: User, select: 'firstName lastName email' })
      .populate({ path: 'assignedBy', model: User, select: 'firstName lastName email' })
      .populate({ path: 'client', model: Client, select: 'clientName clientIndustry' })
      .sort({ createdAt: -1 })
      return NextResponse.json({
        message: "All EMP Task Stats Fetched Successfully",
        data: allEmpTaskStats,
      });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ message: error.message }, { status: 500 });
      
    }
  }