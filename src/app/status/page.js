"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import {StatusForm} from "../../components/StatusForm"
//import type { ColumnsType } from 'antd/es/table';
import axios from 'axios';
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'

function Status() {
  const [showForm, setShowForm] = useState(false);
  const [allStatus, setallStatus] = useState([]);
  const [statusRecord, setStatusRecord] = useState();
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);
  


  const getAllStatus = async ()=>{
    const response= await axios.get("/api/status")
    .then((response) => {
      dispatch(SetLoading(true));
      setallStatus(response.data.data);
      message.info("Status List Refreshed");
     
    })
    .catch((err) => {
      dispatch(SetLoading(false));
      console.log(err)
      message.error(err);
    }).finally(()=>{
      dispatch(SetLoading(false))
   })
  
   }


 
      useEffect( ()=>{
        getAllStatus()
       
      }, [])
  
  
  
      const handleDelete= async(statusId)=>{
        try {
        
         const response= await axios.delete(`/api/status/${statusId}`)
            .then((response) => { 
              dispatch(SetLoading(true));              
              message.success(response?.data?.message)
              setShowForm(false)
              getAllStatus()
            })
            
          
        } catch (error) {
          dispatch(SetLoading(false));
          message.error(error?.message)
        }finally{
          dispatch(SetLoading(false))
        }

        
      

      
    }
  
  
  
  const columns = [
        {
          title: 'S.No',
          render: (text, record, index) => index + 1,
       },

       {
        title: "Status Name",
        dataIndex: "name", 
        key: 'name',
       // render: text => <span>{text?.toUpperCase()}</span>, // Convert text to uppercase
       },
       {
        title: "Slug",
        dataIndex: "slug", 
        key: 'slug',
       // render: text => <span>{text?.toUpperCase()}</span>, // Convert text to uppercase
       },
       { title: 'Departments',
       dataIndex: 'department', 
       key: 'department', 
      // render: department => department.map(dept => dept.name).join(', ')
      },
       {
        title: "Description",
        dataIndex: "description", 
        key: 'description',
       // render: text => <span>{text?.toUpperCase()}</span>, // Convert text to uppercase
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
                setStatusRecord(record)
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
        Add status
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}
      
        dataSource={allStatus}
        pagination={false}
        scroll={{
        y: 1200,
        }}
    />
    

    </div>

  
<StatusForm
   showForm={showForm}
   setShowForm = {setShowForm}
  reloadData={()=>getAllStatus()}
  statusRecord= {statusRecord}
/>
</div>
  )
}

export default Status