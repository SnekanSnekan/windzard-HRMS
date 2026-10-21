import mongoose from "mongoose";
import Client from './Client';
import SalesStatus from './SaleStatus';
import User from './User';

/* registers the referenced model with Mongoose: TypeScript drops an import
   whose binding is never used, and `.populate()` would then fail */
void Client;
void SalesStatus;
void User;

const saletaskSchema = new mongoose.Schema(
  {
    
  date: {
        type: Date,
        required: false,
      
      },
  remarks: {
        type: String,
        required: false,
      
      },

    files:[{ 
      type: String,
      default: "true",
      required: false,
  
    }],

    assignedBy: {
      type:mongoose.Schema.Types.ObjectId,
      ref:'User',  
      required: false,
    },
    assignedTo: {
      type:mongoose.Schema.Types.ObjectId,
      ref:'User', 
      required: false, 
    },

    salesStatus: {
      type:mongoose.Schema.Types.ObjectId,
      ref:'SaleStatus',
      required: false,  
    }, 

    client:{
      type:mongoose.Schema.Types.ObjectId,
      ref:'Client', 
      required: false, 
    },    
     
  },
  { timestamps: true }
  
  );


    const SaleTask = mongoose.models.SaleTask || mongoose.model("SaleTask", saletaskSchema);
    export default SaleTask;


