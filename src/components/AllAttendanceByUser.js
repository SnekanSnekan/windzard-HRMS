"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import axios, { all } from 'axios';
import { useRouter, useParams } from "next/navigation";
import moment from "moment";
import { useSelector } from 'react-redux';
import { useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'


export default function AllAttendanceByUser() {
    const [allAttendance, setAllAttendance] = useState([]);
    const { currentUser } = useSelector((state) => state.users);
    const dispatch = useDispatch();
    const { loading } = useSelector((state) => state.loaders);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const isAdmin= currentUser?.userType ==="employer" || currentUser?.role ==="admin" 

        useEffect( ()=>{

          const getAllAttendance = async ()=>{

            try {
             
              const attendanceId =currentUser._id
          
              if(isAdmin){
                dispatch(SetLoading(true));
                const response= await axios.get(`/api/attendance/todayattendance/`)
                .then((response) => {
                  setAllAttendance(response.data.data);
                  message.info(response.data.message);
                
                })
                .catch((err) => {
                  dispatch(SetLoading(false));
                  console.log(err)
                  message.error(err);
                })
            
              }else{
                dispatch(SetLoading(true));
                const response= await axios.get(`/api/attendance/${attendanceId}`)
                .then((response) => {
                  setAllAttendance(response.data.data);
                  message.info(response.data.message);
                
                })
                .catch((err) => {
                  dispatch(SetLoading(false));
                  console.log(err)
                  message.error(err);
                })
            
              }  
              
            } catch (error) {
              dispatch(SetLoading(false));

              message.error(error?.message);
              
              
            }finally{
              dispatch(SetLoading(false));
            }

           
          }
          getAllAttendance()

        }, [])

       
    
        // const columns = [
        //     {
        //       title: "S.No",
        //       render: (text, record, index) => index + 1,
        //       width: 80,
        //       fixed: "left",
              
        //     },
        //     {
        //       title: "Date",
        //       dataIndex: "date",
        //       key: "date",
        //       width: 130,
        //       render: (text) => moment(text).format("DD-MM-YYYY"),
        //     },
        //     {
        //       title: "User",
        //       dataIndex: ["user", "firstName"], // This is the way to get the nested object data. First is the" object name "and second is the "key name"
        //       key: "firstName",
        //       width: 130,
        //       render: (text) => text || '-'
        //     },
           
        //     {
        //       title: "OfficeIn ",
        //       dataIndex: "officeIn",
        //       key: "officeIn",
        //       width: 130,
        //       render: (text) => text ? moment(text).format("hh:mm:ss A"): '-',
        //     },
        //     {
        //       title: "Lunch In ",
        //       dataIndex: "lunchIn",
        //       key: "lunchIn",
        //       width: 130,
        //        render: (text) => text ? moment(text).format("hh:mm:ss A"): '-',
        //     },
        //     {
        //       title: "Lunch Out  ",
        //       dataIndex: "lunchOut",
        //       key: "lunchOut",
        //       width: 150,
        //        render: (text) => text ? moment(text).format("hh:mm:ss A"): '-',
        //     },
        //     {
        //       title: "Break In ",
        //       dataIndex: "breakIn",
        //       key: "industry",
        //       width: 130,
        //        render: (text) => text ? moment(text).format("hh:mm:ss A"): '-',
        //     },
        //     {
        //       title: "Break Out  ",
        //       dataIndex: "breakOut",
        //       key: "breakOut",
        //       width: 130,
        //        render: (text) => text ? moment(text).format("hh:mm:ss A"): '-',
        //     },
        //     {
        //       title: "OfficeOut ",
        //       dataIndex: "officeOut",
        //       key: "officeOut",
        //       width: 130,
        //        render: (text) => text ? moment(text).format("hh:mm:ss A"): '-',
        //     },
        //     {
        //       title: " Work Hours",
        //       dataIndex: "totalWorkingHours",
        //       key: "totalWorkingHours",
        //       width: 130,
        //       render: (text) => text || '-'
        //     },
        //     {
        //       title: "IP Address",
        //       dataIndex: "ipAddress",
        //       key: "ipAddress",
        //       width: 130,
        //       render: (text) => text || '-'
        //     },
        
        //     {
        //       title: "Status",
        //       dataIndex: "status",
        //       key: "status? Present:Absent",
        //       width: 130,
        //       render: (text) => text || '-'
        //     },
            
        //   ];


        const columns = [
          {
            title: "S.No",
            render: (text, record, index) => index + 1,
            width: 80,
            fixed: "left",
          },
          {
            title: "Date",
            dataIndex: "date",
            key: "date",
            width: 130,
            render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("DD-MM-YYYY") : '-',
          },
          {
            title: "User",
            dataIndex: ["user", "firstName"],
            key: "firstName",
            width: 130,
            render: (text) => text || '-'
          },
          {
            title: "OfficeIn",
            dataIndex: "officeIn",
            key: "officeIn",
            width: 130,
            render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
          },
          {
            title: "Lunch In",
            dataIndex: "lunchIn",
            key: "lunchIn",
            width: 130,
            render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
          },
          {
            title: "Lunch Out",
            dataIndex: "lunchOut",
            key: "lunchOut",
            width: 150,
            render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
          },
          {
            title: "Break In",
            dataIndex: "breakIn",
            key: "breakIn",
            width: 130,
            render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
          },
          {
            title: "Break Out",
            dataIndex: "breakOut",
            key: "breakOut",
            width: 130,
            render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
          },
          {
            title: "OfficeOut",
            dataIndex: "officeOut",
            key: "officeOut",
            width: 130,
            render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
          },
          {
            title: "Work Hours",
            dataIndex: "totalWorkingHours",
            key: "totalWorkingHours",
            width: 130,
            render: (text) => text || '-'
          },
          {
            title: "IP Address",
            dataIndex: "ipAddress",
            key: "ipAddress",
            width: 130,
            render: (text) => text || '-'
          },
          {
            title: "Status",
            dataIndex: "status",
            key: "status",
            width: 130,
            render: (text, record) => record.totalWorkingHours ? 'Present' : 'Absent',
          },
        ];
        
    
          
    // Search, PageSize and Pagination
    const handleTableSearchAndPageSize  = (pagination, searchQuery) => {
    
      setCurrentPage(pagination.current);
      setPageSize(pagination.pageSize);

    };

      return (
    
        <div class="min-h-60 flex flex-col bg-white border shadow-sm rounded-xl  mb-[50px]">
        <div class="flex flex-auto flex-col justify-center items-center p-4 md:p-5">
          <div class="flex justify-center">
            
            
            <div className="table-container" >
                <Table 
                columns={columns}
              
                dataSource={allAttendance}
                bordered
                size="small"
                align="left"
                onChange={handleTableSearchAndPageSize}
                pagination={{ current: currentPage, pageSize: pageSize }}
                scroll={{
                y: 1200,
                }}
            />
            
    
            </div>
      
          
        </div>
        </div>
        </div>
      )
}


