"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message, Badge} from "antd"
import LeaveRequestForm from "../../components/LeaveRequestForm"
import axios from 'axios';
import {getDateMonthYearFormat} from '../../helpers/dateAndTimeFormatting'
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'



function LeaveRequests() {

    const [showForm, setShowForm]=useState()
    const [allLeaveRequests, setAllLeaveRequests]= useState()
    const [leaveRequestRecord, setLeaveRequestRecord] = useState()
    const { currentUser } = useSelector((state) => state.users);
    const [allLeaveRequestsByUser, setAllLeaveRequestsByUser]= useState()
     const isAdmin= currentUser?.userType==="employer"
     const dispatch = useDispatch()
     const { loading } = useSelector((state) => state.loaders);



     const getAllLeaveRequests = async ()=>{

      const leaveRequestId =currentUser._id
    
      if(isAdmin){
    
       await axios.get(`/api/leave-requests`)
        .then((response) => {
          dispatch(SetLoading(true));
          setAllLeaveRequests(response.data.data);
          message.info(response.data.message);
         
        })
        .catch((err) => {
          dispatch(SetLoading(false));
          console.log(err)
          message.error(err);
        }).finally(()=>{
          dispatch(SetLoading(false))
        })
    
      }else{
       await axios.get(`/api/leave-requests/${leaveRequestId}`)
        .then((response) => {
          dispatch(SetLoading(true));
          setAllLeaveRequests(response.data.data);
          message.info(response.data.message);
         
        })
        .catch((err) => {
          dispatch(SetLoading(false));
          console.log(err)
          message.error(err);
        }).finally(()=>{
          dispatch(SetLoading(false))
        })
    
      }
    
     }

    useEffect( ()=>{

     

      getAllLeaveRequests()
     // getAllLeaveRequestsByUser()

    }, [])



    const handleDelete= async(leaveRequestId)=>{

      try {
      
       const response= await axios.delete(`/api/leave-requests/${leaveRequestId}`)
          .then((response) => {
            dispatch(SetLoading(true));
            message.success(response.data.message);
            getAllLeaveRequests()

          })
          .catch((err) => {
            dispatch(SetLoading(false));
            console.log(err)
            message.error(err);
          })
        
      } catch (error) {
        dispatch(SetLoading(false));
        console.log(error);
      }finally {
        dispatch(SetLoading(false));
       
      }
      
  }


  const adminColumns=[
    {
      title: 'S.No',
      render: (text, record, index) => index + 1,
   },
   
   {
    title: "Requested User",
    dataIndex: ["requestedBy", "email"], 
    key: 'email',
    render: (text, record) => (isAdmin ? text : '***'),
   },
   {
    title: "Start Date ",
    dataIndex: "startDate",
    key: 'startDate',
    render: (text) => getDateMonthYearFormat(text)     

   },
   {
    title: "EndD ate",
    dataIndex: "endDate",
    key: 'endDate',
    render: (text) => getDateMonthYearFormat(text)     

   },
   {
    title: "Reason",
    dataIndex: "reason", 
    key: 'reason',
   },
   {
    title: " Approved By",
    dataIndex: ["approvedBy", "email"], 
    key: 'firstName',
    render: (text, record) => {
      return text || 'Nil';
    },
   
   
   },
   {
    title: " Approval Remarks",
    dataIndex:"approvalRemarks", 
    key: 'approvalRemarks',
    render: (text, record) => {
      return text || 'Nil';
    },
   
   },
   {
    title: "Approval Status",
    dataIndex: "approvalStatus",
    key: 'approvalStatus',
      // render: (text, ) => (
      //   <Badge
      //   status={text === 'yes' ? 'success' : 'error'}
      //   text={text === 'yes' ? 'Approved' : 'Not Approved'}
      //   style={{ color: text === 'yes' ? '#52c41a' : 'red', backgroundColor: text === 'yes' ? '#f6ffed' : '#fff1f0' }}
      // />
      // ),

    render: (text) => {
      let statusColor = '';
      let statusText = '';
      let backgroundColor = '';
    

      if (text == 'yes') {
        statusColor = 'success'; // Green for Approved
        statusText = 'Approved';
        backgroundColor= "#c6f598"
        
      } else if (text == 'no') {
        statusColor = 'error'; // Red for Not Approved
        statusText = 'Not Approved';
      } else {
        statusColor = 'processing'; // Blue for inprocessing
        statusText = 'In Processing';
      }

      return <Badge status= {statusColor} text={statusText}  />;
    }
   },
 
    {
    title: 'Action', 
    key: 'operation',
    fixed: 'right',
    width: 150,
    render: (text, record) =>{
      return (
        <div className="flex gap-4">

          <Button 
          className="ri-pencil-line" 
         
           onClick={()=>{
            setLeaveRequestRecord(record)
            setShowForm(true)
    }} 
             ></Button>

    <Popconfirm
        title="Are you sure you want to delete this record?"
        onConfirm={() => handleDelete(record._id)}
        okText="Yes"
        cancelText="No"
      >
        <Button  type="primary" danger className="ri-delete-bin-line" >
            
        </Button>
      </Popconfirm>
        </div>
      );
    },
  },
  ]


  const staffColumns=[
    {
      title: 'S.No',
      render: (text, record, index) => index + 1,
   },
   {
    title: "Requested User",
    dataIndex: ["requestedBy", "email"], 
    key: 'email',
    render: (text, record) => (text),
   },
   
  
   {
    title: "Start Date ",
    dataIndex: "startDate",
    key: 'startDate',
    render: (text) => getDateMonthYearFormat(text)     

   },
   {
    title: "EndD ate",
    dataIndex: "endDate",
    key: 'endDate',
    render: (text) => getDateMonthYearFormat(text)     

   },
   {
    title: "Reason",
    dataIndex: "reason", 
    key: 'reason',
   },
   {
    title: " Approved By",
    dataIndex: ["approvedBy", "firstName"], 
    key: 'firstName',
    render: (text, record) => {
      return text || 'Nil';
    },
   
   },
   {
    title: " Approval Remarks",
    dataIndex:"approvalRemarks", 
    key: 'approvalRemarks',
    render: (text, record) => {
      return text || 'Nil';
    },
   
   
   },
   {
    title: "Approval Status",
    dataIndex: "approvalStatus",
    key: 'approvalStatus',
      // render: (text, ) => (
      //   <Badge
      //   status={text === 'yes' ? 'success' : 'error'}
      //   text={text === 'yes' ? 'Approved' : 'Not Approved'}
      //   style={{ color: text === 'yes' ? '#52c41a' : 'red', backgroundColor: text === 'yes' ? '#f6ffed' : '#fff1f0' }}
      // />
      // ),

    render: (text) => {
      let statusColor = '';
      let statusText = '';
      let backgroundColor = '';
    

      if (text == 'yes') {
        statusColor = 'success'; // Green for Approved
        statusText = 'Approved';
        backgroundColor= "#c6f598"
        
      } else if (text == 'no') {
        statusColor = 'error'; // Red for Not Approved
        statusText = 'Not Approved';
      } else {
        statusColor = 'processing'; // Blue for inprocessing
        statusText = 'In Processing';
      }

      return <Badge status= {statusColor} text={statusText}  />;
    }
   },
   {
    title: 'Action', 
    key: 'operation',
    fixed: 'right',
    width: 150,
    render: (text, record) =>{
      return (
        <div className="flex gap-4">

          <Button 
          className="ri-pencil-line" 
       
           onClick={()=>{
            setLeaveRequestRecord(record)
            setShowForm(true)
    }} 
             ></Button>

 
        </div>
      );
    },
  },
 
  
  ]



  return (

    <div>
     {loading&&<Loader/>}
        <div className="flex justify-end mb-5">
          <Button
            type="default"
            onClick={() => setShowForm(true)}
        
          >
            Add Leave Request
          </Button>
        </div>

        
        <div className="table-container" >
       <Table 
            columns={isAdmin ? adminColumns: staffColumns} 
            // dataSource={isAdmin ? allLeaveRequests : allLeaveRequestsByUser}
            dataSource={ allLeaveRequests }
            pagination={false}
            scroll={{
            y: 1200,
            }}
        />
      
        

        </div>
   
    <LeaveRequestForm
       showForm={showForm}
       setShowForm = {setShowForm}
        reloadData={()=>getAllLeaveRequests()}
       leaveRequestRecord= {leaveRequestRecord}
    />
    </div>
  )
}

export default LeaveRequests