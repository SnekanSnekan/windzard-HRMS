"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import {ExperienceForm} from "../../components/ExperienceForm"
//import type { ColumnsType } from 'antd/es/table';
import axios from 'axios';
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'



function Experience() {
  const [showForm, setShowForm] = useState(false);
  const [allExperiences, setAllExperiences] = useState([]);
  const [experienceRecord, setExperienceRecord] = useState();
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);
  
   
  
  const getAllExperience = async ()=>{
    dispatch(SetLoading(true));
    const response= await axios.get("/api/experiences")
    .then((response) => {
      setAllExperiences(response.data.data);
      dispatch(SetLoading(false));
      message.info("Experiences List Refreshed");
     
    })
    .catch((err) => {
      dispatch(SetLoading(false));
      console.log(err)
      message.error(err);
    })
   
  
   }
      useEffect( ()=>{
  
        getAllExperience()
  
      }, [])
  
  
  
      const handleDelete= async(experienceId)=>{
        try {
        
         const response= await axios.delete(`/api/experiences/${experienceId}`)
            .then((response) => {               
              message.success(response?.data?.message)
              setShowForm(false)
              getAllExperience()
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
        title: "Experience Name",
        dataIndex: "name", 
        key: 'name',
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
                setExperienceRecord(record)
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
        Add Experience
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}
      
        dataSource={allExperiences}
        pagination={false}
        scroll={{
        y: 1200,
        }}
    />
    

    </div>

  
<ExperienceForm
   showForm={showForm}
   setShowForm = {setShowForm}
  reloadData={getAllExperience}
  experienceRecord= {experienceRecord}
/>
</div>
  )
}

export default Experience