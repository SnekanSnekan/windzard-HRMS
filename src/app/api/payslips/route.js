import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import { NextRequest, NextResponse } from "next/server";
import Payslip from "../../../models/Payslip";
import User from "../../../models/User";

connectDB();

export async function GET(request) {
    try {
    
      const payslips  = await Payslip.find({})
      // .populate("user", " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role userCode designation workLocation shift panNumber pfNumber bankName accountNumber")

      .populate({
        path: 'user',
        select: 'firstName lastName email mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber',
        populate: [
          { path: 'designation', select: 'name'  },
          { path: 'workLocation', select: 'name' }
        ]
      })
      .sort({createdAt:-1});
      return NextResponse.json({
        message: "All payslips Fetched Successfully",
        data: payslips,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const payslip  = await Payslip.create(reqBody);
      return NextResponse.json({
        message: "payslip created successfully",
        data: payslip,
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
  
     
      const updatepayslip = await Payslip.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Payslip Update Successfully",
        data: updatepayslip,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  