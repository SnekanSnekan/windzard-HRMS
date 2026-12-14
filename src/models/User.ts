import mongoose from "mongoose";
const { Schema } = mongoose;

const userSchema = new Schema({
  
    /*
     * "employer" means admin (isAdminType in src/server/auth/session.ts).
     *
     * This defaulted to "employer" with `required` commented out, so ANY
     * User.create() that omitted the field produced an administrator —
     * blueprint D9 and §8.2 both flag it. The default is now the least
     * privileged role, and the enum rejects anything unexpected rather than
     * storing it and letting isAdminType decide later.
     *
     * Existing documents are unaffected: a Mongoose default applies only on
     * creation, and every stored record already carries a literal value.
     */
    userType: {
      type: String,
      required: true,
      enum: ["employer", "employee"],
      default: "employee",
    },
    userCode: {
      type: String,
      required: true,
      unique: true,
      default: "EMP",
    },
    titles: {
      type: String,
      default:"mr"
    },
    firstName: {
      type: String,
     // required: true,
    },
    lastName: {
      type: String,

    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    workEmail: {
      type: String,
      unique: true,  // Add this line to avoid duplicate email error
      sparse: true,  // Add this line to avoid duplicate email error
      trim: true,
    },
    mobileNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    altMobileNumber: {
      type: String,
      sparse: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      trim: true,
 
    },

    department: {
      type:mongoose.Schema.Types.ObjectId,
      ref:'Department',  // This is called linking the another model acts as a foreign key for  joining the table
   
    },
    designation:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'Designation',  // This is called linking the another model acts as a foreign key for  joining the table
    },   
   
    isAdmin: {
      type: Boolean,
      required: true,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    role: {
      type: String,
      default: 'employee'
    },
    /*
     * RBAC role assignments (src/models/Role.ts). Effective permissions are the
     * union of these roles. Written by the RBAC migration and, later, only by
     * the user-roles API. Empty on a record created before the migration ran;
     * the resolver then falls back to the system role for `userType`.
     */
    roleIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Role" }],
      default: undefined,
    },
    /** Optimistic concurrency for role assignments (rule R14). */
    rolesRevision: {
      type: Number,
      default: 1,
    },
    address:{
      type: String,

    },
    company:{
      type: String,
 
    },
    branch:{
      type: String,

    },
    shift:{
      type: String,
    },
    grossSalaryPerMonth:{
      type: String,
    },
    grossCtc:{
      type: String,
    },
    joinedDate:{
      type: Date,
    },
    relievedDate:{
      type: String,
      default: "nil"
    },
   relievedReason:{
      type: String,
      default: "nil"
    },
   workLocation: {
    type:mongoose.Schema.Types.ObjectId,
    ref: 'City',
  },
   jobType:{
      type: String,
      default: "nil"
    },
   workingShift:{
      type: String,
      default: "nil"
    },
   workingFor:{
      type: String,
      default: "nil"
    },

    activeStatus:{
      type: String,
      default:true

    },

    //Bank  Details---------------------------------------------------

    bankName:{
      type: String,
    },
    accountHolderName:{
      type: String,
    },
    accountNumber:{
      type: String,
    },
    ifscCode:{
      type: String,
    },
    bankBranch:{
      type: String,
    },
    upiNumber:{
      type: String,
    },

    // Employee Details---------------------------------------------------
    esiNumber:{
      type: String,
    },
    pfNumber:{
      type: String,
    },
    esiPercentage:{
      type: String,
      
    },
    pfPercentage:{
      type: String,
      
    },
    tdsPercentage:{
      type: String,
      
    },
    lopPerDay:{
      type: Number,
       default:0 
      
    },
//  Education Details---------------------------------------------------

    education:{
      type: [],
    
    },

//  Prev Employment Details---------------------------------------------------

    empExpDetails:{
      type: String,
    
    },
   exEmployement:{
      type: [],
    
    },
    employementExp:{
      type: String,
    
    },
  

// Personal Details-----------------------------------------------------------

    dob:{
      type: Date,
    },
    age:{
      type: String,
    },
    bloodGroup:{
      type: String,
    },

    fatherName:{
      type: String,
    },
    motherName:{
      type: String,
    },
    religion:{
      type: String,
    },
    gender:{
      type: String,
    },
    maritalStatus:{
      type: String,
    },
    spouseName:{
      type: String,
    },
    aadhar:{
      type: String,
    },
    panNumber:{
      type: String,
    },
    residentLocation:{
      type: String,
    },
    permanenetAddress:{
      type: String,
    },
    documentChecklist:[{
      type: String,
    }],
 
    photo:[{ 
      type: String,
    }],

     //Earning Per Month------------------------------------------------------------------------------------------

     basicSalary:{
       type: String,
       
     },
     hra:{
       type: String,
       
     },
     conveyance:{
       type: String,
       
     },
     telephoneAllowance:{
       type: String,
       
     },
     otherAllowance:{
       type: String,
       
     },
     stipend:{
       type: String,
       
     },
   
 
    signedBy:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
      default:null,
    },   
   
  
  },
  {
    timestamps: true,
  }
);


const User = mongoose.models.User || mongoose.model("User", userSchema, );
export default User;