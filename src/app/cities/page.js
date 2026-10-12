"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import {CityForm} from "../../components/CityForm"
import {CityEditForm} from "../../components/CityEditForm"
//import type { ColumnsType } from 'antd/es/table';
import axios from 'axios';
import { useRouter, useParams } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'


function City() {
  const [showForm, setShowForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [allCities, setAllCities] = useState([]);
  const [cityRecord, setCityRecord] = useState();
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);
  

  const getAllCities = async ()=>{
    dispatch(SetLoading(true));
    await axios.get("/api/cities")
    .then((response) => {
      setAllCities(response.data.data);
      console.log('All cities', allCities);
      dispatch(SetLoading(false));
      message.info("Cities List Refreshed");
     
    })
    .catch((err) => {
      dispatch(SetLoading(false));
      console.log(err)
      message.error(err);
    })
   
  
   }



   
 
      useEffect( ()=>{
      
        getAllCities()
        
  
      }, [])
  
  
  
      const handleDelete= async(cityId)=>{
        try {
        
         const response= await axios.delete(`/api/cities/${cityId}`)
            .then((response) => {               
              message.success(response?.data?.message)
              setShowForm(false)
              getAllCities()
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
        dataIndex: ['state', 'name'],
        key: 'name',
       },
       {
        title: "City Name",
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
                setCityRecord(record)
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
        Add City
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}
      
        dataSource={allCities}
        pagination={false}
        scroll={{
        y: 1200,
        }}
    />

    </div>

      <CityForm
        showForm={showForm}
        setShowForm = {setShowForm}
        reloadData={()=>getAllCities()}
      
      />
      <CityEditForm
        showEditForm={showEditForm}
        setShowEditForm = {setShowEditForm}
        reloadData={()=>getAllCities()}
        cityRecord={cityRecord}
      
      />
      </div>
        )
      }

export default City