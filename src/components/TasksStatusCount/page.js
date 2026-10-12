"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import axios, { all } from 'axios';
import { useRouter, useParams } from "next/navigation";
import moment from "moment";
import { useSelector } from 'react-redux';
import { useDispatch } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../Loaders'

function TasksStatusCount({allTasks}) {


  const dispatch = useDispatch();
  const [allUsers, setAllUsers] = useState([]); 
  const [allStatus, setAllStatus] = useState([]); 


  
  const getAllUsers = async ()=>{

    try {
      
        dispatch(SetLoading(true));
        const response= await axios.get(`/api/users/`)
        .then((response) => {
          setAllUsers(response.data.data);
          message.info(response.data.message);
        
        })
        .catch((err) => {
          dispatch(SetLoading(false));
          console.log(err)
          message.error(err);
        })
    
      
    } catch (error) {
      dispatch(SetLoading(false));

      message.error(error?.message);
      
      
    }finally{
      dispatch(SetLoading(false));
    }

   
  }

  const allAdminStaus=[
    'Call Unanswered ',
    'Call Back Later',
    'Number Incorrect Or Not In Use ',
    'Already Working',
    'No Response',
    'Followup',
    '2nd Followup',
    '3rd And Final Followup',
    'Switched Off',
    'Not Interested',
    'Expecting High Package',
    'No Openings In The Location',
    'Age Limit Exceeded',
    'Looking For Higher Role',
    'Interview Scheduled',
    'Interview Not Attended',
    'Interview Rescheduled',
    'Interview Needs To Be Scheduled',
    'Interview Feedback Pending',
    'Selected',
    'Rejected',
    'Abscond',
    'Assessment Link Shared ',
    'Assessment Completed',
    'Assessment Not Cleared',
    'Assessment Not Completed',
    'Assessment Status Pending',
    'Assessment Cleared',
    'Document Requested',
    'Document Shared',
    'Offer Released ',
    'Offer Pending',
    'Salary Discussion Pending',
    'Onboarding Processing',
    'Onboarding Completed',
    'Employee Code Pending',
    'Joined Organisation',
    'Scheduled For Different Company',
    'Interview Not Scheduled',
    'Profile Not Suitable for the Job Role',
    'Pending'

 ]
  
  const getAllStatus = async ()=>{

    try {
      
        dispatch(SetLoading(true));
        const response= await axios.get(`/api/status`)
        .then((response) => {
          setAllStatus(response.data.data);
          message.info(response.data.message);
        
        })
        .catch((err) => {
          dispatch(SetLoading(false));
          console.log(err)
          message.error(err);
        })
    
      
    } catch (error) {
      dispatch(SetLoading(false));

      message.error(error?.message);
      
      
    }finally{
      dispatch(SetLoading(false));
    }

   
  }

  

  const userTasks = allUsers.map(user => {
    const tasks = allTasks && allTasks.filter(task => task.userId === user.id);
    const userStatuses = tasks?.map(task => task.taskStatus);
    return {
      user: user.name,
      taskCount: tasks?.length,
      tasks: tasks,
      statuses: userStatuses
    };
  });
  

  const  combinedStatus= allAdminStaus.concat(allStatus)

  useEffect( ()=>{

    getAllUsers()
    getAllStatus()

  

  
  }, [])



  
  const columns=[
    {
      title: 'S.No',
      dataIndex: 'sno',
      key: 'sno',
      fixed: 'left',
      width: '80px',
      render: (text, record, index) => index + 1,
    },
    {
      title: 'Users',
      dataIndex:'user',
      key: 'user',
      fixed: 'left',
      width: '200px',
    },
  ...combinedStatus.map((status)=>(
      {
        title: status?.name || status,
        dataIndex: combinedStatus.find((item)=>item.key===status.name)?.key,
        key:name,
        width: '200px',
       
      }

    ))
  ]


  return (

    <div>
   
     

     { allStatus&& <Table
        columns={columns}
        dataSource={userTasks}
        bordered
        size="small"
        align="left"
        scroll={{
            
            y: 450,
          }}
      />
       }
     
    </div>
 

    
  )
}

export default TasksStatusCount