import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import Notice from "../../../models/Notice";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request) {
    try {
      const allNotices  = await Notice.find({})
      .populate('departments')
      .populate('clients', "clientName clientIndustry")
      .sort({createdAt:-1});
      return NextResponse.json({
        message: "All Notices Fetched Successfully",
        data: allNotices,
      });
    } catch (error) {
      if (error instanceof mongoose.Error.ValidationError) {
        console.log("Server Error:", error.message);
        // Handle the validation error...
        return NextResponse.json({ message: error.message }, { status : 500 });
      } else {
        // If it's not a ValidationError, re-throw
        throw error;
      }
 
      
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const addNotice  = await Notice.create(reqBody);
      return NextResponse.json({
        message: "Notice created successfully",
        data: addNotice,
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
     
      const updatedNotice = await Notice.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Notice Update Successfully",
        data: updatedNotice,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  