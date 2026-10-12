import mongoose from "mongoose";

export async function connectDB() {
  try {
    await mongoose.connect(process.env.mongo_url);
    console.log("MongoDB Connection Successfull");
  } catch (error) {
    console.log(error);
  }
}


// import mongoose from "mongoose";

// export async function connectDB() {
//   try {
//     await mongoose.connect(process.env.mongo_url, {
//       useNewUrlParser: true,
//       useUnifiedTopology: true,
//     });
//     console.log("MongoDB Connection Successful");
//   } catch (error) {
//     console.error("MongoDB Connection Error:", error);
//     throw error; // Rethrow the error to handle it elsewhere if needed
//   }
// }

// // Export the mongoose instance for reuse in other parts of your application
// export default mongoose;
