"use client"
import AttendanceRegister from '../components/AttendanceRegister'
import AllAttendanceByUser from '../components/AllAttendanceByUser'
import ShowNotice from '../components/ShowNotice'
import ShowEvents from '../components/ShowEvent'
import TasksStatusCount from '../components/TasksStatusCount/page'
import TaskCountForEmps from '../components/TaskCountForEmps/page'
// import ShowCurrentUserAttendances from '../components/ShowCurrentUserAttendances'
import { useEffect, useState } from 'react'
import Loader from '../components/Loader'
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../redux/loadersSlice";
import axios from 'axios'
import {  message} from 'antd';


export default function Home() {

  const [allEvents, setAllEvents] = useState([]);
  const [allNotices, setAllNotices] = useState();

  const { loading } = useSelector((state) => state.loaders);
  const dispatch = useDispatch();
  const [allAttendance, setAllAttendance] = useState([]);
  const { currentUser } = useSelector((state) => state.users);

  const isAdmin= currentUser?.userType==="employer"


  useEffect( ()=>{

    //Get All Events
    const getAllEvents = async ()=>{
      dispatch(SetLoading(true));

      const response= await axios.get("/api/events")
      .then((response) => {
        setAllEvents(response.data.data.slice(0, 5));
        message.info("Events List Refreshed");

      })
      .catch((error) => {
        dispatch(SetLoading(false));
        message.error(error?.message);
      })
      .finally(() => {
        dispatch(SetLoading(false));
     })

     }

     //Get All Notices----------------------------------------

     const getallNotices = async ()=>{
       dispatch(SetLoading(true));

       const response= await axios.get("/api/notices")
       .then((response) => {
         setAllNotices(response.data.data);
         message.info("notices List Refreshed");

       })
       .catch((error) => {
         dispatch(SetLoading(false));
         message.error(error?.message);
       })
       .finally(() => {
         dispatch(SetLoading(false));
      })

      }

     //Get All Tasks----------------------------------------

    //  const getAllTasks = async ()=>{
    //    dispatch(SetLoading(true));

    //    const response= await axios.get("/api/tasks")
    //    .then((response) => {
    //     setAllTasks(response.data.data);
    //      message.info("Tasks List Refreshed");

    //    })
    //    .catch((error) => {
    //      dispatch(SetLoading(false));
    //      message.error(error?.message);
    //    })
    //    .finally(() => {
    //      dispatch(SetLoading(false));
    //   })

    //   }

 

      // Get All Attendance     
        const getAllAttendance = async ()=>{
            const attendanceId =currentUser._id
        if(isAdmin){
      
          const response= await axios.get(`/api/attendance/`)
          .then((response) => {
            setAllAttendance(response.data.data);
            message.info(response.data.message);
            
          })
          .catch((err) => {
            console.log(err)
            message.error(err);
          })
      
        }else{
          const response= await axios.get(`/api/attendance/${attendanceId}`)
          .then((response) => {
            setAllAttendance(response.data.data);
            message.info(response.data.message);
            
          })
          .catch((err) => {
            console.log(err)
            message.error(err);
          })   
        }
       }
 
    getAllEvents()
    getallNotices()
    getAllAttendance()


  }, [])


  return (
    <div>
    {loading&&<Loader/>}

    <h4>Welcome {currentUser?.firstName} {currentUser?.lastName}</h4>
      <AttendanceRegister/>

      <br />

      <div>
      <AllAttendanceByUser />

      </div>

    {/* { isAdmin && <div>
        <TasksStatusCount
          allTasks={allTasks}
        />
      </div>} */}

      <div>
        <TaskCountForEmps
 
        />
      </div>

    
      <ShowNotice
        allNotices={allNotices}
      />
      
      <br />
      
      <ShowEvents
        allEvents={allEvents}
      />
     </div>
  )
}
