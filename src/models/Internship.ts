import mongoose from "mongoose";
import User from './User'
import Department from './Department'

/* registers the referenced model with Mongoose: TypeScript drops an import
   whose binding is never used, and `.populate()` would then fail */
void User;
void Department;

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
      /* what the joining letter prints as the monthly stipend; blank means
         fall back to the user's earnings total */
      stipend:{
        type: String,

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
  
