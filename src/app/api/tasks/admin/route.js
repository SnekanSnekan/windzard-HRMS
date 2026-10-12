import { connectDB } from "../../../../config/dbConfig";
import { validateTokenAndGetUserId } from "../../../../helpers/tokenValidation";
import Task from "../../../../models/AdminTask";
import { NextResponse } from "next/server";
const multer = require("multer");
const path = require("path");

connectDB();


//Create task with images upload and form data
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, path.join(path.dirname(__dirname), "uploads"));
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(
        null,
        file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname)
      );
    },
  })
  
  const upload = multer({ storage: storage }).upload?.array("files")
 

export async function POST(request) {
    const reqBody= await  await request.json();

    console.log("files",reqBody.files);
    NextResponse.json({
        message:"success",
        data:reqBody.files
    })
   
//     try {
    
//         // Access the uploaded files via req.files array
//         const files = reqBody.files;
//        const {project, createdBy, assignedBy, assignedTo} = req.body
      
//         // Create an array to store the created tasks
//         const createdTasks = [];
//             // Handle single file upload
//             if (files.length === 1 || undefined) {
//               const file = files;
//               const fileName = file.filename;
//               const filePath = file.path;
             
        
//               const task = new Task({
//                 fileName: fileName,
//                 filePath: filePath,
           
//                 createdBy: createdBy,
//                 project: project,
//                 assignedTo: assignedTo,
//                 assignedBy: assignedBy,
//               });
        
//               createdTasks.push(task);
//             }else{
//               // Handle multiple file uploads
//               for (let i = 0; i < files.length; i++) {
//                 const file = files[i];
//                 const fileName = file.filename;
//                 const filePath = file.path;
               
          
//                 // Create the task document and add it to the array
//                 const task = new Task({
//                   fileName: fileName,
//                   filePath: filePath,
//                   createdBy: createdBy[i],
//                   project: project[i], // Assuming project is also sent as an array
//                   assignedTo: assignedTo[i], // Assuming assignedTo is also sent as an array
//                   assignedBy: assignedBy[i],
//                 });
          
//                 createdTasks.push(task);
//               }
    
//             }
    
    
//         // Save the documents to the database
//       const newlyCreatedTasks= await Task.insertMany(createdTasks)
//         res.send({
//           success: true,
//           message: "Task Created successfully",
//           data:newlyCreatedTasks
//         });
//       } catch (error) {
//         res.send({
//           success: false,
//           message: error.message,
//         });
//   }
}
  
  