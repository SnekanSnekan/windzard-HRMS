const mongoose = require("mongoose");
const { Schema } = mongoose; // Import Schema from mongoose

const departmentSchema = new Schema({

    name: {
        type: String,
        //required: true
    },
    description: {
        type: String,
        
    },
    deptCode: {
        type: String,
        
    }
 },
    {
        timestamps: true
    }
    )

    const Department = mongoose.models.Department || mongoose.model("Department", departmentSchema);
    export default Department;