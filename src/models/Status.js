const mongoose = require("mongoose");

const statusSchema = new mongoose.Schema(
  {
    name: {
        type: String,
        required: true,
        trim:true
       
      },
      slug: {
        type: String,
        required: true,
        trim:true
      },
      
      department:{
        type: String
      },
    description: {
        type: String,
        trim:true
       
      },
   
          
  },
  { timestamps: true }
);


const Status = mongoose.models.Status || mongoose.model("Status", statusSchema);
export default Status;





