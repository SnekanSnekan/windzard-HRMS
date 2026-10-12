import { connectDB } from "../../../config/dbConfig";
import { validateTokenAndGetUserId } from "../../../helpers/tokenValidation";
import { NextResponse } from "next/server";
import User from "../../../models/User";
import Department from "../../../models/Department";
import Designation from "../../../models/Designation";
import City from "../../../models/City";
import State from "../../../models/State";

connectDB();

export async function GET(request) {
  try {
   // const userId = await validateTokenAndGetUserId(request);
    const user = await User.find({
     
      activeStatus: "active"
    })
    .select("-password")
    .populate('department', "name")
    .populate('designation', "name")
    .populate('workLocation', "name")
    .populate("signedBy", "firstName lastName email" )
  
    return NextResponse.json(
      {
        data: user,
        message: "All  users fetched successfully",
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
