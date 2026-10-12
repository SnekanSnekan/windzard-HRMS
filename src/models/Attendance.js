const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema(
  {
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
       // required: true,
      },

   // user:[],

      date:{
        type:Date,  
      // required: true,
      },
      officeIn:{
        type: String,
       // required: true,
      },
      officeOut:{
        type: String,
        default: null 
      },
      lunchIn:{
        type: String,
        default: null 
      },
      lunchOut:{
        type: String,
          default: null 
      },
      breakIn:{
          type: String,
           default: null 
        },
      breakOut:{
          type: String,
          default: null 
        },
      buttonDisabledOfficeIn:{
          type:Boolean,
          default: true  
          },       
      buttonDisabledLunchIn:{
              type:Boolean,
              default: false  
          },
      buttonDisabledLunchOut:{
              type:Boolean,
              default: false  
          },
      buttonDisabledBreakIn:{
              type:Boolean,
              default: false  
          },
      buttonDisabledBreakOut:{
              type:Boolean,
              default: false  
          },
      buttonDisabledOfficeOut:{
            type:Boolean,
            default: false  
        },

      totalWorkingHours:{
        type:String,
        default: null 
        },
      ipAddress:{
        type:String,
        default: null 
      },
      status:{
        type:String,
        default: "Absent" 
      }
  
  },
  { timestamps: true }
);



const Attendance = mongoose.models.Attendance || mongoose.model("Attendance", attendanceSchema);
export default Attendance;