import mongoose from "mongoose";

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

/*
 * Indexes for the queries this collection actually serves.
 *
 * Every one of these filters was a collection scan: nothing but `_id` was
 * indexed, so listing an employee's own requests — and counting the pending
 * queue behind the sidebar badge — read the whole collection. That is
 * invisible at a few dozen documents and is the first thing to hurt as the
 * collection grows, and it burns database CPU, which slows every other query
 * with it.
 *
 * Both are COMPOUND in filter-then-sort order, so one index serves the `find`
 * and the `sort` together and Mongo never sorts in memory.
 */
/** an employee's own requests, newest first (ownerFilter + defaultSort) */
leaveRequestSchema.index({ requestedBy: 1, createdAt: -1 });
/** the admin queue, and the badge's `status=` filter, newest change first */
leaveRequestSchema.index({ approvalStatus: 1, updatedAt: -1 });

    const LeaveRequest = mongoose.models.LeaveRequest || mongoose.model("LeaveRequest", leaveRequestSchema);
    export default LeaveRequest;

