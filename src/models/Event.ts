import mongoose from "mongoose";
import Department from "./Department";
import Client from "./Client";

/* registers the referenced model with Mongoose: TypeScript drops an import
   whose binding is never used, and `.populate()` would then fail */
void Department;
void Client;

const eventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
    },
    description: {
      type: String,
    },
    eventDate: {
      type: Date, // Change type to Date if you want to store dates
    },
    reason: {
      type: String,
    },
    files: [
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



    const Event = mongoose.models.Event || mongoose.model("Event", eventSchema);
    export default Event;