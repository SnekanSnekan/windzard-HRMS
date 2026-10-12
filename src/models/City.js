const mongoose = require("mongoose");
import State from "./State";


const citySchema = new mongoose.Schema(
  {
    name: {
        type: String,
        // required: true,
        trim: true
    },
    state:{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'State',  // This is called linking the another model acts as a foreign key for  joining the table
        required: false,
    }
  },
  { timestamps: true }
);

const City = mongoose.models.City || mongoose.model("City", citySchema);
export default City;

