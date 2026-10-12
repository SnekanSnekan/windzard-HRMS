import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import Status from "../../../models/Status";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request) {
    try {
    
      const status  = await Status.find({})
      .populate('department')
      .sort({ createdAt: -1 })
      return NextResponse.json({
        message: "All Status Fetched Successfully",
        data: status,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      reqBody.name =  reqBody.name.toLowerCase()
      reqBody.slug =  reqBody?.name.replace(/\s+/g, '-').trim().toLowerCase()  
      
      const status  = await Status.create(reqBody);
      return NextResponse.json({
        message: "Status created successfully",
        data: status,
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
     // reqBody.slug =  reqBody?.name.replace(/\s+/g, '').trim().toLowerCase()  // If you want to trim empty space join all the words and convert them into lower case
      reqBody.slug =  reqBody?.name.replace(/\s+/g, '-').trim().toLowerCase()  // If you want to replace empty space with dash  join all the words and convert them into lower case

      const updatedstatus = await Status.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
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

  