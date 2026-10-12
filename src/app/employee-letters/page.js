"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import { getDateFormat } from "../../helpers/dateAndTimeFormatting"
import EmployeeLetterForm from  '../../components/EmployeeLetterForm'
import EmployeeOfferLetterView from '../../components/EmployeeOfferLetterView'
import EmployeeRelievingLetterView from '../../components/EmployeeRelievingLetterView'
import axios from 'axios'
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice"
import Loader from '../../components/Loaders'


export default function EmployeeLetter() {
  const [showForm, setShowForm]=useState()
  const [allEmployeeLetters, setAllEmployeeLetters]= useState()
  const [employeeLetterEditRecord, setEmployeeLetterEditRecord] = useState()
  const [showViewForm, setShowViewForm]=useState()
  const [showEmployeeOfferLetterViewForm, setShowEmployeeOfferLetterViewForm]=useState()
  const [showEmployeeRelievingLetterViewForm, setShowEmployeeRelievingLetterViewForm]=useState()
  const [showRecord, setShowRecord]=useState()
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);


  const getAllEmployeeLetters= async()=>{
    try {
      const response= axios.get("/api/employee-letters")
      .then((response)=>{

          setAllEmployeeLetters(response.data.data)
      })
      .catch((err)=>{
          console.log(err);
      })

    } catch (error) {
      console.log(erroe.message);
    }
  }


  useEffect(()=>{
    getAllEmployeeLetters()


}, [])


const reloadData=()=>{
window.location.reload()
}

const handleDelete= async(employeeLetterId)=>{

  try {
    dispatch(SetLoading(true));

   const response= await axios.delete(`/api/employee-letters/${employeeLetterId}`)
      .then((response) => {
        message.success(response.data.message);
        getAllClients()

      })
      .catch((error) => {
        dispatch(SetLoading(false));
        console.log(err)
        message.success(error.data.message);
      }).finally(()=>{
        dispatch(SetLoading(false))
     })

  } catch (error) {
    dispatch(SetLoading(false));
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
  title: "Letter type",
  dataIndex: "letterType" ,
  key: 'mobileNumber',
 },
 {
  title: "Joined Date",
  dataIndex: ["user", "joinedDate"],
  key: 'joinedDate',
  render: (text) => getDateFormat(text)

 },
 {
  title: "Relieved Date",
  dataIndex:"relievedDate",
  key: 'relievedDate',
  render: (text) => getDateFormat(text)
 },
 {
  title: "Relieved Reason",
  dataIndex: "reason",
  key: 'reason',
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
          setEmployeeLetterEditRecord(record)
          setShowForm(true)
          }}
           ></Button>


        {( record?.letterType === "relieving"  || record?.letterType === "Relieving" ||record?.letterType === "RELIEVING") &&<Button  >

           <span className='ri-external-link-line'  onClick={()=>{setShowEmployeeRelievingLetterViewForm(true)
            setShowRecord(record)
           }
           }></span></Button>}

         {(record?.letterType === "offer"  || record?.letterType === "Offer" ||record?.letterType === "OFFER" )&& <Button  type="primary" style={{ background: "#feae44" }}>

           <span className='ri-external-link-line'  onClick={()=>{setShowEmployeeOfferLetterViewForm(true)
            setShowRecord(record)
           }
           }></span></Button>}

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
     {/* {loading&&<Loader/>} */}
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
            dataSource={allEmployeeLetters}
            pagination={false}
            scroll={{
            y: 1200,
            }}
        />
        </div>


    <EmployeeLetterForm
        showForm={showForm}
        setShowForm = {setShowForm}
        reloadData={()=>getAllEmployeeLetters()}
        employeeLetterEditRecord= {employeeLetterEditRecord}
    />

    <EmployeeOfferLetterView
        showEmployeeOfferLetterViewForm={showEmployeeOfferLetterViewForm}
        setShowEmployeeOfferLetterViewForm = {setShowEmployeeOfferLetterViewForm}
        reloadData={()=>getAllEmployeeLetters()}
        showRecord= {showRecord}
    />
    <EmployeeRelievingLetterView
        showEmployeeRelievingLetterViewForm={showEmployeeRelievingLetterViewForm}
        setShowEmployeeRelievingLetterViewForm = {setShowEmployeeRelievingLetterViewForm}
        reloadData={()=>getAllEmployeeLetters()}
        showRecord= {showRecord}
    />
  
    </div>
  )

}
