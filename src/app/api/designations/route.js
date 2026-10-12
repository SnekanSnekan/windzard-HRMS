import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import Designation from "../../../models/Designation";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request) {
    try {
    
      const allDesignations  = await Designation.find({})
      .sort({createdAt:-1})
      return NextResponse.json({
        message: "All designation Fetched Successfully",
        data: allDesignations,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newDesignation  = await Designation.create(reqBody);
      return NextResponse.json({
        message: "designation created successfully",
        data: newDesignation,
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
     
      const updatedDesignation = await Designation.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "designation Update Successfully",
        data: updatedDesignation,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  