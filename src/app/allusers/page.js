"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message, Badge, Tag, Avatar} from "antd"
import axios from 'axios';
import { useRouter, useParams } from "next/navigation";
import {getDateFormat} from "../../helpers/dateAndTimeFormatting"
import Loader from '../../components/Loader'
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../../redux/loadersSlice";
import {UserForm} from "../../components/UserForm"
import {UserEditForm} from "../../components/UserEditForm"



export default function AllUsers() {
  
    const [allUsers, setAllUsers] = useState([]);
    const [userRecord, setUserRecord] = useState();
    const { currentUser } = useSelector((state) => state.users);
      const [files, setFiles] = useState([]); 
  const CLOUD_NAME = 'dwhhx2vhc';
  const UPLOAD_PRESET = 'test-cloudinary-uploads';
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);
  const [showUserForm, setShowUserForm] = useState(false);
  const [showUserEditForm, setShowUserEditForm] = useState(false);
    
     
  const getAllUsers = async () => {
    try {
      dispatch(SetLoading(true));
      const response = await axios.get("/api/users/allusers");
    
      setAllUsers(response.data.data);
      message.info("Users List Refreshed");
    } catch (error) {
      dispatch(SetLoading(false));
      console.log(error);
      message.error(error);
    }finally{
      dispatch(SetLoading(false));
    }
  };
     
  
    useEffect(() => {
       getAllUsers();
    }, []);
    
   

    
        const handleDelete = async (userId) => {
          console.log("userId", userId);
          try {
            dispatch(SetLoading(true));
            const res = await axios.delete(`/api/users/${userId}`);
            message.success(res.data.message);
           getAllUsers();
          } catch (error) {
            dispatch(SetLoading(false));
            message.error(error.message);
          }
          finally{
            dispatch(SetLoading(false));
          }
        };
    

        function getDateFormat(dateString, includeTime = false) {
          const date = new Date(dateString);
          let formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;

          if (includeTime) {
            formattedDate += `T${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
          }

          return formattedDate;
        }
    
    
      const columns =[
          
        {
            title: 'S.No',
            render: (text, record, index) => index + 1,
            width:80
         },
        {
          title: "User Code",
          dataIndex: "userCode", 
          key: 'userCode',
          width:120
         
    
       
         },
        //  { 
      
        //   title: 'Files',
        //  dataIndex: 'files', 
        //  key: 'files', 
        //  render: files => files.map(
        //   file => 
          
        //   <Avatar.Group>
        //   <a href={file} target="_blank" rel="noopener noreferrer" download >
        //   <Avatar
        //    src="/uploads/fileview.png" />
            
        //   </a>
         
          
        // </Avatar.Group>
          
        //   )
        // },
        {
          title: "User",
          dataIndex: "firstName",
          key: 'firstName',
          render: (text, record) => `${record.firstName} ${record.lastName}`,
          onFilter: (value, record) => record.candidateName.indexOf(value) === 0,
          // sorter: (a, b) => a.candidateName.length - b.candidateName.length,
          // sortDirections: ['descend'],
        },
        {
          title: "Phone",
          dataIndex: "mobileNumber", 
         
          key: 'mobileNumber',
    
          // onFilter: (value, record) => record.candidateName.indexOf(value) === 0,
          // sorter: (a, b) => a.candidateName.length - b.candidateName.length,
          // sortDirections: ['descend'],
         },
    
         {
          title: "Email",
          dataIndex: "email",
          // render: (text) => text.toUpperCase(), 
          key: 'candidateEmail',
          width:160,
          render: (text) => text || '-'
    
         },       
        {
          title: "Department",
          dataIndex: ["department", "name"],
          key: "name",
          width:120,
          render: (text) => text || '-'
         
         },
        {
          title: "User Type",
          dataIndex: "userType",
          width:120,
          render: (text) => text || '-'
         
         },
           
         {
           title: "Joined Date",
           dataIndex: "joinedDate", 
           width:160,
           render: (text) => text? getDateFormat(text) : "-"  
           
          },
          {
            title: " Status",
            dataIndex: "activeStatus",
            key: 'activeStatus',
            width:"120px",
              render: (text, ) => (
                text?
                <Badge
                status={text === 'active' ? 'success' : 'error'}
                text={text === 'active' ? 'Active' : 'Inactive'}
                style={{ color: text === 'active' ? '#52c41a' : 'red', backgroundColor: text === 'active' ? '#f6ffed' : '#fff1f0' }}
              />: '-'
              ),
        
            // render: (text) => {
            //   let statusColor = '';
            //   let statusText = '';
            //   let backgroundColor = '';
            
        
            //   if (text =='true') {
            //     statusColor = 'success'; // Green for Approved
            //     statusText = 'Active';
            //     backgroundColor= "#c6f598";
                
            //   } else(text == 'false') {
            //     statusColor = 'error'; // Red for Not Approved
            //     statusText = 'Inactive';
            //   } 
            //   return <Badge status= {statusColor} text={statusText || "Nil"}  />;
            // }
           },
       
        
          // {
          //   title: " Status",
          //   dataIndex: "activeStatus",
          //   key: 'activeStatus',
          //   render: (text) => {
          //   //  let statusColor: '#87d068' | 'error' | '#108ee9' | 'default' | 'warning' | undefined = undefined;
          //     let statusText = '';
          //     let backgroundColor = '';
    
          //     if (text == "active") {
          //       statusColor = '#87d068'; // Green for Approved
          //       statusText = 'Active';
          //     } else if (text == "inactive") {
          //       statusColor = 'error'; // Red for Not Approved
          //       statusText = 'Disabled';
          //     } else {
          //       statusColor = '#108ee9'; // Blue for inprocessing
          //       statusText = 'In Processing';
          //     }
    
          //     return <Tag color={statusColor}>{statusText}</Tag>
          //   }
          //  },
       
        {
            title: 'Action', 
            
            key: 'operation',
            fixed: 'right',
            
            render: (text, record) =>{
              return (
                <div className="flex gap-4">
      
                  <Button 
                  className="ri-pencil-line" 
                 
                   onClick={()=>{
                    setUserRecord(record)
                    setShowUserEditForm(true)
                    }} 
                     ></Button>
                  {/* <Button 
                 
                  className="ri-eye-fill" 
                  type="primary"
                   onClick={()=>{
                    setUserRecord(record)
                   // setShowUserForm(true)
                    }} 
                     ></Button> */}
    
            <Popconfirm
                title="Are you sure you want to delete this record?"
                onConfirm={() => handleDelete(record._id)}
                okText="Yes"
                cancelText="No"
              >
                <Button type="primary" danger className="ri-delete-bin-line" >
                    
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
                onClick={() => setShowUserForm(true)}
            
              >
                Add User
              </Button>
            </div>
    
            
            <div className="table-container" >
                <Table 
                  columns={columns}
                  dataSource={allUsers}
                  pagination={false}
                  bordered
                  scroll={{
                  y: 1200,
                  }}
                />
            </div>
      
          
            <UserForm
                showUserForm={showUserForm}
                setShowUserForm = {setShowUserForm}
                reloadData={()=> getAllUsers()}
                allUsers={allUsers}
            />

            <UserEditForm
                showUserEditForm={showUserEditForm}
                setShowUserEditForm = {setShowUserEditForm}
                reloadData={()=> getAllUsers()}
                userRecord= {userRecord}
                allUsers={allUsers}
            />
        </div>
      )
}
