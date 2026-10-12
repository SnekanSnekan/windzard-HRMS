import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import Experience from "../../../models/Experience";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request) {
    try {
    
      const allExperience  = await Experience.find({});
      return NextResponse.json({
        message: "All Experiences Fetched Successfully",
        data: allExperience,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status : 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newExperience  = await Experience.create(reqBody);
      return NextResponse.json({
        message: "Experience created successfully",
        data: newExperience,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status : 500 });
    }
  }
  

export async function PUT(request) {
    try {
      // get id from request
  
      const reqBody = await request.json();
     
      const updatedExperience = await Experience.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Experience Update Successfully",
        data: updatedExperience,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status : 500 });
    }
  }

  