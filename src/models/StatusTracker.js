const mongoose = require("mongoose");

const statusTrackerSchema = new mongoose.Schema(
  {
    task:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'Task',  // This is called linking the another model acts as a foreign key for  joining the table
    },
    previousStatus:{
      type: String,
    },
    currentStatus:{
      type: String,
    },
    remarks:{
      type: String,
    },
    updatedBy:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
    }, 
 
          
  },
  { timestamps: true }
);


const StatusTracker = mongoose.models.StatusTracker || mongoose.model("StatusTracker", statusTrackerSchema);
export default StatusTracker;





