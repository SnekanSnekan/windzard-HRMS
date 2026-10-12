import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import User from "../../../../models/User";
import { NextResponse } from "next/server";
connectDB();
import Department from "../../../../models/Department";
import Designation from "../../../../models/Designation";
import City from "../../../../models/City";
import State from "../../../../models/State";




// export async function GET(request) {
//   try {
  
//     const allUsers  = await User.find({})
//     .select("-password")
//     .populate('department', "name")
//     .populate('designation', "name")
//     .populate('workLocation', "name")
//     .populate("signedBy", "firstName lastName email" )
//     .sort({createdAt:-1});
  

    
//     return  NextResponse.json({
//       json: {
//         message: "All Users Fetched Successfully",
//         data: allUsers,
//       },
//     });
//   } catch (error) {
//     console.log(error);
//     return  NextResponse.json({
//       json: { message: error.message },
//       status: 500,
//     });
//   }
// }

export async function GET(request) {
  try {
   // const userId = await validateTokenAndGetUserId(request);
    const allUsers = await User.find({
      // activeStatus: "active"
    })
    .select("-password")
    .populate('department', "name")
    .populate('designation', "name")
    .populate('workLocation', "name")
    .populate("signedBy", "firstName lastName email" )
  
    return NextResponse.json(
      {
        data: allUsers,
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



export async function POST(request) {
  try {
    const reqBody = await request.json();
    const newUser  = await User.create(reqBody);
    return NextResponse.json({
      message: "New User Created Successfully",
      data: newUser,
    });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}




