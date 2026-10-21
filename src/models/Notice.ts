import mongoose from "mongoose";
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
    /* `departments` and `clients` were each declared twice in this object. JavaScript
       keeps the last one, so the ObjectId refs below are the schema that has always
       run; the dead `[{ type: String, default: "true" }]` pair is removed. */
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