"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import {StateForm} from "../../components/StateForm"
import {StateEditForm} from "../../components/StateEditForm"
//import type { ColumnsType } from 'antd/es/table';
import axios from 'axios';
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'



function State() {
  const [showForm, setShowForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [allStates, setAllStates] = useState([]);
  const [stateRecord, setStateRecord] = useState();
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);
  
   
  
  const getAllStates = async ()=>{
    dispatch(SetLoading(true));
    const response= await axios.get("/api/states")
    .then((response) => {
      setAllStates(response.data.data);
      dispatch(SetLoading(false));
      message.info("States List Refreshed");
     
    })
    .catch((err) => {
      dispatch(SetLoading(false));
      console.log(err)
      message.error(err);
    })
   
  
   }
      useEffect( ()=>{
  
        getAllStates()
  
      }, [])
  
  
  
      const handleDelete= async(stateId)=>{
        try {
        
         const response= await axios.delete(`/api/states/${stateId}`)
            .then((response) => {               
              message.success(response?.data?.message)
              setShowForm(false)
              getAllStates()
            })
            
          
        } catch (error) {
          message.error(error?.message)
        }
        
      

      
    }
  
  
  
  const columns = [
        {
          title: 'S.No',
          render: (text, record, index) => index + 1,
       },

       {
        title: "State Name",
        dataIndex: "name", 
        key: 'name',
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
                setStateRecord(record)
                setShowEditForm(true)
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
        Add State
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}
      
        dataSource={allStates}
        pagination={false}
        scroll={{
        y: 1200,
        }}
    />
    

    </div>

  
<StateForm
   showForm={showForm}
   setShowForm = {setShowForm}
  reloadData={()=>getAllStates()} 
/>

<StateEditForm
   showEditForm={showEditForm}
   setShowEditForm = {setShowEditForm}
  reloadData={()=>getAllStates()}
  stateRecord= {stateRecord}
/>
</div>
  )
}

export default State