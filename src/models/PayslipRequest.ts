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




/*
 * Indexes for the queries this collection actually serves.
 *
 * Every one of these filters was a collection scan: nothing but `_id` was
 * indexed, so listing an employee's requests, and counting the pending queue,
 * read the whole collection. That is invisible at a few dozen
 * documents and is the first thing to hurt as the collection grows — and it
 * burns database CPU, which slows every other query with it.
 *
 * Each is COMPOUND in filter-then-sort order, so one index serves both the
 * `find` and the `sort` and Mongo never has to sort in memory.
 */
/** an employee's own requests, newest first */
payslipRequestSchema.index({ requestedBy: 1, createdAt: -1 });
/** the admin queue and the sidebar badge's status filter */
payslipRequestSchema.index({ status: 1, updatedAt: -1 });

const PayslipRequest = mongoose.models.PayslipRequest || mongoose.model("PayslipRequest", payslipRequestSchema);
export default PayslipRequest;