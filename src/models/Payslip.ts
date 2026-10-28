import mongoose from "mongoose";

const payslipSchema = new mongoose.Schema(
  {
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
      }, 
    payslipDateAndTime:{
        type:Date,
        
      },    
      lossOfPay:{
        type: String,
        
      },
      lossOfPayDays:{
        type: String,
        
      },
    pf:{
        type: String,
        
      },
    esi:{
        type: String,
        
      },
    tds:{
        type: String,
        
      },
  
    otherDeductions:{
        type: String,
        
      },
    totalEarnings:{
        type: String,
        
      },
    totalDeductions:{
        type: String,
        
      },     
    netEarnings:{
        type: String,
        
      },
    status:{
        type: String,

      },

    /*
     * The employee's details AS THEY STOOD when this payslip was made.
     *
     * Everything below used to be read live from the populated `user`, which
     * meant two things: the form could only show them (nothing could be typed,
     * because `strict: true` dropped any key not declared here), and a payslip
     * silently changed whenever HR later edited the employee — a payslip for
     * March would start showing a June bank account.
     *
     * Storing them makes the document a snapshot, which is what a payslip is.
     * Every field is optional: payslips created before this change simply do
     * not have them, and the form and the print template both fall back to the
     * employee record, so nothing needs migrating.
     *
     * Strings throughout, matching the rest of this model and the legacy
     * documents — the amounts have always been stored as text ("12,000").
     */

    /* basic details */
    titles: { type: String },
    firstName: { type: String },
    lastName: { type: String },
    email: { type: String },
    mobileNumber: { type: String },
    altMobileNumber: { type: String },
    location: { type: String },
    role: { type: String },
    joinedDate: { type: String },
    relievedDate: { type: String },
    relievedReason: { type: String },
    shift: { type: String },

    /* bank and professional details */
    bankName: { type: String },
    accountHolderName: { type: String },
    accountNumber: { type: String },
    ifscCode: { type: String },
    esiNumber: { type: String },
    pfNumber: { type: String },
    aadhar: { type: String },
    panNumber: { type: String },
    esiPercentage: { type: String },
    pfPercentage: { type: String },
    tdsPercentage: { type: String },
    lopPerDay: { type: String },

    /*
     * Earnings.
     *
     * These are the fields behind ledger #12: the print template has always
     * read `payslip.basics`, `payslip.hra`, `payslip.conveyance`,
     * `payslip.telephone` and `payslip.otherAllowance`, none of which existed
     * on this schema — so the earnings column printed as a bare "₹" on every
     * payslip. The form's own names are kept (`basicSalary`,
     * `telephoneAllowance`) and the template maps to them, rather than renaming
     * what the form and the User document already call these.
     */
    basicSalary: { type: String },
    hra: { type: String },
    conveyance: { type: String },
    telephoneAllowance: { type: String },
    otherAllowance: { type: String },
    stipend: { type: String },
  },
  { timestamps: true }
);
  


/*
 * Indexes for the queries this collection actually serves.
 *
 * Every one of these filters was a collection scan: nothing but `_id` was
 * indexed, so listing one employee's payslips read every payslip in the
 * database. That is invisible at a few dozen
 * documents and is the first thing to hurt as the collection grows — and it
 * burns database CPU, which slows every other query with it.
 *
 * Each is COMPOUND in filter-then-sort order, so one index serves both the
 * `find` and the `sort` and Mongo never has to sort in memory.
 */
/** one employee's payslips, newest first */
payslipSchema.index({ user: 1, createdAt: -1 });

const Payslip = mongoose.models.Payslip || mongoose.model("Payslip", payslipSchema);
export default Payslip;
