const mongoose = require("mongoose");
const noticeSchema = new mongoose.Schema(
  {
    files:[{ 
      type: String,
      default: "required",
  
    }],
    name: {
      type: String,
     
    },
  description: {
      type: String,
     
    },
    
  reason: {
      type: String,
     
    },
    departments: [
      {
        type: String,
        default: "true",
      },
    ],
    clients: [
      {
        type: String,
        default: "true",
      },
    ],

      departments:[{
        type:mongoose.Schema.Types.ObjectId,
        ref:'Department',  // This is called linking the another model acts as a foreign key for  joining the table
      }] ,     
    clients: [{
      type:mongoose.Schema.Types.ObjectId,
      ref:'Client',  // This is called linking the another model acts as a foreign key for  joining the table
    }],
  },
  { timestamps: true }
);


const Notice = mongoose.models.Notice || mongoose.model("Notice", noticeSchema);
export default Notice;