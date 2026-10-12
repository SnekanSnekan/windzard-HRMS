import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import { NextRequest, NextResponse } from "next/server";
import Payslip from "../../../models/Payslip";
import User from "../../../models/User";
import PayslipRequest from "../../../models/PayslipRequest";

connectDB();

export async function GET(request) {
    try {
    
      const allPayslipRequest  = await PayslipRequest.find({})
      .populate("approvedBy", "firstName lastName email  mobileNumber userCode" )
    //  .populate("requestedBy", "firstName lastName email  mobileNumber userCode designation workLocation shift panNumber pfNumber bankName accountNumber " )
    // This is called nested population to fetch the user details along with the ref of User model like designation , worklocation etc
    .populate({
      path: 'requestedBy',
      select: 'firstName lastName email  mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber',
      populate: [
        { path: 'designation', select: 'name'  },
        { path: 'workLocation', select: 'name' }
      ]
    })
      .populate("payslip" )
      .sort({createdAt:-1});
      return NextResponse.json({
        message: "All Payslips Requests Fetched Successfully",
        data: allPayslipRequest,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newPayslipRequest  = await PayslipRequest.create(reqBody);
      return NextResponse.json({
        message: "Payslip Requests Created Successfully",
        data: newPayslipRequest,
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
  
     
      const updatePayslipRequest = await PayslipRequest.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Payslip Requests Updated Successfully",
        data: updatePayslipRequest,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  