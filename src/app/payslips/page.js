
"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message, Badge} from "antd"
import {PayslipForm} from '../../components/PayslipForm'
import PayslipViewForm from '../../components/PayslipViewForm'
import {getDateFormat, getMonthYearFormat} from "../../helpers/dateAndTimeFormatting"
import axios from 'axios'
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'


export default function Payslips() {
    const [showForm, setShowForm]=useState()
    const [allPayslips, setAllPayslips]= useState()
    const [payslipRecord, setPayslipRecord] = useState()
    const [showViewForm, setShowViewForm]=useState()
    const [showRecord, setShowRecord]=useState()
    const dispatch = useDispatch()
     const { loading } = useSelector((state) => state.loaders);



     const  GetAllPayslips= async()=>{
     await axios.get('/api/payslips')
      .then((response)=>{
        dispatch(SetLoading(true));
          console.log(response)
          setAllPayslips(response.data.data)
      })
      .catch((error)=>{
        dispatch(SetLoading(false));
          console.log(error.message);
      }).finally(()=>{
        dispatch(SetLoading(false))
     })
  
     }
  
    useEffect(()=>{
    
      GetAllPayslips()

      console.log('showRecord', showRecord);
     
      }, [showRecord])


  const reloadData=()=>{
  window.location.reload()
  }
  
  const handleDelete= async(payslipId)=>{

    try {
    
     const response= await axios.delete(`/api/payslips/${payslipId}`)
        .then((response) => {
          setShowForm(false);
          message.success(response.data.message);
          GetAllPayslips()

        })
        .catch((err) => {
          console.log(err)
          message.error(err);
        })
      
    } catch (error) {
      console.log(error);
    }
    
}
  
    const columns=[
      {
        title: 'S.No',
        render: (text, record, index) => index + 1,
     },
     {
      title: " Name",
      dataIndex: ["user", "firstName"], 
      key: 'firstName',
     },
     {
      title: "Email",
      dataIndex: ["user", "email"],
      key: 'user',
     },
     {
      title: "Mobile",
      dataIndex: ["user", "mobileNumber"], 
      key: 'mobileNumber',
     },
     {
      title: "Total Earnings",
      dataIndex: "totalEarnings", 
      key: 'joinedDate',
      
     },
     {
      title: " Total Deductions",
      dataIndex: "totalDeductions",
      key: 'totalDeductions',
      
     },
     {
      title: " Net Earnings",
      dataIndex: "netEarnings", 
      key: 'joinedDate',
      
     },
    
    
    //  {
    //   title: "Status",
    //   dataIndex: ["user", "activeStatus"],
    //   key: 'activeStatus',
    //   render: (text) => {
    //     let statusColor = '';
    //     let statusText = '';
    //     let backgroundColor = '';
      
  
    //     if (text == true) {
    //       statusColor = 'success'; // Green for Approved
    //       statusText = 'Active';
    //       backgroundColor= "#c6f598"
          
    //     } else if (text == false) {
    //       statusColor = 'error'; // Red for Not Approved
    //       statusText = 'Disabled';
    //     } else {
    //       statusColor = 'processing'; // Blue for inprocessing
    //       statusText = 'In Processing';
    //     }
  
    //     return <Badge status= {statusColor} text={statusText}  />;
    //   }
    //  },
     {
      title: "Payslip Period",
      dataIndex:"payslipDateAndTime", 
      key: 'payslipDateAndTime',
      render: (text) => getMonthYearFormat(text) ,
     },
    
     {
      title: 'Action', 
      key: 'operation',
      fixed: 'right',
      width: 230,
      render: (text, record) =>{
        return (
          <div className="flex gap-4">
  
            <Button 
            className="ri-pencil-line" 
            
             onClick={()=>{
              setPayslipRecord(record)
              setShowForm(true)
              }} 
               ></Button>
  
               
  
              <Button  type="primary" style={{ background: "#feae44" }}> 
               
               <span className='ri-external-link-line'  onClick={()=>{
                setShowRecord(record)
               setShowViewForm(true)}
               }></span></Button>
  
  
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
              onClick={()=>
                  //console.log('clicked')
                setShowForm(true)
              }
            >
              Add Payslip
            </Button>
          </div>
  
          
          <div className="table-container" >
              <Table 
              columns={columns} 
              dataSource={allPayslips}
              pagination={false}
              scroll={{
              y: 1200,
              }}
              />
          </div>
    
        
       <PayslipForm
          showForm={showForm}
          setShowForm = {setShowForm}
          reloadData={()=>GetAllPayslips()}
          payslipRecord= {payslipRecord}
      />
  
      <PayslipViewForm
          showViewForm={showViewForm}
          setShowViewForm = {setShowViewForm}
          reloadData={()=>GetAllPayslips()}
          viewRecord= {showRecord}
      /> 
      </div>
    )
}

