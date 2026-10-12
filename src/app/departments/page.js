"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import {DepartmentForm} from "../../components/DepartmentForm"
//import type { ColumnsType } from 'antd/es/table';
import axios from 'axios';
import Loader from '../../components/Loader'
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../../redux/loadersSlice"

function Departments() {
  const [showForm, setShowForm] = useState(false);
  const [allDepartments, setAllDepartments] = useState([]);
  const [departmentRecord, setdepartmentRecord] = useState();
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);
  
   
  
  const getallDepartments = async ()=>{
    const response= await axios.get("/api/departments")
    .then((response) => {
      dispatch(SetLoading(true));
      setAllDepartments(response.data.data);
      message.info("Departments List Refreshed");
     
    })
    .catch((err) => {
      dispatch(SetLoading(false));
      console.log(err)
      message.error(err);
    })
    .finally(()=>{
      dispatch(SetLoading(false));
    })
  
   }

      useEffect( ()=>{
        getallDepartments()
  
      }, [])
  
  
  
      const handleDelete= async(departmentId)=>{
        try {
        
         const response= await axios.delete(`/api/departments/${departmentId}`)
            .then((response) => {       
              dispatch(SetLoading(true));        
              message.success(response?.data?.message)
              setShowForm(false)
              getallDepartments()
            })
            
          
        } catch (error) {
          dispatch(SetLoading(false));
          message.error(error?.message)
        }finally{
          dispatch(SetLoading(false));
        } 
        
      

      
    }
  
  
  
  const columns = [
        {
          title: 'S.No',
          render: (text, record, index) => index + 1,
       },
       {
        title: "Dept Code",
        dataIndex: "deptCode", 
        key: 'firstName',
       },
       {
        title: "Dept Name",
        dataIndex: "name", 
        key: 'industry',
       },
       {
        title: "Description",
        dataIndex: "description", 
        key: 'industry',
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
                setdepartmentRecord(record)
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
        Add Department
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}     
        dataSource={allDepartments}
        pagination={false}
        scroll={{
        y: 1200,
        }}
    />
    

    </div>

  
<DepartmentForm
   showForm={showForm}
   setShowForm = {setShowForm}
   reloadData={()=>getallDepartments()}
   departmentRecord= {departmentRecord}
/>
</div>
  )
}

export default Departments