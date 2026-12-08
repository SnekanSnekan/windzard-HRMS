import mongoose from "mongoose";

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
      // earlier finished breaks; breakIn/breakOut above hold the latest one
      breaks:{
          type: [{ _id: false, breakIn: String, breakOut: String }],
          default: []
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




/*
 * Indexes for the queries this collection actually serves.
 *
 * Every one of these filters was a collection scan: nothing but `_id` was
 * indexed, so every register and dashboard read every record ever punched.
 * That is invisible at a few dozen
 * documents and is the first thing to hurt as the collection grows — and it
 * burns database CPU, which slows every other query with it.
 *
 * Each is COMPOUND in filter-then-sort order, so one index serves both the
 * `find` and the `sort` and Mongo never has to sort in memory.
 */
/** attendanceFilter(): one user within a date window */
attendanceSchema.index({ user: 1, createdAt: -1 });

const Attendance = mongoose.models.Attendance || mongoose.model("Attendance", attendanceSchema);
export default Attendance;