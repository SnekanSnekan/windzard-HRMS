import mongoose from "mongoose";
import User from "./User"

/* registers the referenced model with Mongoose: TypeScript drops an import
   whose binding is never used, and `.populate()` would then fail */
void User;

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
   
      /* what the offer letter prints as the monthly salary; blank means fall
         back to the user's earnings total */
      salary:{
        type: String,

      },

      reason:{
        type: String,
        
      },

      
  },
  { timestamps: true }
);



    const EmployeeLetter = mongoose.models.EmployeeLetter || mongoose.model("EmployeeLetter", employeeLetterSchema);
    export default EmployeeLetter;