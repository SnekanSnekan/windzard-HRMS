import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import Department from "../../../models/Department";
import { NextRequest, NextResponse } from "next/server";

connectDB();

export async function GET(request) {
  try {
  
    const allDepartments  = await Department.find({})
    .sort({ createdAt: -1 })
    return NextResponse.json({
      message: "All Departments Fetched Successfully",
      data: allDepartments,
    });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function POST(request) {
    try {
      const reqBody = await request.json();
      const newDepartmentss  = await Department.create(reqBody);
      return NextResponse.json({
        message: "Deptartment created successfully",
        data: newDepartmentss,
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
     
      const updatedDepartmentss = await Department.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "Deptartment Update Successfully",
        data: updatedDepartmentss,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  