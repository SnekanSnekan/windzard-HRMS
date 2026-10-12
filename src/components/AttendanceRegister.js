"use client"
import React, { useEffect, useState } from 'react'
import {getDateFormat} from "../helpers/dateAndTimeFormatting";
import { Divider, Col, Row, Table, Popconfirm, message, Statistic, Button, Card   } from 'antd';
import axios, { all } from "axios";
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loader'


export default function AttendanceRegister() {
  
    const [isButtonDisabled, setIsButtonDisabled] = useState(false);
    const [allAttendance, setAllAttendance] = React.useState([])
    const [ipAddress, setIpAddress] = useState('');
    const { currentUser } = useSelector((state) => state.users);
    const { Countdown } = Statistic;
    const [totalWorkingHours, setTotalWorkingHours] = useState(0);
    const dispatch = useDispatch()
    const { loading } = useSelector((state) => state.loaders);
    const [currentTime, setCurrentTime] = useState(new Date());



    // const [currentDateTime, setCurrentDateTime] = useState(new Date().toLocaleString());

    // useEffect(() => {
    //   const timer = setInterval(() => {
    //     const now = new Date();
    //     const formattedDateTime = now.toLocaleString('en-US', {
    //       year: 'numeric',
    //       month: 'long',
    //       day: 'numeric',
    //       hour: '2-digit',
    //       minute: '2-digit',
    //       second: '2-digit'
    //     });
    //     setCurrentDateTime(formattedDateTime);
    //   }, 1000);
  
    //   return () => {
    //     clearInterval(timer);
    //   };
    // }, []);
  
    useEffect(() => {
      const intervalId = setInterval(() => {
        setCurrentTime(new Date());
      }, 1000);
  
      return () => clearInterval(intervalId);
    }, []);
        
    
    const refreshPage=(status)=>{
      console.log("From the refresh Page function",status);
      setTimeout(() => {
        window.location.reload(status);
      }, 500); // Delay of 500 milliseconds (2 seconds)
      
    }


   
    
    
    // const formattedDate = currentDateTime.toLocaleDateString('en-GB', {
    //   day: '2-digit',
    //   month: '2-digit',
    //   year: 'numeric'
    // });


    // const formattedTime = currentDateTime.toLocaleString('en-US', {
    //   hour: 'numeric',
    //   minute: 'numeric',
    //   second: 'numeric',
    //   hour12: true});
    

 
    
    useEffect(() => {

      const getTodayAttendance = ()=>{
        dispatch(SetLoading(true));
         const todayattendanceId =currentUser._id
        const response=axios.get(`/api/attendance/todayattendance/${todayattendanceId}`)
        .then((response) => {
          dispatch(SetLoading(true));
            setAllAttendance(response.data.data)
            setIsButtonDisabled(allAttendance.buttonDisabled)
           
          })
          .catch((err) => {
            dispatch(SetLoading(true));
            console.log(response.message);
            message.error(err.message);
          }).finally(()=>{
            dispatch(SetLoading(false));
          })


      }

      const fetchIpAddress = async () => {
        try {
          dispatch(SetLoading(true));
          const response = await axios.get('https://api.ipify.org/?format=json');
          setIpAddress(response.data.ip);
        } catch (error) {
          dispatch(SetLoading(false));
          console.error('Error fetching IP address:', error);
        }finally{
          dispatch(SetLoading(false));
        }
      };

        getTodayAttendance()
    
            fetchIpAddress()
            console.log("From Ipaddress state:",ipAddress);
   
          }, [ipAddress])


          
    
    const handleOfficeIn= async()=>{
                try {
                  dispatch(SetLoading(true));
    
             const response=  await axios.post('/api/attendance',{
                  user:currentUser?._id, 
                  date :new Date(), 
                  officeIn:new Date(),
                  status:"Present",
                  ipAddress:ipAddress,
                 })
                 .then(response=>{
                  dispatch(SetLoading(true));
                     message.success(response.data.message)
                     refreshPage(true)
        
                 })
                 .catch(err=>{
                  dispatch(SetLoading(false));
                     console.log(err);
                     message.error(err.message)
                 })
                 } catch (error) {
                  dispatch(SetLoading(false));
                     console.log(error);
                     
                 }
        
            }
       
        const handleLunchIn= async(id)=>{
              dispatch(SetLoading(true)); 
                const updateRecord={
                _id: id,
                lunchIn:new Date(),
                buttonDisabledLunchIn:true
                }
                const response= await  axios.put('/api/attendance',updateRecord)
                .then(response=>{
                  dispatch(SetLoading(true));
                    message.success(response.data.message)
                    refreshPage(true)
    
                })
                .catch(err=>{
                  dispatch(SetLoading(false));
                    console.log(err);
                    message.error(err.message)
                })

            }
            
        const handleLunchOut= async(id)=>{
          dispatch(SetLoading(true));
       
            const updateRecord={
              _id: id,
              lunchOut:new Date(),
              buttonDisabledLunchOut:true
            }
            const response= await axios.put('/api/attendance',updateRecord)
            .then(response=>{
              dispatch(SetLoading(true));
                message.success(response.data.message)
                refreshPage(true)
   
           })
           .catch(err=>{
            dispatch(SetLoading(false));
               console.log(err);
               message.error(err.message)
           })
          }
            
        const handleBreakIn= async(id)=>{
          dispatch(SetLoading(true));
            const updateRecord={
              _id: id,
              breakIn:new Date(),
              buttonDisabledBreakIn:true
            }
            const response= await axios.put('/api/attendance',updateRecord)
            .then(response=>{
              dispatch(SetLoading(true));
                message.success(response.data.message)
                refreshPage(true)
   
           })
           .catch(err=>{
            dispatch(SetLoading(false));
               console.log(err);
               message.error(err.message)
           })
          }
            
        const handleBreakOut= async(id)=>{
          dispatch(SetLoading(true));
           const updateRecord={
            
              _id: id,
              breakOut:new Date(),
              buttonDisabledBreakOut:true
            }
            const response= await axios.put('/api/attendance',updateRecord)
            .then(response=>{
              dispatch(SetLoading(true));
                message.success(response.data.message)
                refreshPage(true)
   
           })
           .catch(err=>{
            dispatch(SetLoading(false));
               console.log(err);
               message.error(err.message)
           })
          }

     
           
    const handleOfficeOut= async(record)=>{
      
      const officeInTime = new Date(record.officeIn)
      const officeOutTime = new Date()
      // Calculate the difference between the two times in milliseconds 
      const timeDifferenceMs = officeOutTime - officeInTime;

      // Calculate hours, minutes, and seconds
      const hours = Math.floor(timeDifferenceMs / (1000 * 60 * 60));
      const minutes = Math.floor((timeDifferenceMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((timeDifferenceMs % (1000 * 60)) / 1000);
      // Format the time difference to HH:MM:SS
      const totWrkHrs = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

      try {
        dispatch(SetLoading(true));
   await axios.put('/api/attendance',{
        _id: record._id,
        officeOut:officeOutTime,
        totalWorkingHours:totWrkHrs,
        buttonDisabledOfficeOut:true
       })
       .then(response=>{
        dispatch(SetLoading(true));
           message.success(response.data.message)
          refreshPage(true)

       })
       .catch(err=>{
        dispatch(SetLoading(flase));
           console.log(err);
           message.error(err.message)
       })
       } catch (error) {
        dispatch(SetLoading(false));
           console.log(error);
           
       }

  }
    const columns=[
      

     {
      title: <h3 style={{color:"#0a357b", textAlign:'center' }}> Punch Your Attendance Here - {currentTime.toLocaleTimeString()}</h3>,
      key: 'operation',
      fixed: 'right',
      width: 150,
      render: (text, record) =>{
        return (    
             
        <div className="flex gap-4">
        <Col span={3}> <Button type ='primary'  onClick={handleOfficeIn} disabled={record.buttonDisabledOfficeIn}  style={{ background: "#52c41a" }}> Office In</Button></Col>
        <Col span={3}> <Button type ='primary'  onClick={()=>handleLunchIn(record._id)} disabled={record.buttonDisabledLunchIn}  style={{ background: "#13c2c2" }}> Lunch In</Button></Col> 
        <Col span={3}> <Button type ='primary'  onClick={()=>handleLunchOut(record._id)} disabled={record.buttonDisabledLunchOut}  style={{ background: "#13c2c2" }}>Lunch Out</Button></Col> 
        <Col span={3}> <Button type ='primary'  onClick={()=>handleBreakIn(record._id)} disabled={record.buttonDisabledBreakIn}  style={{ background: "#722ed1" }}> Break In</Button></Col> 
        <Col span={3}> <Button type ='primary'  onClick={()=>handleBreakOut(record._id)} disabled={record.buttonDisabledBreakOut}  style={{ background: "#722ed1" }}> Break Out</Button></Col> 
        <Col span={3}> <Button type= 'primary'  onClick={()=>handleOfficeOut(record)} disabled={record.buttonDisabledOfficeOut}  style={{ background: "#f5222d" }}>Office Out</Button> </Col> 
              
          </div>
        );
      },
    },
    ]
    
      return (
     
        <div class="min-h-60 flex flex-col bg-white border shadow-sm rounded-xl  mb-[50px]">
        <div class="flex flex-auto flex-col justify-center items-center p-4 md:p-5">
          <div class="flex justify-center">
         {loading&&<Loader/>}
          <Row  gutter={[24, 24]}>
        
            {/* <Col span={12}>
              <Statistic prefix={ <h1 style={{color:"black"}}>Current Date And Time :</h1>} value={currentDateTime} valueStyle={{color:"#722ed1"}} />
            </Col>
          */}
          {/* <Col span={18}>  <h1>Current Date and Time:  {formattedDate } - {formattedTime}</h1></Col> */}
          {/* <Divider/> */}
          { allAttendance.length === 0 &&<Col span={3}> <Button type ='primary'  onClick={handleOfficeIn} disabled={isButtonDisabled}  style={{ background: "#52c41a" }}> Office In</Button></Col>}
        
          {allAttendance.length === 0 &&<Divider/>}
    
          <div className="table-container" >
         <Table 
            columns={columns} 
            dataSource={allAttendance}
            pagination={false}
            scroll={{
            y: 1200,
            }}
        />
        </div>
      
        </Row>
    
       
    
    
        </div>
        </div>
        </div>
        
      )
}
