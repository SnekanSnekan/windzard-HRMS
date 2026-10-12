"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message, Avatar} from "antd"
import {NoticeForm} from "../../components/NoticeForm"
//import type { ColumnsType } from 'antd/es/table';
import axios from 'axios';
import {getDateFormat} from "../../helpers/dateAndTimeFormatting"
import Loader from '../../components/Loader'
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../../redux/loadersSlice";


function Notices() {
  const [showForm, setShowForm] = useState(false);
  const [allNotices, setAllNotices] = useState([]);
  const [noticeRecord, setNoticeRecord] = useState();
  const { loading } = useSelector((state) => state.loaders);
  const dispatch = useDispatch();
  



  const getallNotices = async ()=>{
  
    const response= await axios.get("/api/notices")
    .then((response) => {
      setAllNotices(response.data.data);
      message.info("notices List Refreshed");
     
    })
    .catch((err) => {
      console.log(err)
      message.error(err);
    })
  
   }
 
   useEffect( ()=>{
         

    getallNotices()
  
      }, [])



  
  
  
      const handleDelete= async(noticeId)=>{
  
      console.log(noticeId);
        try {
        
         const response= await axios.delete(`/api/notices/${noticeId}`)
            .then((response) => {
              setShowForm(false);
              message.success(response.data.message);
             getallNotices()
  
            })
            .catch((err) => {
              console.log(err)
              message.error(err.message);
            }
            )
          
        } catch (error) {
          console.log(error);
        }
        
      
  
      //   try {
          
      //     const res= await axios.delete(/`api/notices?id=${id}`, )
      //     .then((response) => {
      //       message.success("event Deleted Successfully");
           
      //     })
      //     .catch((err) => {
      //       console.log(err)
      //       message.error(err);
      //     })
      //  } catch(error) {
      //     message.error(error.message);
          
      //   }
      
    }
  
  
  const columns= [
       {
        title: 'S.No',
        render: (text, record, index) => index + 1,
       },
       { 
      
        title: 'Files',
       dataIndex: 'files', 
       key: 'files', 
       render: files => files.map(
        file => 
        
        <Avatar.Group>
        <a href={file} target="_blank" rel="noopener noreferrer" download >
        <Avatar
         src="/uploads/fileview.png" />
          
        </a>
       
        
      </Avatar.Group>
        
        )
      },
      
       {
        title: "Name",
        dataIndex: "name", 
        key: 'name',
       },
      
       {
        title: "Description",
        dataIndex: "description", 
        key: 'description',
       },
      
    
       { title: 'Departments',
       dataIndex: 'departments',
       key: 'departments', 
       //render: departments => departments.join(', ')
       render: departments => departments?.map(department => department.name).join(', ')
      },
       { title: 'Company',
       dataIndex: 'clients', 
       key: 'clients', 
       //render: clients => clients.join(', ')
      render: clients => clients?.map(client => client.clientName).join(', ')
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
                setNoticeRecord(record)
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
        Add Notice
      </Button>
    </div>

    
    <div className="table-container" >
        <Table 
        columns={columns}
      
        dataSource={allNotices}
        pagination={false}
        scroll={{
        y: 1200,
        }}
    />
    

    </div>

  
<NoticeForm
   showForm={showForm}
   setShowForm = {setShowForm}
  reloadData={()=>getallNotices()}
  noticeRecord= {noticeRecord}
/>
</div>
  )
}

export default Notices