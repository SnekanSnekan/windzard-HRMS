"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message, Avatar,  } from "antd"
import {EventForm} from "../../components/EventForm"
//import type { ColumnsType } from 'antd/es/table';
import axios from 'axios';
import {getDateFormat} from "../../helpers/dateAndTimeFormatting"
import Image from'next/image'
import { AntDesignOutlined, UserOutlined } from '@ant-design/icons';
import Loader from '../../components/Loader'
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../../redux/loadersSlice"





function Events() {
  const [showForm, setShowForm] = useState(false);
  const [allEvents, setAllEvents] = useState();
  const [eventRecord, seteventRecord] = useState();
  const { loading } = useSelector((state) => state.loaders);
  const dispatch = useDispatch();
  


  const getAllEvents = async ()=>{
    dispatch(SetLoading(true));
   const response= await axios.get("/api/events")
   .then((response) => {
     setAllEvents(response.data.data);
     message.info("events List Refreshed");
    
   })
   .catch((err) => {
      dispatch(SetLoading(false));
     console.log(err)
     message.error(err);
   })
   .finally(() => {
      dispatch(SetLoading(false));
   })
 
  }
 
      useEffect( ()=>{
       
  
        getAllEvents()
  
      }, [])
  
  
  
      const handleDelete= async(eventId)=>{
        dispatch(SetLoading(true));
  
      console.log(eventId);
        try {
        
         const response= await axios.delete(`/api/events/${eventId}`)
            .then((response) => {
              dispatch(SetLoading(true));
              setShowForm(false);
              message.success(response.data.message);
             getAllEvents()
  
            })
            .catch((err) => {
              dispatch(SetLoading(false));
              console.log(err)
              message.error(err.message);
            }
            )
          
        } catch (error) {
          dispatch(SetLoading(false));
          console.log(error);
        }finally {
          dispatch(SetLoading(false));
         
        }
        
      
    }
  
  
   
  const columns= [
       {
        title: 'S.No',
        render: (text, record, index) => index + 1,
       },
      
       { 
      
        title: 'Files',
       dataIndex: 'files', 
       key: 'files', 
       render: files => files.map(
        file => 
        
        <Avatar.Group>
        <a href={file} target="_blank" rel="noopener noreferrer" download >
        <Avatar
         src="/uploads/005-file.png" />
          
        </a>
       
        
      </Avatar.Group>
        
        )
      },
      
       {
        title: "Name",
        dataIndex: "name", 
        key: 'name',
       },
      
       {
        title: "Description",
        dataIndex: "description", 
        key: 'description',
       },
      
       {
        title: "Details",
        dataIndex: "reason", 
        key: 'reason',
       },
      
       {
        title: "Event Date",
        dataIndex:"dateAndTime", 
        key: 'dateAndTime',
        render: (text) => getDateFormat(text)   
       },
     
       { title: 'Departments',
       dataIndex: 'departments', 
       key: 'departments', 
      // render: departments => departments.join(', ')
       render: departments => departments.map(department => department.name).join(', ')
      },
       { title: 'Company',
       dataIndex: 'clients', 
       key: 'clients', 
       //render: clients => clients.join(', ')
      render: clients => clients.map(client => client.clientName).join(', ')
      },
      
      
       {
        title: 'Action', 
        key: 'operation',
        fixed: 'right',
        width: 150,
        //q: what is wrong with this code
  
        render: (text, record) =>{
          return (
            <div className="flex gap-4">
  
              <Button 
              className="ri-pencil-line" 
              
               onClick={()=>{
                seteventRecord(record)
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

  return (
    <div>
      {loading&&<Loader/>}
    <div className="flex justify-end mb-5">
      <Button
        type="default"
        onClick={() => setShowForm(true)}
    
      >
        Add event
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}
      
        dataSource={allEvents}
        pagination={false}
        scroll={{
        y: 1200,
        }}
    />
    

    </div>

  
<EventForm
   showForm={showForm}
   setShowForm = {setShowForm}
  reloadData={()=>getAllEvents()}
  eventRecord= {eventRecord}
/>
</div>
  )
}

export default Events