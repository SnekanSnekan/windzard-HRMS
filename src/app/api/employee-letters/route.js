import { connectDB } from "../../../config/dbConfig";
import { validateTokenAndGetUserId } from "../../../helpers/tokenValidation";
import EmployeeLetter from "../../../models/EmployeeLetter";
import { NextResponse } from "next/server";

connectDB();

export async function GET(request) {
  try {
    const allEmployeeLetters = await EmployeeLetter.find({})
  //  .populate("user", "userType userCode titles firstName lastName email workEmail location mobileNumber altMobileNumber isAdmin isActive role" )
    .populate({
      path: 'user',
      select: 'titles firstName lastName email  mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber basicSalary hra conveyance telephoneAllowance otherAllowance stipend joinedDate',
      populate: [
        { path: 'designation', select: 'name'  },
        { path: 'workLocation', select: 'name' }
      ]
    })
    .populate({
      path: 'signedBy',
      select: 'firstName lastName email',
      populate: [
        { path: 'designation', select: 'name'  },
     
      ]
    })
    .sort({createdAt:-1})

    return NextResponse.json(
      {
        data: allEmployeeLetters,
        message: "All Employee letters fetched successfully",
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
      console.log(reqBody);
      const newEmployeeLetter  = await EmployeeLetter.create(reqBody);
      return NextResponse.json({
        data: newEmployeeLetter,
        message: "Employee Letter created successfully",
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
     
      const updatedEmployeeLetter= await EmployeeLetter.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Employee Letter Update Successfully",
        data: updatedEmployeeLetter,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
