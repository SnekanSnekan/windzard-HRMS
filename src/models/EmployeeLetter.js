const mongoose = require("mongoose");
import User from "./User"

const employeeLetterSchema = new mongoose.Schema(
  {
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
      }, 
   
    letterType:{
        type: String,
        
      },

      signedBy:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
      }, 

      relievedDate:{
        type: Date,
        
      },
   
      reason:{
        type: String,
        
      },

      
  },
  { timestamps: true }
);



    const EmployeeLetter = mongoose.models.EmployeeLetter || mongoose.model("EmployeeLetter", employeeLetterSchema);
    export default EmployeeLetter;