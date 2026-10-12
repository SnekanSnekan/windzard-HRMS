import { connectDB } from "../../../config/dbConfig";
import { validateTokenAndGetUserId } from "../../../helpers/tokenValidation";
import { NextResponse } from "next/server";
connectDB();
import Internship from "../../../models/Internship";
import User from '../../../models/User'
import Department from '../../../models/Department'

export async function GET(request) {
  try {
    const internships = await Internship.find({})
   // .populate("user", " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber joinedDate isAdmin isActive role basicSalary hra conveyance telephoneAllowance otherAllowance stipend" )
   

    .populate({
      path: 'user',
      select: 'userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber joinedDate isAdmin isActive role basicSalary hra conveyance telephoneAllowance otherAllowance stipend" ',
      populate: [
        { path: 'designation', select: 'name'  },
        { path: 'workLocation', select: 'name' }
      ]
    })
   
    .populate("signedBy", "firstName lastName email" )
    .populate("department" )
    .sort({createdAt:-1});

    return NextResponse.json(
      {
        data: internships,
        message: "All internships fetched successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        data: null,
        message: error.message,
      },
      { status: 500 }
    );
  }
}




export async function POST(request) {
    try {
      const reqBody = await request.json();
      const internship  = await Internship.create(reqBody);
      return NextResponse.json({
        message: "Internship created successfully",
        data: internship,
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
      console.log("reqBody", reqBody);
     
      const updatedInternship = await Internship.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Internship Update Successfully",
        data: updatedInternship,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
