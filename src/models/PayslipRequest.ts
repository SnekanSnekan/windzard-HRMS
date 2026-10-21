import mongoose from "mongoose";
import Payslip from './Payslip'
import User from './User'

/* registers the referenced model with Mongoose: TypeScript drops an import
   whose binding is never used, and `.populate()` would then fail */
void Payslip;
void User;

const payslipRequestSchema = new mongoose.Schema(
  {
    requestedBy:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
      },   
   

      payslipPeriod:{
        type: Date,
        default: null
        
      },

     status:{
        type: String,
        default: "inprocessing",
        
      },
    remarks:{
        type: String,
        default: "nil",
        
      },

      approvedBy:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
        default:null,
      },   
   
    payslip:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'Payslip',  // This is called linking the another model acts as a foreign key for  joining the table
        default:null,
      },   
   
  
  },
  { timestamps: true }
);



const PayslipRequest = mongoose.models.PayslipRequest || mongoose.model("PayslipRequest", payslipRequestSchema);
export default PayslipRequest;