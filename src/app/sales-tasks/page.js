"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import {SalesTaskAddForm} from "../../components/SalesTaskAddForm"
import {SalesTaskEditForm} from "../../components/SalesTaskEditForm"
import axios from 'axios';
import {getDateFormat} from "../../helpers/dateAndTimeFormatting"
import Image from 'next/image'
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'


function SaleTasks() {
  const [showForm, setShowForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [allTasks, setAllTasks] = useState();
  const [taskRecord, setTaskRecord] = useState();
  const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);
  const [allClients, setAllClients]= useState([])
  const [allStatus, setAllStatus] = useState();
  const { currentUser } = useSelector((state) => state.users);
  const isAdmin= currentUser?.userType==="employer"


  //  const getAllTasks = async ()=>{
  //         await axios.get("/api/salestasks")
  //         .then((response) => {
      
  //           {  
  //             dispatch(SetLoading(true));
  //           }
  //           if(response.data.data.length===0){
  //             message.info("No Tasks Found");
  //           }
  //           else{
  //             setallTasks(response.data.data);
  //           }
  //         })
  //         .catch((err) => {
  //           {  
  //             dispatch(SetLoading(false));
  //           }
  //           console.log(err)
  //           message.error(err);
  //         }).finally(()=>{
  //           dispatch(SetLoading(false))
  //        })
        
  //        }

         const getAllSalesTasks = async ()=>{

          const taskId =currentUser._id
        
          if(isAdmin){
        
            await axios.get(`/api/sales-tasks`)
            .then((response) => {
              dispatch(SetLoading(true));
              setAllTasks(response.data.data);
              message.info(response.data.message);
              console.log(alltasks, 'AllTasks');
             
            })
            .catch((err) => {
              dispatch(SetLoading(false));
              console.log(err)
              message.error(err);
            }).finally(()=>{
              dispatch(SetLoading(false))
           })
        
          }else{

            const salesTaskId =currentUser._id
            await axios.get(`/api/sales-tasks/${salesTaskId}`)
            .then((response) => {
              dispatch(SetLoading(true));
              setAllTasks(response.data.data);
              message.info(response.data.message);
             
            })
            .catch((err) => {
              dispatch(SetLoading(false));
              console.log(err)
              message.error(err);
            }).finally(()=>{
              dispatch(SetLoading(false))
           })
        
          }
        
         }
     

         const getAllClients  = async () => {
          try {
          await axios.get("/api/clients")
            .then((response) => {
              setAllClients(response?.data?.data);
              message.info("Got All The Clients");
             
            })
            .catch((error) => {
              message.error(error.message);
            })
          } catch (error) {
            message.error(error.message);
          }
        };
    
        const getAllStatus  = async () => {
          
          try {
          await axios.get(`/api/sales-tasks/status/`)
            .then((response) => {
              setAllStatus(response?.data?.data);
              message.info("Got All The Status");
             
            })
            .catch((error) => {
              message.error(error.message);
            })
          } catch (error) {
            message.error(error.message);
          }
        };
      useEffect( ()=>{

        getAllClients()
        getAllStatus()
        getAllSalesTasks()

        console.log("Task Record",taskRecord)
  
        
      }, [taskRecord])
  
  
      const handleDelete= async(salesTaskId)=>{
  
      console.log(salesTaskId);
        try {
        
         const response= await axios.delete(`/api/sales-tasks/${salesTaskId}`)
            .then((response) => {
              
                dispatch(SetLoading(true));
              
              setShowForm(false);
              message.success(response.data.message);
             getAllSalesTasks()
  
            })
            .catch((err) => {
              dispatch(SetLoading(false));
              console.log(err)
              message.error(err.message);
            }
            )
          
        } catch (error) {
          dispatch(SetLoading(false));
          console.log(error);
        } finally{
          dispatch(SetLoading(false));
        }
      
      
    }


    const columns = [ 
  
      {
        title: 'No',
        width: 80,
        fixed: 'left',
        render: (text, record, index) => index + 1,
       },
    
      {
        title: "File",
         dataIndex: "files", 
         key: 'files',
        
        fixed: 'left',
        render: (text, record) => (
          
          <div>
         <a  href={record.files} target="_blank" rel="noopener noreferrer" download >
      
        <Image
           src="/uploads/004-folders.png"
              alt="Folder Logo"
           
              width={40}
              height={40}
              priority
        />
         </a> 
          </div>
        )
  
  
      },
     
      {
        title:  "Date",
        dataIndex: "date",
        render: (text) => getDateFormat(text),
      },
      {
        title: "Client Name",
        dataIndex: ["client","clientName"],  
        key: 'clientName',
       
       },
      {
        title: "Client Email",
        dataIndex: ["client","email"],  
        key: 'email',
       
       },
      {
        title: "Client Mobile",
        dataIndex: ["client","mobile"],  
        key: 'mobile',
       
       },
      {
        title: "Assigned To",
        dataIndex: ["assignedTo","firstName"],  
        key: 'assignedTo',
       
       },
      {
        title: "Assigned By",
        dataIndex: ["assignedBy","firstName"],  
        key: 'assignedBy',
       
       },
      
      {
        title: "Status",
        dataIndex: ["salesStatus","name"],  
        key: 'name',
       
       },
      
      {
        title: "Remarks",
        dataIndex: "remarks",
         key: '15',  
        render: (text) => (
          <div style={{ width: '75%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {text}
          </div>
        ),
       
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
                setTaskRecord(record)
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
    
    ];
  
  
  return (
    <div>
     {loading&&<Loader/>}
    <div className="flex justify-end mb-5">
      <Button
        type="default"
        onClick={() => setShowForm(true)}
    
      >
        Add Task
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}
        dataSource={allTasks}
        pagination={true}
        scroll={{
        y: 1200,
        }}
    />
    

    </div>

<SalesTaskAddForm
   showForm={showForm}
   setShowForm = {setShowForm}
  reloadData={()=>getAllSalesTasks()}
  allStatus={allStatus}
  allClients={allClients}
/>

<SalesTaskEditForm
   showEditForm={showEditForm}
   setShowEditForm = {setShowEditForm}
  reloadData={()=>getAllSalesTasks()}
  taskRecord= {taskRecord}
  allStatus={allStatus}
  allClients={allClients}
/>
</div>
  )
}

export default SaleTasks