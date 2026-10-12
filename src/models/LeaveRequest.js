const mongoose = require("mongoose");

const leaveRequestSchema = new mongoose.Schema(
  {
    requestedBy:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
    },   
 

  startDate:{
      type: Date,
      default: null
      
    },

  endDate:{
      type: Date,
      default: null

      
    },

  reason:{
      type: String,
      default: "nil",
      
    },

  approvalStatus:{
      type: String,
      default: "inprocessing",
      
    },
  approvalRemarks:{
      type: String,
      default: "nil",
      
    },

  approvedBy:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
    },   
      
  },
  { timestamps: true }
);

    const LeaveRequest = mongoose.models.LeaveRequest || mongoose.model("LeaveRequest", leaveRequestSchema);
    export default LeaveRequest;

