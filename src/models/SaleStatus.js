const mongoose = require("mongoose");

const saleStatusSchema = new mongoose.Schema(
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
      
    description: {
        type: String,
        trim:true
       
      },
   
          
  },
  { timestamps: true }
);


    const SaleStatus = mongoose.models.SaleStatus || mongoose.model("SaleStatus", saleStatusSchema);
    export default SaleStatus;



