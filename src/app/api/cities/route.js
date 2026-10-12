import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import City from "../../../models/City";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request) {
  try {
  
    const allCities  = await City.find({})
    .populate('state')
    .sort({ createdAt: -1 })
    return NextResponse.json({
      message: "All Cities Fetched Successfully",
      data: allCities,
    });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}


export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newCity  = await City.create(reqBody);
      return NextResponse.json({
        message: "City created successfully",
        data: newCity,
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
     
      const updatedCity = await City.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "City Updated Successfully",
        data: updatedCity,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status : 500 });
    }
  }

  