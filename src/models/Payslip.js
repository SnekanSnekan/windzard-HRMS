const mongoose = require("mongoose");

const payslipSchema = new mongoose.Schema(
  {
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',  // This is called linking the another model acts as a foreign key for  joining the table
      }, 
    payslipDateAndTime:{
        type:Date,
        
      },    
      lossOfPay:{
        type: String,
        
      },
      lossOfPayDays:{
        type: String,
        
      },
    pf:{
        type: String,
        
      },
    esi:{
        type: String,
        
      },
    tds:{
        type: String,
        
      },
  
    otherDeductions:{
        type: String,
        
      },
    totalEarnings:{
        type: String,
        
      },
    totalDeductions:{
        type: String,
        
      },     
    netEarnings:{
        type: String,
        
      },
    status:{
        type: String,
        
      },
      
      
  },
  { timestamps: true }
);
  

const Payslip = mongoose.models.Payslip || mongoose.model("Payslip", payslipSchema);
export default Payslip;
