import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "../../../../config/dbConfig";
import Task from "../../../../models/Task"
import User from "../../../../models/User"
import Client from "../../../../models/Client"
import Experience from "../../../../models/Experience"

connectDB();


export async function GET(request) {
    try {
      const allTaskStats  = await Task.find({})
      .populate({ path: 'assignedTo', model: User, select: 'firstName lastName email' })
      .populate({ path: 'assignedBy', model: User, select: 'firstName lastName email' })
      .populate({ path: 'client', model: Client, select: 'clientName clientIndustry' })
      .populate({ path: 'experienceIn', model: Experience })
      .sort({ createdAt: -1 })
      return NextResponse.json({
        message: "All Task Stats Fetched Successfully",
        data: allTaskStats,
      });
    } catch (error) {
        console.log(error);
        return NextResponse.json({ message: error.message }, { status: 500 });
      
    }
  }