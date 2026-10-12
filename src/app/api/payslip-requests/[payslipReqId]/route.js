
import { Chela_One } from "next/font/google";
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import PayslipRequest from "../../../../models/PayslipRequest";
import { NextRequest, NextResponse } from "next/server";

connectDB();



export async function GET(request, params) {

  try {
    validateJWT(request);
const payslipReqId = params.params.payslipReqId;
const allPayslipRequest = await PayslipRequest.find({requestedBy:payslipReqId})

    .populate("approvedBy", "firstName lastName email  mobileNumber" )
   // .populate("requestedBy", "firstName lastName email  mobileNumber userCode designation workLocation shift panNumber pfNumber bankName accountNumber " )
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

export async function DELETE(request, { params }) {
    try {
     validateJWT(request);
      const response = await PayslipRequest.findByIdAndDelete(params.payslipReqId);
      return NextResponse.json({
        message: "Payslip Request deleted successfully",
       
      });
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  