
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import { NextRequest, NextResponse } from "next/server";
connectDB();
import Attendance from "../../../../models/Attendance";
import User from "../../../../models/User";



// export async function GET(request, { params }) {

//   const attendanceId =params.attendanceId

//   try {
    
//     if(attendanceId){
//       const attendanceByUsers = await Attendance.find( {user:attendanceId} )
//     .populate("user", " userType userCode titles firstName lastName email workEmail mobileNumber isAdmin isActive role" )
//      // .populate("user")  
//       .sort({ createdAt: -1 });
//     return NextResponse.json({
//       message: "All Attendance  Fetched Successfully",
//       data: attendanceByUsers,
//     });

//     }else{
//       const allAttendance = await Attendance.find({})
//       .populate("user", " userType userCode titles firstName lastName email workEmail mobileNumber isAdmin isActive role" )
//       .sort({ createdAt: -1 });
//     return NextResponse.json({
//       message: "All Attendance By User Fetched Successfully",
//       data: allAttendance,
//     });
//     }
 
//   } catch (error) {
//     return NextResponse.json({ message: error.message }, { status: 500 });
//   }
// }



export async function GET(request, { params }) {
  const attendanceId = params.attendanceId;
  const currentDate = new Date();
  const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const lastDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

  try {
    if (attendanceId) {
      const attendanceByUsers = await Attendance.find({
        user: attendanceId,
        createdAt: { $gte: firstDayOfMonth, $lt: lastDayOfMonth },
      })
        .populate('user', 'userType userCode titles firstName lastName email workEmail mobileNumber isAdmin isActive role')
        .sort({ createdAt: -1 });

      return NextResponse.json({
        message: 'All Attendance Fetched Successfully',
        data: attendanceByUsers,
      });
    } else {
      const allAttendance = await Attendance.find({
        createdAt: { $gte: firstDayOfMonth, $lt: lastDayOfMonth },
      })
        .populate('user', 'userType userCode titles firstName lastName email workEmail mobileNumber isAdmin isActive role')
        .sort({ createdAt: -1 });

      return NextResponse.json({
        message: 'All Attendance By User Fetched Successfully',
        data: allAttendance,
      });
    }
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

  

export async function DELETE(request, { params }) {
        try {
         validateJWT(request);
            await Attendance.findByIdAndDelete(params.attendanceId);
            return NextResponse.json({
                message: "Attendance deleted successfully",
             
            });
        } catch (error) {
            return NextResponse.json({ message: error.message }, { status: 500 });
        }
    }
  