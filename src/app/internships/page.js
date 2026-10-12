"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import InternshipForm from '../../components/InternshipForm'
import InternshipEditForm from '../../components/InternshipEditForm'
import ViewInternshipLetter from '../../components/ViewInternshipLetter/page'
import {getDateFormat} from '../../helpers/dateAndTimeFormatting'
import axios from "axios"
import InternshipViewForm from '../../components/InternshipViewForm'
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'

export default function Internships() {
  const [showForm, setShowForm]=useState()
  const [allInternships,setAllInternships]= useState()
  const [editInternshipRecord, setEditInternshipRecord] = useState([])
  const [showRecord, setShowRecord]=useState()
  const [showEditRecord, setShowEditRecord]=useState()
  const [showViewForm, setShowViewForm]=useState()
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);


 
  const getAllInternships= async()=>{
    try {
      dispatch(SetLoading(true));
      const response= await axios.get("/api/internships")
      .then((response)=>{
       setAllInternships(response.data.data)
        message.success(response.data.message)
      })
      .catch((error)=>{
        dispatch(SetLoading(false));
        message.error(error.message)
      })
    } catch (error) {
      dispatch(SetLoading(false));
      message.error(error.message)
    }finally{
      dispatch(SetLoading(false));
    }
  }

  useEffect(()=>{

    getAllInternships()
 
}, [])



const handleDelete= async(internshipId)=>{
  try {
   await axios.delete(`/api/internships/${internshipId}`)
    .then((response) => {
      dispatch(SetLoading(false));
      message.success(response?.data?.message);
      getAllInternships()
      
    })
    .catch((error) => {
      dispatch(SetLoading(false));
      message.error(error?.message);
    });
   
 } catch(error) {
  dispatch(SetLoading(false));
    message.error(error?.message)
    
  }finally{
    dispatch(SetLoading(false));
  } 

}

function getDateFormat(dateString) {
  const date = new Date(dateString);
  return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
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
    title: "Letter type",
    dataIndex: "internshipLetterType" ,
    key: 'mobileNumber',
   },
  //  {
  //   title: "Joined Date",
  //   dataIndex: ["users", "joinedDate"], 
  //   key: 'joinedDate',
  //   render: (text) => getDateFormat(text)   
  //  },
   {
    title: "Completion Date",
    dataIndex:"completionDate", 
    key: '',
    render: (text) => getDateFormat(text)   
   },
   {
    title: "Remarks",
    dataIndex: "remarks",
    key: 'remarks',
   },
   {
    title: "Signed By",
    dataIndex: ["signedBy", "email"],
    key: "signedBy", 
     
   },


   {
    title: 'Action', 
    key: 'operation',
    fixed: 'right',
    width: 200,
    render: (text, record) =>{
      return (
        <div className="flex gap-4">

          <Button 
          className="ri-pencil-line" 
          
           onClick={()=>{
            setEditInternshipRecord(record)
            setShowEditRecord(true)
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
            Add Record
          </Button>
        </div>

        
        <div className="table-container" >
            <Table 
            columns={columns} 
            dataSource={allInternships}
            pagination={false}
            scroll={{
            y: 1200,
            }}
        />
        </div>
  
      
    <InternshipForm
        showForm={showForm}
        setShowForm = {setShowForm}
        reloadData={()=>getAllInternships()}
    />
    <InternshipEditForm
        showEditRecord={showEditRecord}
        setShowEditRecord = {setShowEditRecord}
        reloadData={()=>getAllInternships()}
        editInternshipRecord={editInternshipRecord}
    />
{/* 
    <InternshipViewForm
        showViewForm={showViewForm}
        setShowViewForm = {setShowViewForm}
        showRecord= {showRecord}
       
     
    /> */}
    <ViewInternshipLetter
        showViewForm={showViewForm}
        setShowViewForm = {setShowViewForm}
        showRecord= {showRecord}
       
     
    />
    </div>
  )
}
