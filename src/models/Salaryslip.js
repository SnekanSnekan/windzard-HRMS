const mongoose = require("mongoose");

const salaryslipSchema = new mongoose.Schema(
  {
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'users',  // This is called linking the another model acts as a foreign key for  joining the table
      }, 
    payslipDateAndTime:{
        type:Date,
        
      },    
    lossOfPayDays:{
        type: String,
        
      },
    basics:{
        type: String,
        
      },
    hra:{
        type: String,
        
      },
    conveyance:{
        type: String,
        
      },
    telephone:{
        type: String,
        
      },
      
    otherAllowance:{
        type: String,
        
      },
      stipend:{
        type: String,
        
      },

    lossOfPay:{
        type: String,
        
      },
    pf:{
        type: String,
        
      },
    esi:{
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


  
const Salaryslip = mongoose.models.Salaryslip || mongoose.model("Salaryslip", salaryslipSchema);
export default Salaryslip;