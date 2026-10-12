import { connectDB } from "../../../../config/dbConfig";
import User from "../../../../models/User";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
const { v4: uuidv4 } = require('uuid');
connectDB();

export async function POST(request) {
  try {
    const reqBody = await request.json();

    // check if user already exists
    const userExists = await User.findOne({ email: reqBody.email });
    if (userExists) {
      throw new Error("User already exists");
    }

    const uuid = uuidv4();
    const usercode = uuid.replace(/-/g, '').substring(0, 7);
    // hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(reqBody.password, salt);
    reqBody.password = hashedPassword;
    reqBody.userCode= usercode

    // create user
    await User.create(reqBody);

    return NextResponse.json({
      message: "User created successfully",
    });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
}


// export async function PUT(request) {
//   try {
//     //await validateJWT(request);

//     const reqBody = await request.json();
//     // hash password
//     const salt = await bcrypt.genSalt(10);
//     const hashedPassword = await bcrypt.hash(reqBody.password, salt);
//     reqBody.password = hashedPassword;
    
//     const updateUser = await User.findByIdAndUpdate(reqBody._id, reqBody, {
//       new: true,
//     }).select("-password");
//     if (!updateUser) {
//       throw new Error("No user found");
//     }

//     return NextResponse.json({
//       message: "User data updated successfully",
//       data: updateUser,
//     });
//   } catch (error) {
//     return NextResponse.json({ message: error.message }, { status: 403 });
//   }
// }

export async function PUT(request) {
  try {
    //await validateJWT(request);

    const reqBody = await request.json();

    // If a new password is provided, hash it and add it to the request body
    if (reqBody.password) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(reqBody.password, salt);
      reqBody.password = hashedPassword;
    } else {
      // If no new password is provided, remove the password field from the request body
      delete reqBody.password;
    }

    const updateUser = await User.findByIdAndUpdate(reqBody._id, reqBody, {
      new: true,
    }).select("-password");
    if (!updateUser) {
      throw new Error("No user found");
    }

    return NextResponse.json({
      message: "User data updated successfully",
      data: updateUser,
    });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 403 });
  }
}
