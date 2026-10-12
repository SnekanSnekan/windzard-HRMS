const mongoose = require("mongoose");

const adminTaskSchema = new mongoose.Schema(
  {
    fileName:{ 
        type: String,
        default: "",
  
      },
      filePath:{
        type: String,
        default: "",
      },
      candidateName:{
        type:String,
        default: "nil",
      },
      candidateBranch:{
        type:String,
        default: "nil",
      },
      candidateLastCompany:{
        type:String,
        default: "nil",
      },
      candidateEmail:{
        type:String,
        default: "nil",
      },
      candidatePhone:{
        type:String,
        default: "nil",
      },
      candidateAlternatePhone:{
          type:String,
          default: "nil",
        },
         interviewDate:{
          type:Date,
          default: null  // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
          
        },
        candidateCity:{
          type:String,
          default: "nil",
        },
        candidateState:{
          type:String,
          default: "nil",
        },
        clientName:{
          type:mongoose.Schema.Types.ObjectId, 
          ref:'clients',
          default: null,  // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
        },
        clientIndustry:{
         type:mongoose.Schema.Types.ObjectId, 
         ref:'clients',
        default: null,   // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
        },
        interviewStatus:{
          type:String,
          default: "nil",
        },
        experienceInSales:{
          type:String,
          default: "nil",
        },
        totalExperience:{
          type:String,
          default: "nil",
        },
        currentCtc:{
          type:String,
          default: "nil",
        },
        expectedCtc:{
          type:String,
          default: "nil",
        },
        remarks:{
          type:String,
          default: "nil",
        }, 
        
        projectStatus: {
          type: String,
         // required: true,
          default: "pending",
        },
        taskStatus: {
          type: String,
          required: true,
          default: "pending",
        },
        createdBy:{
          type:mongoose.Schema.Types.ObjectId,
          ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
          default: null    // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
        
        },
        project: {
          type: mongoose.Schema.Types.ObjectId, 
          ref: "Project", // It was refrencing the projects collection based on the 'Project ID'
         // required:true,
         default: null   // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
        
        },
        assignedTo: {
          type: mongoose.Schema.Types.ObjectId, 
          ref: "User", // It was refrencing the "Users collection" based on the 'Users ID'
         // required:true,
          default: null // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
         
        },
        assignedBy: {
          type: mongoose.Schema.Types.ObjectId, 
          ref: "User", // It was refrencing the "Users collection" based on the 'Users ID'
         // required:true,
        default: null  // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
        },
        assignedDate: {
          type: Date,
          default: Date.now,
        
          },
  
  
  },
  { timestamps: true }
);

const Admintask = mongoose.models.Admintask || mongoose.model("Admintask", adminTaskSchema);
export default Admintask;