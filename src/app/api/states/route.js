import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import State from "../../../models/State";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request) {
    try {
    
      const allState  = await State.find();
      return NextResponse.json({
        message: "All States Fetched Successfully",
        data: allState,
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
      const newState  = await State.create(reqBody);
      return NextResponse.json({
        message: "State created successfully",
        data: newState,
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
     
      const updatedState = await State.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "State Update Successfully",
        data: updatedState,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status : 500 });
    }
  }

  