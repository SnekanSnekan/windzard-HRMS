const mongoose = require("mongoose");

const designationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
    //  required: true,
      trim:true
    },
 
    slug: {
      type: String,
      trim:true
    },
 
    description:{
        type: String,
        
      },
      
      
  },
  { timestamps: true }
);


const Designation = mongoose.models.Designation || mongoose.model("Designation", designationSchema);
export default Designation;

