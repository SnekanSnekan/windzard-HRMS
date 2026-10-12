const mongoose = require("mongoose");
import User from './User'
import Department from './Department'

const internshipSchema = new mongoose.Schema(
  {
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
      }, 

      workingFor:{
        type: String,
      },
   
      internshipLetterType:{
        type: String,
        
      },
      institutionName:{
        type: String,
        
      },
      registerNumber:{
        type: String,
        
      },
      completionDate:{
        type: Date,
        default: null
        
      },
      department:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'Department',
        
      },
      remarks:{
        type: String,
        default: null
        
      },

      signedBy:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',  // This is called linking the another model acts as a foreign key for joining the table
      }
  },
  { timestamps: true }
);



    const Internship = mongoose.models.Internship || mongoose.model("Internship", internshipSchema);
    export default Internship;
  
