"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import {DesignationForm} from "../../components/DesignationForm"
//import type { ColumnsType } from 'antd/es/table';
import axios from 'axios';
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice"
import Loader from '../../components/Loaders'


function Designations() {
  const [showForm, setShowForm] = useState(false);
  const [allDesignations, setAllDesignations] = useState([]);
  const [designationRecord, setDesignationRecord] = useState();
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);
   
  
  const getAllDesignations = async ()=>{
    const response= await axios.get("/api/designations")
    .then((response) => {
      setAllDesignations(response.data.data);
      message.info("Designations List Refreshed");
      dispatch(SetLoading(true));
     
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
  
        getAllDesignations()
  
      }, [])
    
      const handleDelete= async(designationId)=>{
        try {
        
         const response= await axios.delete(`/api/designations/${designationId}`)
            .then((response) => {
              dispatch(SetLoading(true));               
              message.success(response?.data?.message)
              setShowForm(false)
              getAllDesignations()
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
        title: "Name",
        dataIndex: "name", 
        key: 'name',
       },
      
       {
        title: "Slug",
        dataIndex: "slug", 
        key: 'slug',
       },
       {
        title: "Description",
        dataIndex: "description", 
        key: 'description',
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
                setDesignationRecord(record)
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
        Add Designation
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}
        dataSource={allDesignations}
        pagination={false}
        scroll={{
        y: 1200,
        }}
    />
    

    </div>

  
<DesignationForm
   showForm={showForm}
   setShowForm = {setShowForm}
  reloadData={()=>getAllDesignations()}
  designationRecord= {designationRecord}
/>
</div>
  )
}

export default Designations