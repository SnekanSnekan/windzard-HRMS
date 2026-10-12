//import Project from "../models/projectModel"
import User from "../../../models/User"
//import authMiddleware from "../middlewares/authMiddleware"
//import cloudinary from "../config/cloudinaryConfig"
import multer from "multer"
import path from "path"
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "../../../config/dbConfig";
import Task from "../../../models/Task"

connectDB();



// export async function POST(request) {
//   try {
//     const reqBody = await request.json();
//     console.log(reqBody);
//     const file  = await Task.create(reqBody);
//     return NextResponse.json({
//       message: "Task created successfully",
//       data: file,
//     });
//   } catch (error) {
//     console.log(error);
//     return NextResponse.json({ message: error.message }, { status: 500 });
//   }
// }




// export async function POST(request) {
//   try {
    
//     // Access the uploaded files via req.files array
//    // const files = req.files;
//    const {files,project, createdBy, assignedBy, assignedTo} = await request.json();
  
//     // Create an array to store the created tasks
//     const createdTasks = [];
//         // Handle single file upload
//         if (files.length == 1 || undefined) {
//           const file = files;
//           const fileName = file.filename;
//           const filePath = file.path;
         
    
//           const task = new Task({
//             files: fileName,
//             createdBy: createdBy,
//             assignedTo: assignedTo,
//             assignedBy: assignedBy,
//           });
    
//           createdTasks.push(task);
//         }else{
//           // Handle multiple file uploads
//           for (let i = 0; i < files.length; i++) {
//             const file = files[i];
//             const fileName = file.filename;
//             const filePath = file.path;
           
      
//             // Create the task document and add it to the array
//             const task = new Task({
//               fileName: fileName,
//               filePath: filePath,
//               createdBy: createdBy[i],
//               project: project[i], // Assuming project is also sent as an array
//               assignedTo: assignedTo[i], // Assuming assignedTo is also sent as an array
//               assignedBy: assignedBy[i],
//             });
      
//             createdTasks.push(task);
//           }

//         }

//     // Save the documents to the database
//   const newlyCreatedTasks= await Task.insertMany(createdTasks)
//     res.send({
//       success: true,
//       message: "Task Created successfully",
//       data:newlyCreatedTasks
//     });
//   } catch (error) {
//     res.send({
//       success: false,
//       message: error.message,
//     });
// }
// }


// Works but combine all the usls as single array 

// export async function POST(request) {
//   try {
//     const { files, createdBy, assignedBy, assignedTo } =  await request.json();

//     // Ensure files is always an array for consistent handling
//     const filesArray = Array.isArray(files) ? files : [files];

//     const createdTasks = await Promise.all(filesArray.map(async (file) => {
//       const newTask = new Task({
//         files: [file],  // Assuming files is an array field in your model and contains URLs
//         createdBy,
//         assignedBy,
//         assignedTo
//       });

//       const res= await newTask.save();
//     }));

//     return res.status(200).json({ message: "Tasks created successfully", data: createdTasks });

//   } catch (error) {
//     console.error(error);
//     return res.status(500).json({ message: error.message });
//   }
// }

// 27-09-23 Working code------------------------------------------------------------------
export async function GET(request) {

  try {
    const tasks = await Task.find({})
      .populate("assignedTo")
      .populate("assignedBy")
      .populate("clientName")
      .populate("clientIndustry")
      .sort({ createdAt: -1 })
    return NextResponse.json(
      {
        data: tasks,
        message: "All tasks fetched successfully",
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


// 27-09-23 Main Cloudinary single and multi file upload Working code------------------------------------------------------------------
export async function POST(request) {
  try {
    const { files, createdBy, assignedBy, assignedTo } =  await request.json();

     // Create an array to store the created tasks
     const createdTasks = [];
     // Handle single file upload
    //  if (files.length === 1 || undefined) {
    //    const file = files;
    //    const fileName = file.filename;
    //    const filePath = file.path;
      
 
    //    const task = new Task({
    //      fileName: fileName,
    //      filePath: filePath,
    
    //      createdBy: createdBy,
    //    //  project: project,
    //      assignedTo: assignedTo,
    //      assignedBy: assignedBy,
    //    });
 
    //    createdTasks.push(task);
    // }else{
       // Handle multiple file uploads
       for (let i = 0; i < files.length; i++) {
         const file = files[i];
         const singleFile = file
        // const filePath = file.path;
        
   
         // Create the task document and add it to the array
         const task = new Task({
           files: singleFile,
           createdBy: createdBy,
           //project: project[i], // Assuming project is also sent as an array
           assignedTo: assignedTo, // Assuming assignedTo is also sent as an array
           assignedBy: assignedBy,
         });
   
         createdTasks.push(task);
       }

    // }
     

 // Save the documents to the database
const newlyCreatedTasks= await Task.insertMany(createdTasks)
return NextResponse.json({ message: "Task added successfully", newlyCreatedTasks });

}
catch (error) {
  return NextResponse.json({ message: error.message }, { status: 400 });
}
}

// 27-09-23 Text only without files upload Working code------------------------------------------------------------------
export async function PUT(request) {
  try {
    // get id from request

    const reqBody = await request.json();
   
    const updatedTask = await Task.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
      new: true,
    });
    return NextResponse.json({
      message: "Task Update Successfully",
      data: updatedTask,
    });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}




// export async function POST(request) {
//   try {
//   //  const userId = await validateTokenAndGetUserId(request);
//     const reqBody = await request.json();
//     reqBody.addedBy = userId;
//     const car = await Car.create(reqBody);
//     return NextResponse.json({ message: "Task added successfully", car });
//   } catch (error) {
//     return NextResponse.json({ message: error.message }, { status: 400 });
//   }
// }


// // Set up multer storage and upload
// const storage = multer.diskStorage({
//     destination: function (req, file, cb) {
//       cb(null, path.join(path.dirname(__dirname), "../../../../public/uploads"));
//     },
//     filename: function (req, file, cb) {
//       const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
//       cb(
//         null,
//         file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname)
//       );
//     },
//   })
// const upload = multer({ storage: storage });

// const uploadMiddleware = (req, res) => {
//   return new Promise((resolve, reject) => {
//     upload.array('files')(req, res, (error) => {
//       if (error) {
//         return reject(error);
//       }
//       resolve();
//     });
//   });
// };

// export default async function handler(req, res) {
//   if (req.method !== 'POST') {
//     return res.status(405).end();
//   }

//   try {
//     await uploadMiddleware(req, res);
    
//     // Access the uploaded files via req.files array
//     const files = req.files;
//     req.body.assignedBy = "65031e8cee68fb9b46ace20c"
//      req.body.assignedTo = "65031ed9ee68fb9b46ace21a"
      
//     const { project, createdBy, assignedBy, assignedTo } = req.body;

//     // ... rest of your logic

//     // Save the documents to the database
//     const newlyCreatedTasks = await Task.insertMany(createdTasks);
//     res.status(200).json({
//       success: true,
//       message: "Task Created successfully",
//       data: newlyCreatedTasks
//     });
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       message: error.message,
//     });
//   }
// }

// //Create task with images upload and form data
// const storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//     cb(null, path.join(path.dirname(__dirname), "../../../../public/uploads"));
//   },
//   filename: function (req, file, cb) {
//     const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
//     cb(
//       null,
//       file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname)
//     );
//   },
// })

// const upload = multer({ storage: storage })

//  //  `we iterate over the "files" array and create a task document for each file. We assume that the "project", "assignedTo", and "assignedBy" fields are also sent as arrays corresponding to each "file".Inside the loop, we create a" new task document" using the appropriate values from the arrays and the current file. We then push the created task into the createdTasks array.Finally, we use Task.insertMany to save all the created tasks to the database at once.`

// export async  function POST(request, ) {

//   try {
    
//     // Access the uploaded files via req.files array
//     const files = req.files;
//    //const {assignedBy, assignedTo} = req.body
//    req.assignedBy = "65031e8cee68fb9b46ace20c"
//    req.assignedTo = "65031ed9ee68fb9b46ace21a"
  
//     // Create an array to store the created tasks
//     const createdTasks = [];
//         // Handle single file upload
//         if (files.length === 1 || undefined) {
//           const file = files;
//           const fileName = file.filename;
//           const filePath = file.path;
         
    
//           const task = new Task({
//             fileName: fileName,
//             filePath: filePath,
       
//           //  createdBy: createdBy,
//          //   project: project,
//             assignedTo: assignedTo,
//             assignedBy: assignedBy,
//           });
    
//           createdTasks.push(task);
//         }else{
//           // Handle multiple file uploads
//           for (let i = 0; i < files.length; i++) {
//             const file = files[i];
//             const fileName = file.filename;
//             const filePath = file.path;
           
      
//             // Create the task document and add it to the array
//             const task = new Task({
//               fileName: fileName,
//               filePath: filePath,
//              // createdBy: createdBy[i],
//             //  project: project[i], // Assuming project is also sent as an array
//               assignedTo: assignedTo[i], // Assuming assignedTo is also sent as an array
//               assignedBy: assignedBy[i],
//             });
      
//             createdTasks.push(task);
//           }

//         }


//     // Save the documents to the database
//   const newlyCreatedTasks= await Task.insertMany(createdTasks)
//     res.send({
//       success: true,
//       message: "Task Created successfully",
//       data:newlyCreatedTasks
//     });
//   } catch (error) {
//     res.send({
//       success: false,
//       message: error.message,
//     });

// }


  
  
// }
//    router.post("/create-task", upload.array("files"), async (req, res) => {
  
 
// });



// router.put("/update-task", upload.single("file"), async (req, res) => {

//   if(req.file){
//     const uploads= req.file
//   const candidateName = req.body.candidateName;
//   const candidateBranch = req.body.candidateBranch;
//   const candidateLastCompany = req.body.candidateLastCompany;
//   const candidateEmail = req.body.candidateEmail;
//   const candidatePhone = req.body.candidatePhone;
//   const candidateAlternatePhone = req.body.candidateAlternatePhone;
//   const  interviewDate = req.body.interviewDate;
//   const candidateCity = req.body.candidateCity;
//   const clientName = req.body.clientName;
//   const clientIndustry = req.body.clientIndustry;
//   const interviewStatus = req.body.interviewStatus;
//   const experienceInSales = req.body.experienceInSales;
//   const totalExperience = req.body.totalExperience;
//   const currentCtc = req.body.currentCtc;
//   const expectedCtc = req.body.expectedCtc;
//   const remarks = req.body.remarks;
//   const taskStatus = req.body.taskStatus;
//   const createdBy = req.body.createdBy;
//   const project = req.body.project;
//   const assignedTo = req.body.assignedTo;
//   const assignedBy = req.body.assignedBy;
//   fullData = {
//     uploads,
//     candidateName,
//     candidatePhone,
//     candidateBranch,
//     candidateEmail,
//     candidateLastCompany,
//     candidateAlternatePhone,
//      interviewDate,
//     candidateCity,
//     clientName,
//     clientIndustry,
//     interviewStatus,
//     experienceInSales,
//     totalExperience,
//     currentCtc,
//     expectedCtc,
//     remarks,
//     taskStatus,
//     createdBy,
//     project,
//     assignedTo,
//     assignedBy,
//   };


//     try {
//      const response= await Task.findByIdAndUpdate(req.body._id, fullData);
//       res.send({
//         success: true,
//         message: "Task updated successfully",
//         data: response
        
//       });
//     } catch (error) {
//       res.send({
//         success: false,
//         message: error.message,
//       });
//     }
//   // }

//   }else{
//     try {
//       const response= await Task.findByIdAndUpdate(req.body._id, req.body);
//        res.send({
//          success: true,
//          message: "Task updated successfully",
//          data: response
         
//        });
//      } catch (error) {
//        res.send({
//          success: false,
//          message: error.message,
//        });
//      }


//   }
  
// });

// // API route to update data From CSV
// router.put('/update-task-from-csv', async (req, res) => {
//   console.log(req.body);
//   try {
//     const parsedData = req.body.parsedData;

//     // Update the database records based on the parsed data
//     for (const row of parsedData) {
//       const candidateName = row[0];
//       const candidateEmail = row[1];
//       //const address = row[2];
//       console.log('For Loop:', candidateName, candidateEmail); // Debugging line

//     const updatedCandidate =   await Task.findOneAndUpdate(
//         { candidateName: candidateName.trim()},
//         { candidateEmail: candidateEmail.trim()},
//         { new: true }
//       );
//       console.log('Updated Candidate:', updatedCandidate); // Debugging line

//     }

//     res.json({ message: 'Database updated successfully.' });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ message: 'An error occurred while updating the database.' });
//   }
// });


// // get all tasks
// // router.post("/get-all-tasks", authMiddleware, async (req, res) => {

// //   const projectIDFromAxios = req.body.project;
// //   try {
// //     Object.keys(req.body).forEach((key) => {
// //       if (req.body[key] === "all") {
// //         delete req.body[key];
// //       }
// //     });
// //     delete req.body["userId"];
// //     // const tasks = await Task.find(req.body || {})
// //     const tasks = await Task.find({
// //       project: projectIDFromAxios,                    // get the task basedon task ID

// //       } || {})   
// //       .populate("assignedTo")
// //       .populate("assignedBy")
// //       .populate("project")
// //       .populate("clientName")
// //       .populate("clientIndustry")
// //       .sort({ createdAt: -1 });
// //     res.send({
// //       success: true,
// //       message: "Tasks fetched successfully",
// //       data: tasks,
// //     });
// //   } catch (error) {
// //     res.send({
// //       success: false,
// //       message: error.message,
// //     });
// //   }
// // });


// router.post("/get-all-tasks-by-userid", authMiddleware, async (req, res) => {

//   const id =req.body.assignedTo 
 
//   try {
   
//     const tasks = await Task.find({assignedTo: id})   
//       .populate("assignedTo")
//       .populate("assignedBy")
//       //.populate("project")
//       .populate("clientName")
//       .populate("clientIndustry")
//       .sort({ createdAt: -1 });
//     res.send({
//       success: true,
//       message: "Tasks fetched successfully",
//       data: tasks,
//     });
//   } catch (error) {
//     res.send({
//       success: false,
//       message: error.message,
//     });
//   }
// });


// router.post("/get-all-tasks", authMiddleware, async (req, res) => {

//   const id =req.body.assignedTo 
 
//   try {
   
//     const tasks = await Task.find({})   
//       .populate("assignedTo")
//       .populate("assignedBy")
//       //.populate("project")
//       .populate("clientName")
//       .populate("clientIndustry")
//       .sort({ createdAt: -1 });
//     res.send({
//       success: true,
//       message: "Tasks fetched successfully",
//       data: tasks,
//     });
//   } catch (error) {
//     res.send({
//       success: false,
//       message: error.message,
//     });
//   }
// });



// // delete task
// router.post("/delete-task", authMiddleware, async (req, res) => {
//   try {
//     const recordId = req.body._id
//     const response = await Task.findByIdAndDelete(recordId);
//     res.send({
//       success: true,
//       message: "Task deleted successfully",
//       data: response,
//     });
//   } catch (error) {
//     res.send({
//       success: false,
//       message: error.message,
//     });
//   }
// });




// // Clodinary file upload
// router.post(
//   "/upload-image",
//   authMiddleware,
//   multer({ storage: storage }).single("file"),
//   async (req, res) => {
//     try {
//       const result = await cloudinary.uploader.upload(req.file.path, {
//         folder: "tasks",
//       });
//       const imageURL = result.secure_url;

//       await Task.findOneAndUpdate(
//         { _id: req.body.taskId },
//         {
//           $push: {
//             attachments: imageURL,
//           },
//         }
//       );

//       res.send({
//         success: true,
//         message: "Image uploaded successfully",
//         data: imageURL,
//       });
//     } catch (error) {
//       res.send({
//         success: false,
//         message: error.message,
//       });
//     }
//   }
// );

// module.exports = router;
