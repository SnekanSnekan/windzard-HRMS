import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "../../../../config/dbConfig";
import Task from "../../../../models/Task"

connectDB();

// export async function POST(request) {
//   const { files, createdBy, assignedBy, assignedTo, manualTask } =  await request.json();
//   const reqBody = await request.json();

//   try {
  
//     console.log('Emp Task', reqBody);
//     if (files.length < 1) {
//        // Save the documents to the database
//        const newlyCreatedTasks= await Task.create(reqBody)
//        return NextResponse.json({ message: "Task added successfully", newlyCreatedTasks });

      
//     }else{

//      // Create an array to store the created tasks
//      const createdTasks = [];

//       // Loop through the files array
//        for (let i = 0; i < files.length; i++) {
//          const file = files[i];
//          const singleFile = file
        
      
//         let newTask
//         if(files.length < 0){
//             newTask = new Task({
//             files: "-",
//             createdBy: createdBy,
//             manualTask: manualTask,
//             assignedTo: assignedTo, // Assuming assignedTo is also sent as an array
//             assignedBy: assignedBy,})

//         }

//          newTask = new Task({
//           files: singleFile,
//           createdBy: createdBy,
//           manualTask: manualTask,
//           assignedTo: assignedTo, // Assuming assignedTo is also sent as an array
//           assignedBy: assignedBy,})
   
//          createdTasks.push(newTask);
//        }

//       // Save the documents to the database
//       const newlyCreatedTasks= await Task.insertMany(createdTasks)
//       return NextResponse.json({ message: "Task added successfully", newlyCreatedTasks });
//     }

// }
// catch (error) {
//   return NextResponse.json({ message: error.message }, { status: 400 });
// }
// }

export async function POST(request) {
  // Destructure request body once to avoid multiple reads
  let {
    files,
    createdBy,
    assignedBy,
    assignedTo,
    manualTask,
    ...remainingData // Capture all other data
  } = await request.json();

  // Handle empty files scenario
  if (!files?.length) {
    files = "nil";
  }else{
    files = files[0]

  }

  try {
    // Create a separate data object for Task.create()
    const dataToCreate = {
      files,
      createdBy,
      assignedBy,
      assignedTo,
      manualTask,
      ...remainingData, // Include other data if needed
    };

    // Save tasks to the database
    const newlyCreatedTasks = await Task.create(dataToCreate);
    return NextResponse.json({
      message: "Tasks added successfully",
      newlyCreatedTasks,
    });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
