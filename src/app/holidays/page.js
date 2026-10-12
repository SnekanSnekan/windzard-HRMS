"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message, Form} from "antd"
import {HolidayForm} from "../../components/HolidayForm"
import { getDateFormat } from "../../helpers/dateAndTimeFormatting"
import axios from 'axios';
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'




function Holidays() {

const [addRecordForm, setAddRecordForm] = useState(false);

const [allHolidays, setAllHolidays] = useState([]);
const [holidayRecord, setHolidayRecord] = useState();
const dispatch = useDispatch()
const { loading } = useSelector((state) => state.loaders);
const [form] = Form.useForm();

 


const getAllHolidays = async ()=>{

  await axios.get("/api/holidays")
   .then((response) => {
     dispatch(SetLoading(true));
     setAllHolidays(response.data.data);
     message.info("Holidays List Refreshed");
    
   })
   .catch((err) => {
     dispatch(SetLoading(false));
     console.log(err)
     message.error(err);
   })
   .finally(()=>{
     dispatch(SetLoading(false))
  })
 
  }

    useEffect( ()=>{
      

      getAllHolidays()

    }, [])



    const handleDelete= async(holidayId)=>{

      try {
      
       const response= await axios.delete(`/api/holidays/${holidayId}`)
          .then((response) => {
            dispatch(SetLoading(true));
            setAddRecordForm(false);
            message.success(response.data.message);
            getAllHolidays()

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


const columns = [
      {
        title: 'S.No',
        render: (text, record, index) => index + 1,
    },
    
  
    {
      title: "Relieved Date",
      dataIndex:"date", 
      key: 'date',
      render: (text) => getDateFormat(text)   
     },
    {
      title: "Reason",
      dataIndex: "reason", 
      key: 'reason',
    },
    {
      title: " Created By",
      dataIndex: ["user", "email"], 
      key: 'email',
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
              setHolidayRecord(record)
              setAddRecordForm(true)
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
        <div className="flex justify-end mb-5">
          <Button
            type="default"
            onClick={() => {
              setHolidayRecord(null); // Clear the holidayRecord state
              form.resetFields(); // Reset the form fields
              setAddRecordForm(true);
            }}
        
          >
            Add Holiday
          </Button>
        </div>

        
        <div className="table-container" >
            <Table 
            columns={columns}
          
            dataSource={allHolidays}
            pagination={false}
            scroll={{
            y: 1200,
            }}
        />
         </div>
  
      
    <HolidayForm
       addRecordForm={addRecordForm}
       setAddRecordForm = {setAddRecordForm}
        reloadData={()=>getAllHolidays()}
       holidayRecord= {holidayRecord}
    />
    </div>
  )
}

export default Holidays