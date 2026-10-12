import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import { NextRequest, NextResponse } from "next/server";
import SalesTask from "../../../models/SalesTask";
import Client from "../../../models/Client";
import SalesStatus from "../../../models/SaleStatus"


connectDB();

export async function GET(request) {
    try {
    
      const allSaleTasks  = await SalesTask.find({})
      .populate('salesStatus')
      .populate('client', 'clientName email mobile')
      .populate("assignedTo", "firstName lastName email " )
      .populate("assignedBy", "firstName lastName email " )
      .sort({createdAt:-1});
      return NextResponse.json({
        message: "All Sales Task Fetched Successfully",
        data: allSaleTasks,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newSaleTasks  = await SalesTask.create(reqBody);
      return NextResponse.json({
        message: "Sales Task created successfully",
        data: newSaleTasks,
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
      console.log("From Edit Slaes tasks", reqBody );
     
      const updatedSaleTasks = await SalesTask.findByIdAndUpdate(reqBody._id, { ...reqBody })
      return NextResponse.json({
        message: "Sales Task Update Successfully",
        data: updatedSaleTasks,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  