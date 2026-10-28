import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    files:{ 
    type: String,
    default: "Nil",

  },

  manualTask:{
    type:String,
    required:false
  },

  candidateName:{
    type:String,
    default: "Nil",
  },
  
  dob:{
    type:String,
    default: "Nil",
  },
  
  candidateBranch:{
    type:String,
    default: "Nil",
  },
  candidateLastCompany:{
    type:String,
    default: "Nil",
  },
  candidateEmail:{
    type:String,
    default: "Nil",
  },
  candidatePhone:{
    type:String,
    default: "Nil",
  },
  candidateAlternatePhone:{
      type:String,
      default: "Nil",
    },
     interviewDate:{
      type:Date,
      default: null  // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
      
    },
    candidateLocation:{
      type: String,
      default: "Nil",
    },
    candidateState:{
      type:String,
      default: "Nil",
    },
    sourcedFrom:{
      type:String,
      default: "Nil",
    },
    sourcedFromOthers:{
      type:String,
      default: "Nil",
    },
    // client:{
    //   type:String,
    //   default: "Nil", 
    // },
    client:{
     type:mongoose.Schema.Types.ObjectId, 
     ref:'Client',
    default: null,   // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
    },
   
    experienceIn:{
      type:mongoose.Schema.Types.ObjectId, 
     ref:'Experience',
    default: null,
    },
    // experienceIn:{
    //   type:String,
    //   default: "Nil",
    // },
    totalYearsOfExp:{
      type:String,
      default: "Nil",
    },
    currentCtc:{
      type:String,
      default: "Nil",
    },
    expectedCtc:{
      type:String,
      default: "Nil",
    },
    remarks:{
      type:String,
      default: "Nil",
    }, 
    
    workingStatus:{
      type:String,
      default: "Nil",
    }, 
    
    CurrentOrganisation:{
      type:String,
     
    }, 
    
 

    scheduledForDiffCompany: {
      type: String,
  
    },


    // Status of the task
    taskStatus: {
      type: String,
      required: true,
      default: "pending",
    },
  
    statusFollowUpDate: {
      type: String,
      default: "Nil",
    },
    statusecondFollowUpDate: {
      type: String,
      default: "Nil",
    },
    statusLastFollowUpDate: {
      type: String,
      default: "Nil",
    },
    statusCurrentCtc: {
       type: String,
       default: "Nil",
       },
    statusExpectedCtc: {
      type: String,
      default: "Nil",
      },        
    statusCity: {
       type: String,
       default: "Nil",
       },
    statusState: {
       type: String,
       default: "Nil",
       },        
    statusExceededAge: {
      type: String,
      default: "Nil",
       }, 

   // Interview Scheduled       
    statusInterviewLocation: {
      type: String,
      default: "Nil",
      },        
    statusInterviewDate: {
      type: String,
      default: "Nil",
      },        
    statusInterviewBranch: {
       type: String,
       default: "Nil",
        },        
    statusCompanyFor: {
      type: String,
      default: "Nil",
       },        
    statusCibilScore: {
       type: String,
       default: "Nil",
        },        
    statusEmployeeCode: {
      type: String,
      default: "Nil",
       },        
    /* `statusCompanyFor` was declared twice, identically; the one above is kept */
    statusScheduledForDiffCompany : {
      type: String,
      default: "Nil",
       }, 
       statusJoinedOrganisation:{
        type:String,
        default: "Nil",
      }, 
       statusOrganisationNeedToSpecify:{
        type:String,
        default: "Nil",
      }, 
             

    createdBy:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
      default: null,    // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
      required: false,
    
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", // It was refrencing the "Users collection" based on the 'Users ID'
     // required:true,
      default: null, // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
      required: false,
     
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", // It was refrencing the "Users collection" based on the 'Users ID'
     // required:true,
    default: null,  // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
    required: false,
    },
    assignedDate: {
      type: Date,
      default: Date.now,
    
      },
   },
  {
    timestamps: true,
  }
);


/*
 * Indexes for the queries this collection actually serves.
 *
 * Every one of these filters was a collection scan: nothing but `_id` was
 * indexed, so every task list read every task in the database. That is
 * invisible at a few dozen
 * documents and is the first thing to hurt as the collection grows — and it
 * burns database CPU, which slows every other query with it.
 *
 * Each is COMPOUND in filter-then-sort order, so one index serves both the
 * `find` and the `sort` and Mongo never has to sort in memory.
 */
/** an employee's list: filter by owner, newest first */
taskSchema.index({ assignedTo: 1, createdAt: -1 });
/** the admin list: no owner filter, same sort */
taskSchema.index({ createdAt: -1 });

const Task = mongoose.models.Task || mongoose.model("Task", taskSchema);
export default Task;

