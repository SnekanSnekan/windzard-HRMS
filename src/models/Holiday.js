const mongoose = require("mongoose");

const holidaySchema = new mongoose.Schema(
  {
    date:{
      type: String,
      
    },

  reason:{
      type: String,
      
    },

  user:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
    },   
 
      
  },
  { timestamps: true }
);



const Holiday = mongoose.models.Holiday || mongoose.model("Holiday", holidaySchema);
export default Holiday;


