import { connectDB } from "@/config/dbConfig";
import { validateTokenAndGetUserId } from "@/helpers/tokenValidation";
import { NextResponse } from "next/server";
import { validateJWT } from "@/helpers/validateJWT";
import Client from "@/models/Client";
import City from "@/models/City";
import State from "@/models/State";


connectDB();
validateJWT()

export async function GET(request) {
  
  try {
    const allCompanies = await Client.find({})
    .populate("city", "name")
    .populate("state", "name")
    .sort({ createdAt: -1 })
    return NextResponse.json(
      {
        data: allCompanies,
        message: "All allCompanies fetched successfully",
      },
      { status: 200 }
    );
  } catch (error) {
   console.log(error)
    return NextResponse.json({ message: error.message }, { status: 500 });

    
  }
}



export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newCompany  = await Client.create(reqBody);
      return NextResponse.json({
        message: "Company created successfully",
        data: newCompany,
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
     
      const updatedCompany = await Client.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Company Update Successfully",
        data: updatedCompany,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
