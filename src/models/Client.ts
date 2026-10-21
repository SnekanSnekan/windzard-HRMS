import mongoose from "mongoose";
import State from "./State";
import City from "./City";

/* registers the referenced model with Mongoose: TypeScript drops an import
   whose binding is never used, and `.populate()` would then fail */
void State;
void City;

const clientSchema = new mongoose.Schema(

  {
    clientName: {
        type: String,
       // required: true,
      },
    clientIndustry: {
        type: String,
        //required: true,
      },
      address1: {
        type: String,
       
      },
      address2: {
        type: String,
       // required: false,
      },
      pincode: {
        type: String,
       
      },
      mobile: {
        type: String,
       
      },
      email: {
        type: String,
       
      },
      state: {
        type: mongoose.Schema.Types.ObjectId, 
        ref: "State", // It was refrencing the "Users collection" based on the 'Users ID'
       // required:true,
        default: null, // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
        required: false,
       
      },
      city: {
        type: mongoose.Schema.Types.ObjectId, 
        ref: "City", // It was refrencing the "Users collection" based on the 'Users ID'
       // required:true,
        default: null, // if we defined as null datatype for ObjectId referencing columns  we dont have to fill it while creating it was null by default so no error
       required: false,
       
      },
  
  },
  { timestamps: true }
);

const Client = mongoose.models.Client || mongoose.model("Client", clientSchema);
export default Client;

