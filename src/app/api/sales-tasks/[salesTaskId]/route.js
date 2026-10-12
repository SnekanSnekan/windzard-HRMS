
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT"
import SalesTask from "../../../../models/SalesTask"
import { NextRequest, NextResponse } from "next/server"
connectDB();


// export async function GET(request, { params }) {

//   const salesTaskId = params.salesTaskId
//   try {
//     validateJWT(request);
//     if(salesTaskId){
//       const statusByDept = await SalesTask.find( {departments:salesTaskId} )
//       .populate('clients')
//       .populate('status')
//       .sort({createdAt:-1});
//     return NextResponse.json({
//       message: "All Status By dept Fetched Successfully",
//       data: statusByDept,
//     });

//     }else{
//       const allStatus = await SalesTask.find({})
//       .populate('clients')
//       .populate('status')
//       .sort({createdAt:-1});
//     return NextResponse.json({
//       message: "All Status Fetched Successfully",
//       data: allStatus,
//     });
//     }
 
//   } catch (error) {
//     return NextResponse.json({ message: error.message }, { status: 500 });
//   }
// }


export async function GET(request, { params }) {

  const salesTaskId =params.salesTaskId
  try {
    validateJWT(request);
    if(salesTaskId){
      const tasks = await SalesTask.find( {assignedTo:salesTaskId} )
      .populate("assignedTo")
      .populate("assignedBy")
      .populate('SalesStatus')
      .populate("client")
      .sort({ createdAt: -1 });
    return NextResponse.json({
      message: "AllSales Tasks Assigned To You Fetched Successfully",
      data: tasks,
    });

    }else{
      const tasks = await SalesTask.find({})
      .populate("assignedTo")
      .populate("assignedBy")
      .populate('SalesStatus')
      .populate("client")
      .sort({ createdAt: -1 });
    return NextResponse.json({
      message: "All Sales Tasks Fetched Successfully",
      data: tasks,
    });
    }
 
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}


export async function DELETE(request, { params }) {
    try {
     validateJWT(request);
     await SalesTask.findByIdAndDelete(params.salesTaskId);
      return NextResponse.json({
        message: "Sales Task deleted successfully",
       
      });
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  