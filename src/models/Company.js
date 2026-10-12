const mongoose = require("mongoose");

const companySchema = new mongoose.Schema(
  {
    clientName: {
        type: String,
      //  required: true,
      },
    clientIndustry: {
        type: String,
      //  required: true,
      },
      address1: {
        type: String,
       
      },
      address2: {
        type: String,
      //  required: false,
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
        type: String,
       
      },
      city: {
        type: String,
       
      },
    
  },
  {
    timestamps: true,
  }
);

const Company = mongoose.models.Company || mongoose.model("Company", companySchema);
export default Company;