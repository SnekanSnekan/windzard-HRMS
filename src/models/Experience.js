const mongoose = require("mongoose");

const experienceSchema = new mongoose.Schema(
  {
    name: {
        type: String,
       
      },
    description: {
        type: String,
       
      },
          
  },
  { timestamps: true }
);



const Experience = mongoose.models.Experience || mongoose.model("Experience", experienceSchema);
export default Experience;


