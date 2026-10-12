const mongoose = require("mongoose");


const stateSchema = new mongoose.Schema(
  {
    name: {
        type: String,
        // required: true,
        trim: true
    },
  },
  { timestamps: true }
);




const State = mongoose.models.State || mongoose.model("State", stateSchema);
    export default State;