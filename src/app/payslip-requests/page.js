"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message,Badge} from "antd"
//import {GetAllRecords, DeleteRecord} from "../../apicalls/paysliprequests"
//import {GetAllPayslips} from "../../apicalls/payslips"
import PayslipRequestForm from '../../components/PayslipRequestForm'
import {getDateMonthYearFormat} from "../../helpers/dateAndTimeFormatting"
import PayslipRequestViewForm from "../../components/PayslipRequestViewForm"
import axios from 'axios'
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'

export default function PayslipRequests() {
  const [showForm, setShowForm]=useState()
  const [allRecords, setAllRecords]= useState()
  const [payReqById, setPayReqById]= useState()
  const [editRecord, setEditRecord] = useState()
  const [showViewForm, setShowViewForm]=useState()
  const [showRecord, setShowRecord]=useState()
  const { currentUser } = useSelector((state) => state.users)
  const isAdmin= currentUser?.userType==="employer"
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);
 

// const  GetAllPayslips= async ()=>{
//   try {
//     const response= await axios.get("/api/paysliprequests")
//     .then((response)=>{
//       setAllRecords(response.data.data)
//       message.success(response.data.message)
//       })
//       .catch((err)=>{
//          message.error(err.message)
//       })
  
//     }
//     catch (error) {
//       message.error(error.message)
//     }

    
//   }

 
const GetAllPayslipRequests = async ()=>{
  
 // const payslipreqId =currentUser._id

  if(isAdmin){

    const response= await axios.get(`/api/payslip-requests`)
    .then((response) => {
      dispatch(SetLoading(true));
      setAllRecords(response.data.data);
      message.info(response.data.message);
     
    })
    .catch((err) => {
      console.log(err)
      message.error(err.message);
    })

  }
  else{
    const response= await axios.get(`/api/payslip-requests/${currentUser?._id}`)
    .then((response) => {
      dispatch(SetLoading(false));
      setAllRecords(response.data.data);
      message.info(response.data.message);
     
    })
    .catch((err) => {
      dispatch(SetLoading(false));
      console.log(err)
      message.error(err.message);
    }).finally(()=>{
      dispatch(SetLoading(false))
    }
    )

  }

 }



  useEffect(()=>{
   

   GetAllPayslipRequests()
  

}, [])
const reloadData=()=>{
window.location.reload()
}

const handleDelete= async(payslipreqId)=>{

  try {
    const res= await axios.delete(`/api/payslip-requests/${payslipreqId}`)
    .then((res)=>{
      {  
        dispatch(SetLoading(true));
      }
      GetAllPayslipRequests()
      message.success(res.data.message)
      })
      .catch((err)=>{
        {  
          dispatch(SetLoading(false));
        }
          message.error(err.message)
      })
   
 } catch(error) {
  {  
    dispatch(SetLoading(false));
  }
    message.error(error.message)
    
  }finally{
     
      dispatch(SetLoading(false));
    
  }

}


  const adminColumns=[
    {
      title: 'S.No',
      render: (text, record, index) => index + 1,
      width:"80px"
   },
 
   {
    title: "Requested User",
    dataIndex: ["requestedBy", "email"], 
    key: 'email',
    width:"180px",
    render: (text, record) => {
      return text || 'Nil';
    },
    
   },
   {
    title: "Period",
    dataIndex: "payslipPeriod",
    key: 'payslipPeriod',
    render: (text) => getDateMonthYearFormat(text) || "Nil",
    width:"180px",
    


   },

   {
    title: "Remarks",
    dataIndex: "remarks", 
    key: 'remarks',
    width:"180px",
    render: (text, record) => {
      return text || 'Nil';
    },
    
   },
   {
    title: " Approved By",
    dataIndex: ["approvedBy", "firstName"], 
    key: 'firstName',
    width:"180px",
    render: (text, record) => {
      return text || 'Nil';
    },
    
   
   },
  
   {
    title: " Status",
    dataIndex: "status",
    key: 'status',
    width:"250px",
      // render: (text, ) => (
      //   <Badge
      //   status={text === 'yes' ? 'success' : 'error'}
      //   text={text === 'yes' ? 'Approved' : 'Not Approved'}
      //   style={{ color: text === 'yes' ? '#52c41a' : 'red', backgroundColor: text === 'yes' ? '#f6ffed' : '#fff1f0' }}
      // />
      // ),

    render: (text) => {
      let statusColor = '';
      let statusText = '';
      let backgroundColor = '';
    

      if (text == 'yes') {
        statusColor = 'success'; // Green for Approved
        statusText = 'Approved';
        backgroundColor= "#c6f598"
        
      } else if (text == 'no') {
        statusColor = 'error'; // Red for Not Approved
        statusText = 'Not Approved';
      } else {
        statusColor = 'processing'; // Blue for inprocessing
        statusText = 'In Processing';
      }

      return <Badge status= {statusColor} text={statusText || "Nil"}  />;
    }
   },
  
   {
    title: 'Action', 
    key: 'operation',
    fixed: 'right',
    width: 150,
    render: (text, record) =>{
      return (
        <div className="flex gap-4">

             {record.status =="no" && <Button  type="primary"  disabled={true} style={{ background: "" }}> 
                          
                          <span className='ri-external-link-line'  onClick={()=>{
                            setShowRecord(record)
                            setShowViewForm(true)}
                          }></span>
                          
                          </Button>}
             {record.status =="yes" && <Button  type="primary" style={{ background: "#feae44" }}> 
                          
                          <span className='ri-external-link-line'  onClick={()=>{
                            setShowRecord(record)
                            setShowViewForm(true)}
                          }></span>
                          
                          </Button>}
                    <Button 

                      style={{ background: "#213555" }}
                        className="ri-pencil-line" 
                       
                        onClick={()=>{
                          setEditRecord(record)
                          setShowForm(true)
                  }} 
                  ></Button>

                      
              { isAdmin && <Popconfirm
                      title="Are you sure you want to delete this record?"
                      onConfirm={() => handleDelete(record._id)}
                      okText="Yes"
                      cancelText="No"
                    >
                     <Button  type="primary"  danger className="ri-delete-bin-line" >
                          
                      </Button>
                    </Popconfirm>}
        </div>

        
      );
    },
  },
  ]


  
  const staffColumns=[
    {
      title: 'S.No',
      render: (text, record, index) => index + 1,
      width:"80px"
   },
 
   {
    title: "Requested User",
    dataIndex: ["requestedBy", "email"], 
    key: 'email',
    width:"180px",
    render: (text, record) => {
      return text || 'Nil';
    },
    
   },
   {
    title: "Period",
    dataIndex: "payslipPeriod",
    key: 'payslipPeriod',
    render: (text) => getDateMonthYearFormat(text) || "Nil",
    width:"180px",
    


   },

   {
    title: "Remarks",
    dataIndex: "remarks", 
    key: 'remarks',
    width:"180px",
    render: (text, record) => {
      return text || 'Nil';
    },
    
   },
   {
    title: " Approved By",
    dataIndex: ["approvedBy", "firstName"], 
    key: 'firstName',
    width:"180px",
    render: (text, record) => {
      return text || 'Nil';
    },
    
   
   },
  
   {
    title: " Status",
    dataIndex: "status",
    key: 'status',
    width:"250px",
      // render: (text, ) => (
      //   <Badge
      //   status={text === 'yes' ? 'success' : 'error'}
      //   text={text === 'yes' ? 'Approved' : 'Not Approved'}
      //   style={{ color: text === 'yes' ? '#52c41a' : 'red', backgroundColor: text === 'yes' ? '#f6ffed' : '#fff1f0' }}
      // />
      // ),

    render: (text) => {
      let statusColor = '';
      let statusText = '';
      let backgroundColor = '';
    

      if (text == 'yes') {
        statusColor = 'success'; // Green for Approved
        statusText = 'Approved';
        backgroundColor= "#c6f598"
        
      } else if (text == 'no') {
        statusColor = 'error'; // Red for Not Approved
        statusText = 'Not Approved';
      } else {
        statusColor = 'processing'; // Blue for inprocessing
        statusText = 'In Processing';
      }

      return <Badge status= {statusColor} text={statusText || "Nil"}  />;
    }
   },
  
   {
    title: 'Action', 
    key: 'operation',
    fixed: 'right',
    width: 150,
    render: (text, record) =>{
      return (
        <div className="flex gap-4">

             {record.status =="no" && <Button  type="primary"  disabled={true} style={{ background: "" }}> 
                          
                          <span className='ri-external-link-line'  onClick={()=>{
                            setShowRecord(record)
                            setShowViewForm(true)}
                          }></span>
                          
                          </Button>}
             {record.status =="yes" && <Button  type="primary" style={{ background: "#feae44" }}> 
                          
                          <span className='ri-external-link-line'  onClick={()=>{
                            setShowRecord(record)
                            setShowViewForm(true)}
                          }></span>
                          
                          </Button>}
                    <Button 

                      style={{ background: "#213555" }}
                        className="ri-pencil-line" 
                       
                        onClick={()=>{
                          setEditRecord(record)
                          setShowForm(true)
                  }} 
                  ></Button>

                      
              { isAdmin && <Popconfirm
                      title="Are you sure you want to delete this record?"
                      onConfirm={() => handleDelete(record._id)}
                      okText="Yes"
                      cancelText="No"
                    >
                     <Button  type="primary"  danger className="ri-delete-bin-line" >
                          
                      </Button>
                    </Popconfirm>}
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
            onClick={()=>
                //console.log('clicked')
              setShowForm(true)
            }
          >
            Add Request
          </Button>
        </div>

        
        <div className="table-container" >
            <Table 
            columns={isAdmin ? adminColumns:staffColumns} 
            //columns={Columns} 
            dataSource={allRecords }
            pagination={false}
            scroll={{
            y: 1200,
            }}
        />
        </div>
  
      
    <PayslipRequestForm
        showForm={showForm}
        setShowForm = {setShowForm}
        reloadData={()=>GetAllPayslipRequests()}
        editRecord= {editRecord}
    />
     <PayslipRequestViewForm
        showViewForm={showViewForm}
        setShowViewForm = {setShowViewForm}
        viewRecord= {showRecord}
        isOwner={isAdmin}
    />
    </div>
  )
}
