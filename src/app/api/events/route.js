import { connectDB } from "../../../config/dbConfig";
import { validateJWT } from "../../../helpers/validateJWT";
import Event from "../../../models/Event";
import { NextRequest, NextResponse } from "next/server";
import Department from "../../../models/Department";
import Client from "../../../models/Client";




connectDB();

export async function GET(request) {
    try {
    
     const events  = await Event.find({})
     .populate('departments', "name")
     .populate('clients', "clientName")
    
     .sort({createdAt:-1})
  
      return NextResponse.json({
        message: "All Events Fetched Successfully",
        data: events,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }


  // export async function POST(request) {
  //   try {
  //     const reqBody = await request.json();
  //     const { clients, departments, ...rest } = reqBody;
  
  //     // Convert clients and departments to arrays if they are not
  //     const clientsArray = Array.isArray(clients) ? clients : [clients];
  //     const departmentsArray = Array.isArray(departments) ? departments : [departments];
  
  //     const event = await Event.create({
  //       ...rest,
  //       clients: clientsArray,
  //       departments: departmentsArray,
  //     });
  
  //     return NextResponse.json({
  //       message: "Event created successfully",
  //       data: event,
  //     });
  //   } catch (error) {
  //     console.log(error);
  //     return NextResponse.json({ message: error.message }, { status: 500 });
  //   }
  // }
  
export async function POST(request) {
    try {
      const reqBody = await request.json();
      const event  = await Event.create(reqBody);
      return NextResponse.json({
        message: "event created successfully",
        data: event,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  

export async function PUT(request) {
    try {
      // get id from request
  
      const reqBody = await request.json();
     
      const updatedevent = await Event.findByIdAndUpdate(reqBody._id, { ...reqBody }, {
        new: true,
      });
      return NextResponse.json({
        message: "event Update Successfully",
        data: updatedevent,
      });
    } catch (error) {
      console.log(error);
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }

  