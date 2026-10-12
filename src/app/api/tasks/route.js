//import Project from "../models/projectModel"
//import authMiddleware from "../middlewares/authMiddleware"
//import cloudinary from "../config/cloudinaryConfig"
import multer from "multer"
import path from "path"
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "../../../config/dbConfig";
import Task from "../../../models/Task"
import User from "../../../models/User"
import Client from "../../../models/Client"
import City from "../../../models/City"
import State from "../../../models/State"
import Experience from "../../../models/Experience"
import moment from 'moment'
const { ObjectId } = require('mongodb');

connectDB();


// // 27-09-23 Working code------------------------------------------------------------------
// export async function GET(request) {

//   try {
//     const allTasks = await Task.find()
//     .populate({ path: 'assignedTo', model: User, select: 'firstName lastName email' })  
//     .populate({ path: 'assignedBy', model: User, select: 'firstName lastName email' })  
//     .populate({ path: 'client', model: Client, select: 'clientName clientIndustry' })  
//     // .populate("assignedTo", "firstName lastName email" )
//     // .populate("assignedBy", "firstName lastName email" )
//     // .populate("client", "clientName clientIndustry" )
//     // .populate("candidateLocation")
   
//       .sort({ createdAt: -1 })
//     return NextResponse.json(
//       {
//         data: allTasks,
//         message: "All tasks fetched successfully",
//       },
//       { status: 200 }
//     );
//   } catch (error) {
//     return NextResponse.json(
//       {
//         data: null,
//         message: error.message,
//       },
//       { status: 500 }
//     );
//   }
// }


// Working Multi filter 


// export async function GET(request) {
//   const page = parseInt(request.nextUrl.searchParams.get('page') || "1");
//   const limit = parseInt(request.nextUrl.searchParams.get('limit') || {});
//   const skip = (page - 1) * limit;

//   // Extract filters from URL parameters
//   const searchParams = request.nextUrl.searchParams;

//   const searchName = searchParams.get('searchName') || '';
//   const searchEmail = searchParams.get('searchEmail') || '';
//   const searchPhone = searchParams.get('searchPhone') || '';
//   const searchStatus = searchParams.get('searchStatus') || '';
//   const searchAssignedBy = searchParams.get('searchAssignedBy') || '';
//   const searchAssignedTo = searchParams.get('searchAssignedTo') || '';
//   const searchClients = searchParams.get('searchClients') || '';
//   const searchLocation = searchParams.get('searchLocation') || '';
//   const searchMonth = searchParams.get('searchMonth') || '';
//   const searchSourcedFrom = searchParams.get('searchSourcedFrom') || '';
//   const selectedExperienceIn = searchParams.get('selectedExperienceIn') || '';
//   const selectedCurrentOrganisation = searchParams.get('selectedCurrentOrganisation') || '';
//   const selectedCurrentCtc = searchParams.get('selectedCurrentCtc') || '';
//   const selectedCreatedDate = searchParams.get('selectedCreatedDate') || '';
//   const selectedUpdatedDate = searchParams.get('selectedUpdatedDate') || '';

//   // Convert to date objects that represent the start and end of the day
//   const createdDateStart = moment(selectedCreatedDate).startOf('day').toDate();
//   const createdDateEnd = moment(selectedCreatedDate).add(1, 'days').startOf('day').toDate();

//   const updatedDateStart = moment(selectedUpdatedDate).startOf('day').toDate();
//   const updatedDateEnd = moment(selectedUpdatedDate).add(1, 'days').startOf('day').toDate();

//   // Resolve user and client references for filtering
//   const assignedByUsers = searchAssignedBy ? await User.find({ email: new RegExp(searchAssignedBy, 'i') }).select('_id') : [];
//   const assignedToUsers = searchAssignedTo ? await User.find({ email: new RegExp(searchAssignedTo, 'i') }).select('_id') : [];
//   const clientIds = searchClients ? await Client.find({ clientName: new RegExp(searchClients, 'i') }).select('_id') : [];

//   const query = {
//     ...(searchName && { 'candidateName': { $regex: searchName, $options: 'i' } }),
//     ...(searchEmail && { 'candidateEmail': { $regex: searchEmail, $options: 'i' } }),
//     ...(searchPhone && { 'candidatePhone': { $regex: searchPhone, $options: 'i' } }),
//     ...(searchStatus && { 'taskStatus': { $regex: searchStatus, $options: 'i' } }),
//     ...(clientIds.length && { 'client': { $in: clientIds.map(client => client._id) } }),
//     ...(searchLocation && { 'candidateLocation': { $regex: searchLocation, $options: 'i' } }),
//     ...(searchMonth && { 'statusInterviewDate': { $regex: searchMonth, $options: 'i' } }),
//     ...(assignedByUsers.length && { 'assignedBy': { $in: assignedByUsers.map(user => user._id) } }),
//     ...(assignedToUsers.length && { 'assignedTo': { $in: assignedToUsers.map(user => user._id) } }),
//     ...(searchSourcedFrom && { 'sourcedFrom': { $regex: searchSourcedFrom, $options: 'i' } }),
//     ...(selectedExperienceIn && selectedExperienceIn !== 'Nil' && { experienceIn: selectedExperienceIn }),
//     ...(selectedCurrentOrganisation && { 'CurrentOrganisation': { $regex: selectedCurrentOrganisation, $options: 'i' } }),
//     ...(selectedCurrentCtc && { 'currentCtc': { $regex: selectedCurrentCtc, $options: 'i' } }),
//     ...(selectedCreatedDate && { 'createdAt': { $gte: createdDateStart, $lt: createdDateEnd } }),
//     ...(selectedUpdatedDate && { 'updatedAt': { $gte: updatedDateStart, $lt: updatedDateEnd } }),
//   };

//   try {
//     const tasks = await Task.find(query)
//       .populate({ path: 'assignedTo', model: User, select: 'firstName lastName email' })
//       .populate({ path: 'assignedBy', model: User, select: 'firstName lastName email' })
//       .populate({ path: 'client', model: Client, select: 'clientName clientIndustry' })
//       .sort({ createdAt: -1 })
//       .skip(skip)
//       .limit(limit);

//     // Fetch unique experience names for the experienceIn field, excluding 'Nil'
//     const experienceIds = tasks.map(task => task.experienceIn).filter(id => id && id !== 'Nil');
//     const uniqueExperienceIds = [...new Set(experienceIds)];
//     const experiences = await Experience.find({ _id: { $in: uniqueExperienceIds } }).select('name');
//     const experienceMap = experiences.reduce((acc, exp) => {
//       acc[exp._id] = exp.name;
//       return acc;
//     }, {});

//     // Map experience names to tasks
//     const tasksWithExperienceNames = tasks.map(task => {
//       return {
//         ...task._doc,
//         experienceInName: task.experienceIn === 'Nil' ? 'Nil' : experienceMap[task.experienceIn] || 'Unknown'
//       };
//     });

//     const totalTasks = await Task.countDocuments(query);

//     return NextResponse.json({
//       data: tasksWithExperienceNames,
//       total: totalTasks,
//       page: page,
//       totalPages: Math.ceil(totalTasks / limit),
//       message: "Filtered tasks fetched successfully"
//     });
//   } catch (error) {
//     console.error("Error fetching tasks:", error);
//     return NextResponse.json({
//       data: null,
//       message: "Failed to fetch tasks due to an internal error",
//       error: error.message
//     }, { status: 500 });
//   }
// }



export async function GET(request) {
  const page = parseInt(request.nextUrl.searchParams.get('page') || "1");
  const limit = parseInt(request.nextUrl.searchParams.get('limit') || "10"); // Default limit set to 10
  const skip = (page - 1) * limit;

  // Extract filters from URL parameters
  const searchParams = request.nextUrl.searchParams;

  const searchName = searchParams.get('searchName') || '';
  const searchEmail = searchParams.get('searchEmail') || '';
  const searchPhone = searchParams.get('searchPhone') || '';
  const searchStatus = searchParams.get('searchStatus') || '';
  const searchAssignedBy = searchParams.get('searchAssignedBy') || '';
  const searchAssignedTo = searchParams.get('searchAssignedTo') || '';
  const searchClients = searchParams.get('searchClients') || '';
  const searchLocation = searchParams.get('searchLocation') || '';
  const searchMonth = searchParams.get('searchMonth') || '';
  const searchSourcedFrom = searchParams.get('searchSourcedFrom') || '';
  const selectedExperienceIn = searchParams.get('selectedExperienceIn') || '';
  const selectedCurrentOrganisation = searchParams.get('selectedCurrentOrganisation') || '';
  const selectedCurrentCtc = searchParams.get('selectedCurrentCtc') || '';
  const selectedCreatedDate = searchParams.get('selectedCreatedDate') || '';
  const selectedUpdatedDate = searchParams.get('selectedUpdatedDate') || '';

  // Convert to date objects that represent the start and end of the day
  const createdDateStart = selectedCreatedDate ? moment(selectedCreatedDate).startOf('day').toDate() : null;
  const createdDateEnd = selectedCreatedDate ? moment(selectedCreatedDate).add(1, 'days').startOf('day').toDate() : null;

  const updatedDateStart = selectedUpdatedDate ? moment(selectedUpdatedDate).startOf('day').toDate() : null;
  const updatedDateEnd = selectedUpdatedDate ? moment(selectedUpdatedDate).add(1, 'days').startOf('day').toDate() : null;

  // Resolve user and client references for filtering
  const assignedByUsers = searchAssignedBy ? await User.find({ email: new RegExp(searchAssignedBy, 'i') }).select('_id') : [];
  const assignedToUsers = searchAssignedTo ? await User.find({ email: new RegExp(searchAssignedTo, 'i') }).select('_id') : [];
  const clientIds = searchClients ? await Client.find({ clientName: new RegExp(searchClients, 'i') }).select('_id') : [];



  const query = {
    ...(searchName && { 'candidateName': { $regex: searchName, $options: 'i' } }),
    ...(searchEmail && { 'candidateEmail': { $regex: searchEmail, $options: 'i' } }),
    ...(searchPhone && { 'candidatePhone': { $regex: searchPhone, $options: 'i' } }),
    ...(searchStatus && { 'taskStatus': { $regex: searchStatus, $options: 'i' } }),
    ...(clientIds.length && { 'client': { $in: clientIds.map(client => client._id) } }),
    ...(searchLocation && { 'candidateLocation': { $regex: searchLocation, $options: 'i' } }),
    ...(searchMonth && { 'statusInterviewDate': { $regex: searchMonth, $options: 'i' } }),
    ...(assignedByUsers.length && { 'assignedBy': { $in: assignedByUsers.map(user => user._id) } }),
    ...(assignedToUsers.length && { 'assignedTo': { $in: assignedToUsers.map(user => user._id) } }),
    ...(searchSourcedFrom && { 'sourcedFrom': { $regex: searchSourcedFrom, $options: 'i' } }),
    ...(selectedExperienceIn && selectedExperienceIn !== 'Nil' && { 'experienceIn': selectedExperienceIn }),
    ...(selectedCurrentOrganisation && { 'CurrentOrganisation': { $regex: selectedCurrentOrganisation, $options: 'i' } }),
    ...(selectedCurrentCtc && { 'currentCtc': { $regex: selectedCurrentCtc, $options: 'i' } }),
    ...(createdDateStart && createdDateEnd && { 'createdAt': { $gte: createdDateStart, $lt: createdDateEnd } }),
    ...(updatedDateStart && updatedDateEnd && { 'updatedAt': { $gte: updatedDateStart, $lt: updatedDateEnd } }),
  };



  try {
    const tasks = await Task.find(query)
      .populate({ path: 'assignedTo', model: User, select: 'firstName lastName email' })
      .populate({ path: 'assignedBy', model: User, select: 'firstName lastName email' })
      .populate({ path: 'client', model: Client, select: 'clientName clientIndustry' })
      .populate({ path: 'experienceIn', model: Experience, select: 'name' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Fetch unique experience names for the experienceIn field, excluding 'Nil'
    const experienceIds = tasks.map(task => task.experienceIn).filter(id => id && id !== 'Nil');
    const uniqueExperienceIds = [...new Set(experienceIds)];
    const experiences = await Experience.find({ _id: { $in: uniqueExperienceIds } }).select('name');
    const experienceMap = experiences.reduce((acc, exp) => {
      acc[exp._id] = exp.name;
      return acc;
    }, {});

    // Map experience names to tasks
    const tasksWithExperienceNames = tasks.map(task => {
      return {
        ...task._doc,
        experienceInName: task.experienceIn === 'Nil' ? 'Nil' : experienceMap[task.experienceIn] || 'Unknown'
      };
    });

    const totalTasks = await Task.countDocuments(query);

    return NextResponse.json({
      data: tasksWithExperienceNames,
      total: totalTasks,
      page: page,
      totalPages: Math.ceil(totalTasks / limit),
      message: "Filtered tasks fetched successfully"
    });
  } catch (error) {
    console.error("Error fetching tasks:", error);
    return NextResponse.json({
      data: null,
      message: "Failed to fetch tasks due to an internal error",
      error: error.message
    }, { status: 500 });
  }
}




// // Utility function to parse date strings in "DD MMM YYYY" format
// function parseDate(dateString) {
//   const datePart = dateString.split(', ')[1].split(' ')[0] + ' ' + dateString.split(', ')[1].split(' ')[1] + ' ' + dateString.split(', ')[1].split(' ')[2];
//   const date = moment(datePart, "DD MMM YYYY", true);
//   if (date.isValid()) {
//     return date.startOf('day').toDate(); // Get the start of the day to remove the time
//   } else {
//     throw new Error(`Invalid date format: ${dateString}`);
//   }
// }

// export async function GET(request) {
//   const page = parseInt(request.nextUrl.searchParams.get('page') || "1");
//   const limit = parseInt(request.nextUrl.searchParams.get('limit') || "10"); // Default limit set to 10
//   const skip = (page - 1) * limit;

//   // Extract filters from URL parameters
//   const searchParams = request.nextUrl.searchParams;

//   const searchName = searchParams.get('searchName') || '';
//   const searchEmail = searchParams.get('searchEmail') || '';
//   const searchPhone = searchParams.get('searchPhone') || '';
//   const searchStatus = searchParams.get('searchStatus') || '';
//   const searchAssignedBy = searchParams.get('searchAssignedBy') || '';
//   const searchAssignedTo = searchParams.get('searchAssignedTo') || '';
//   const searchClients = searchParams.get('searchClients') || '';
//   const searchLocation = searchParams.get('searchLocation') || '';
//   const searchMonth = searchParams.get('searchMonth') || '';
//   const searchSourcedFrom = searchParams.get('searchSourcedFrom') || '';
//   const selectedExperienceIn = searchParams.get('selectedExperienceIn') || '';
//   const selectedCurrentOrganisation = searchParams.get('selectedCurrentOrganisation') || '';
//   const selectedCurrentCtc = searchParams.get('selectedCurrentCtc') || '';
//   const selectedCreatedDate = searchParams.get('selectedCreatedDate') || '';
//   const selectedUpdatedDate = searchParams.get('selectedUpdatedDate') || '';

//   // Split date ranges into start and end dates and parse them
//   let createdDateStart, createdDateEnd, updatedDateStart, updatedDateEnd;
//   try {
//     [createdDateStart, createdDateEnd] = selectedCreatedDate
//       ? selectedCreatedDate.split(',').map(date => parseDate(date))
//       : [null, null];
//     [updatedDateStart, updatedDateEnd] = selectedUpdatedDate
//       ? selectedUpdatedDate.split(',').map(date => parseDate(date))
//       : [null, null];
//   } catch (error) {
//     return NextResponse.json({
//       data: null,
//       message: `Failed to parse date: ${error.message}`,
//       error: error.message
//     }, { status: 400 });
//   }

//   // Resolve user and client references for filtering
//   const assignedByUsers = searchAssignedBy ? await User.find({ email: new RegExp(searchAssignedBy, 'i') }).select('_id') : [];
//   const assignedToUsers = searchAssignedTo ? await User.find({ email: new RegExp(searchAssignedTo, 'i') }).select('_id') : [];
//   const clientIds = searchClients ? await Client.find({ clientName: new RegExp(searchClients, 'i') }).select('_id') : [];

//   const query = {
//     ...(searchName && { 'candidateName': { $regex: searchName, $options: 'i' } }),
//     ...(searchEmail && { 'candidateEmail': { $regex: searchEmail, $options: 'i' } }),
//     ...(searchPhone && { 'candidatePhone': { $regex: searchPhone, $options: 'i' } }),
//     ...(searchStatus && { 'taskStatus': { $regex: searchStatus, $options: 'i' } }),
//     ...(clientIds.length && { 'client': { $in: clientIds.map(client => client._id) } }),
//     ...(searchLocation && { 'candidateLocation': { $regex: searchLocation, $options: 'i' } }),
//     ...(searchMonth && { 'statusInterviewDate': { $regex: searchMonth, $options: 'i' } }),
//     ...(assignedByUsers.length && { 'assignedBy': { $in: assignedByUsers.map(user => user._id) } }),
//     ...(assignedToUsers.length && { 'assignedTo': { $in: assignedToUsers.map(user => user._id) } }),
//     ...(searchSourcedFrom && { 'sourcedFrom': { $regex: searchSourcedFrom, $options: 'i' } }),
//     ...(selectedExperienceIn && selectedExperienceIn !== 'Nil' && { 'experienceIn': selectedExperienceIn }),
//     ...(selectedCurrentOrganisation && { 'CurrentOrganisation': { $regex: selectedCurrentOrganisation, $options: 'i' } }),
//     ...(selectedCurrentCtc && { 'currentCtc': { $regex: selectedCurrentCtc, $options: 'i' } }),
//     ...(createdDateStart && createdDateEnd && { 'createdAt': { $gte: createdDateStart, $lte: createdDateEnd } }),
//     ...(updatedDateStart && updatedDateEnd && { 'updatedAt': { $gte: updatedDateStart, $lte: updatedDateEnd } }),
//   };

//   try {
//     const tasks = await Task.find(query)
//       .populate({ path: 'assignedTo', model: User, select: 'firstName lastName email' })
//       .populate({ path: 'assignedBy', model: User, select: 'firstName lastName email' })
//       .populate({ path: 'client', model: Client, select: 'clientName clientIndustry' })
//       .sort({ createdAt: -1 })
//       .skip(skip)
//       .limit(limit);

//     // Fetch unique experience names for the experienceIn field, excluding 'Nil'
//     const experienceIds = tasks.map(task => task.experienceIn).filter(id => id && id !== 'Nil');
//     const uniqueExperienceIds = [...new Set(experienceIds)];
//     const experiences = await Experience.find({ _id: { $in: uniqueExperienceIds } }).select('name');
//     const experienceMap = experiences.reduce((acc, exp) => {
//       acc[exp._id] = exp.name;
//       return acc;
//     }, {});

//     // Map experience names to tasks
//     const tasksWithExperienceNames = tasks.map(task => {
//       return {
//         ...task._doc,
//         experienceInName: task.experienceIn === 'Nil' ? 'Nil' : experienceMap[task.experienceIn] || 'Unknown'
//       };
//     });

//     const totalTasks = await Task.countDocuments(query);

//     return NextResponse.json({
//       data: tasksWithExperienceNames,
//       total: totalTasks,
//       page: page,
//       totalPages: Math.ceil(totalTasks / limit),
//       message: "Filtered tasks fetched successfully"
//     });
//   } catch (error) {
//     console.error("Error fetching tasks:", error);
//     return NextResponse.json({
//       data: null,
//       message: "Failed to fetch tasks due to an internal error",
//       error: error.message
//     }, { status: 500 });
//   }
// }







// 27-09-23 Main Cloudinary single and multi file upload Working code------------------------------------------------------------------
export async function POST(request) {
  try {
    const { files, createdBy, assignedBy, assignedTo, manualTask } =  await request.json();

     // Create an array to store the created tasks
     const createdTasks = [];

      // Loop through the files array
       for (let i = 0; i < files.length; i++) {
         const file = files[i];
         const singleFile = file
        
         // Create the task document and add it to the array
        //  let newTask

        //  if (manualTask){
        //   newTask = new Task({
        //     files: singleFile,
        //     createdBy: createdBy,
        //     manualTask: manualTask,
        //     assignedTo: assignedTo, // Assuming assignedTo is also sent as an array
        //     assignedBy: assignedBy,
        //   });

        //  }else{
        //   newTask = new Task({
        //     files: singleFile,
        //     createdBy: createdBy,
        //     assignedTo: assignedTo, // Assuming assignedTo is also sent as an array
        //     assignedBy: assignedBy,
        //   });
        //  }

        let newTask
        if(files.length < 0){
            newTask = new Task({
            files: "-",
            createdBy: createdBy,
            manualTask: manualTask,
            assignedTo: assignedTo, // Assuming assignedTo is also sent as an array
            assignedBy: assignedBy,})

        }

         newTask = new Task({
          files: singleFile,
          createdBy: createdBy,
          manualTask: manualTask,
          assignedTo: assignedTo, // Assuming assignedTo is also sent as an array
          assignedBy: assignedBy,})
   
         createdTasks.push(newTask);
       }

      // Save the documents to the database
      const newlyCreatedTasks= await Task.insertMany(createdTasks)
      return NextResponse.json({ message: "Task added successfully", newlyCreatedTasks });

}
catch (error) {
  return NextResponse.json({ message: error.message }, { status: 400 });
}
}



// 27-09-23 Text only without files record updation Working code------------------------------------------------------------------
// export async function PUT(request) {
//   try {
//     // get id from request

//     const reqBody = await request.json();
//     console.log("reqBody", reqBody)

   
//     const updatedTask = await Task.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
//       new: true,
//     });
//     return NextResponse.json({
//       message: "Task Update Successfully",
//       data: updatedTask,
//     });
//   } catch (error) {
//     console.log(error);
//     return NextResponse.json({ message: error.message }, { status: 500 });
//   }
// }



// export async function PUT(request) {
//   try {
//     const reqBody = await request.json();
//     console.log("reqBody", reqBody);

//     // Iterate over taskIds array and update each task
//    // const updatedTasks = [];
//     // for (const taskId of reqBody.taskIds) {
//     //   const updatedTask = await Task.findByIdAndUpdate(taskId, {...reqBody}, { new: true });
//     //   updatedTasks.push(updatedTask);
//     // }

//     const updatedTasks = await Task.updateMany(
//       { _id: { $in: reqBody.taskIds } },
//       { $set: reqBody },
//       { new: true }
//     );


//     return NextResponse.json({
//       message: "Tasks Updated Successfully",
//       data: updatedTasks,
//     });
//   } catch (error) {
//     console.log(error);
//     return NextResponse.json({ message: error.message }, { status: 500 });
//   }
// }

//For Bulk Edit assign to data Working 
export async function PUT(request) {
  try {
    const reqBody = await request.json();
   
    // Check if there's only one taskId
    if (reqBody._id) {
      // Update single task
    const updatedTask = await Task.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
      new: true,
    });
    return NextResponse.json({
      message: "Task Update Successfully",
      data: updatedTask,
    });
    } else {
      // Update multiple tasks
      const updatedTasks = await Task.updateMany(
        { _id: { $in: reqBody.taskIds } }, // Match tasks with provided taskIds
        { $set: reqBody }, // Update with reqBody
        { multi: true } // Update multiple documents
      );

      return NextResponse.json({
        message: "Tasks Updated Successfully",
        data: updatedTasks,
      });
    }
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}


//For Bulk Deleted Working 

export async function DELETE(request) {
  try {
    const reqBody = await request.json();

    // Check if there's only one taskId
    if (reqBody._id) {
      // Delete single task
      const deletedTask = await Task.findByIdAndDelete(reqBody._id);
      return NextResponse.json({
        message: "Task Deleted Successfully",
        data: deletedTask,
      });
    } else {
      // Delete multiple tasks
      const deletedTasks = await Task.deleteMany(
        { _id: { $in: reqBody.taskIds } } // Match tasks with provided taskIds
      );

      return NextResponse.json({
        message: "Tasks Deleted Successfully",
        data: deletedTasks,
      });
    }
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}


