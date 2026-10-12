
import { connectDB } from "../../../../config/dbConfig";
import { validateJWT } from "../../../../helpers/validateJWT";
import { NextRequest, NextResponse } from "next/server";
import Task from "../../../../models/Task"
import User from "../../../../models/User"
import Client from "../../../../models/Client"
import City from "../../../../models/City"
import State from "../../../../models/State"
import Experience from "../../../../models/Experience"
const { ObjectId } = require('mongodb');
import moment from 'moment'
connectDB();



  export async function GET(request, { params }) {
    const taskId = params.taskId;
    try {
      validateJWT(request);
      
      // Pagination and filtering parameters
      const page = parseInt(request.nextUrl.searchParams.get('page') || "1");
      const limit = parseInt(request.nextUrl.searchParams.get('limit') || "50");
      const skip = (page - 1) * limit;
      // Extract filters from URL parameters
      const searchParams = request.nextUrl.searchParams;

      console.log('searchParams:', searchParams);
  
      const searchName = searchParams.get('searchName') || '';
      const searchEmail = searchParams.get('searchEmail') || '';
      const searchPhone = searchParams.get('searchPhone') || '';
      const searchStatus = searchParams.get('searchStatus') || '';
      const searchAssignedBy = searchParams.get('searchAssignedBy') || '';
      const searchAssignedTo = searchParams.get('searchAssignedTo') || '';
      const searchClients = searchParams.get('searchClients') || '';
      const searchLocation = searchParams.get('searchLocation') || '';
      const searchMonth = searchParams.get('searchMonth') || '';
      const searchSourcedFrom = searchParams.get('searchSourcedFrom') || '';
      const selectedExperienceIn = searchParams.get('selectedExperienceIn') || '';
      const selectedCurrentOrganisation = searchParams.get('selectedCurrentOrganisation') || '';
      const selectedCurrentCtc = searchParams.get('selectedCurrentCtc') || '';
      const selectedCreatedDate = searchParams.get('selectedCreatedDate') || '';
      const selectedUpdatedDate = searchParams.get('selectedUpdatedDate') || '';
    
    
    // Convert to date objects that represent the start and end of the day
    const createdDateStart = moment(selectedCreatedDate).startOf('day').toDate();
    const createdDateEnd = moment(selectedCreatedDate).add(1, 'days').startOf('day').toDate();
    
    const updatedDateStart = moment(selectedUpdatedDate).startOf('day').toDate();
    const updatedDateEnd = moment(selectedUpdatedDate).add(1, 'days').startOf('day').toDate();
    
      // Resolve user and client references for filtering
      const assignedByUsers = searchAssignedBy ? await User.find({ email: new RegExp(searchAssignedBy, 'i') }).select('_id') : [];
      const assignedToUsers = searchAssignedTo ? await User.find({ email: new RegExp(searchAssignedTo, 'i') }).select('_id') : [];
      const clientIds = searchClients ? await Client.find({ clientName: new RegExp(searchClients, 'i') }).select('_id') : [];
    
  
      // Build query with filters and task ID
      const query = {
        ...(taskId && { assignedTo: taskId }), 
        ...(searchName && {'candidateName': { $regex: searchName, $options: 'i' }}),
        ...(searchEmail && {'candidateEmail': { $regex: searchEmail, $options: 'i' }}),
        ...(searchPhone && {'candidatePhone': { $regex: searchPhone, $options: 'i' }}),
        ...(searchStatus && {'taskStatus': { $regex: searchStatus, $options: 'i' }}),
        ...(clientIds.length && {'client': { $in: clientIds.map(client => client._id) }}),
        ...(searchLocation && {'candidateLocation': { $regex: searchLocation, $options: 'i' }}),
        ...(searchMonth && {'statusInterviewDate': { $regex: searchMonth, $options: 'i' }}),
        ...(assignedByUsers.length && {'assignedBy': { $in: assignedByUsers.map(user => user._id) }}),
        ...(assignedToUsers.length && {'assignedTo': { $in: assignedToUsers.map(user => user._id) }}),
        ...(searchSourcedFrom && {'sourcedFrom': { $regex: searchSourcedFrom, $options: 'i' }}), 
       // ...(selectedExperienceIn && selectedExperienceIn !== 'Nil' && { experienceIn: selectedExperienceIn }),
        ...(selectedCurrentOrganisation && {'CurrentOrganisation': { $regex: selectedCurrentOrganisation, $options: 'i' }}),
        ...(selectedCurrentCtc && {'currentCtc': { $regex: selectedCurrentCtc, $options: 'i' }}),
        ...(selectedCreatedDate && {'createdAt': { $gte: createdDateStart, $lt: createdDateEnd }}),
        ...(selectedUpdatedDate && {'updatedAt': { $gte: updatedDateStart, $lt: updatedDateEnd }}),
      };
  
      const tasks = await Task.find(query)
      .populate({ path: 'assignedTo', model: User, select: 'firstName lastName email' })
      .populate({ path: 'assignedBy', model: User, select: 'firstName lastName email' })
      .populate({ path: 'client', model: Client, select: 'clientName clientIndustry' })
      .populate({ path: 'experienceIn', model: Experience, select: 'name' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
  
      const totalTasks = await Task.countDocuments(query);
  
      return NextResponse.json({
        message: "All Tasks Assigned To You Fetched Successfully",
        data: tasks,
        total: totalTasks,
        page: page,
        totalPages: Math.ceil(totalTasks / limit)
      });
  
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
  }
  

  // export async function GET(request, { params }) {
  //   const taskId = params.taskId; // This will be undefined for admin users unless you modify the endpoint accordingly
  //   try {
  //     validateJWT(request);
      
  //     const page = parseInt(request.nextUrl.searchParams.get('page') || "1");
  //     const limit = parseInt(request.nextUrl.searchParams.get('limit') || {});
  //     const skip = (page - 1) * limit;
  
  //     const searchParams = request.nextUrl.searchParams;
  //     const filters = extractFilters(searchParams);
  //     const query = buildQuery(taskId, filters);
  
  //     const tasks = await Task.find(query)
  //       .populate("assignedTo assignedBy client")
  //       .sort({ createdAt: -1 })
  //       .skip(skip)
  //       .limit(limit);
  
  //     const totalTasks = await Task.countDocuments(query);
  
  //     return NextResponse.json({
  //       message: "Tasks fetched successfully",
  //       data: tasks,
  //       total: totalTasks,
  //       page: page,
  //       totalPages: Math.ceil(totalTasks / limit)
  //     });
  
  //   } catch (error) {
  //     return NextResponse.json({ message: error.message }, { status: 500 });
  //   }
  // }
  
  // function extractFilters(params) {
  //   return {
  //     searchName: params.get('searchName') || '',
  //     searchEmail: params.get('searchEmail') || '',
  //     searchPhone: params.get('searchPhone') || '',
  //     searchStatus: params.get('searchStatus') || '',
  //     searchAssignedBy: params.get('searchAssignedBy') || '',
  //     searchClients: params.get('searchClients') || '',
  //     searchLocation: params.get('searchLocation') || '',
  //     searchMonth: params.get('searchMonth') || ''
  //   };
  // }
  
  // function buildQuery(taskId, filters) {
  //   let query = {};
  //   for (let key in filters) {
  //     if (filters[key]) {
  //       query[key] = { $regex: filters[key], $options: 'i' };
  //     }
  //   }
  //   if (taskId) {
  //     // Ensure that you're using the correct field name for filtering by user/task ID
  //     query.assignedTo = taskId;
  //   }
  
  //   console.log("Filters: ", filters);
  //   console.log("MongoDB Query: ", query);
  
  //   return query;
  // }
  

  

export async function DELETE(request, { params }) {
        try {
        // validateJWT(request);
            await Task.findByIdAndDelete(params.taskId);
            return NextResponse.json({
                message: "Task deleted successfully",
             
            });
        } catch (error) {
            return NextResponse.json({ message: error.message }, { status: 500 });
        }
    }
  