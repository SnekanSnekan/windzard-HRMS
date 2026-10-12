"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message} from "antd"
import axios, { all } from 'axios';
import { useRouter, useParams } from "next/navigation";
import moment from "moment";
import { useSelector } from 'react-redux';


export default function ShowCurrentUserAttendances({allAttendance}) {
   // const [allAttendance, setAllAttendance] = useState([]);
    const { currentUser } = useSelector((state) => state.users);
    const isAdmin= currentUser?.userType==="employer"
  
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
              render: (text) => moment(text).format("DD-MM-YYYY"),
            },
            {
              title: "User",
              dataIndex: ["user", "email"], // This is the way to get the nested object data. First is the" object name "and second is the "key name"
              key: "email",
              width: 130,
            },
           
            {
              title: "OfficeIn ",
              dataIndex: "officeIn",
              key: "officeIn",
              width: 130,
              render: (text) => moment(text).format("hh:mm:ss A"),
            },
            {
              title: "Lunch In ",
              dataIndex: "lunchIn",
              key: "lunchIn",
              width: 130,
              render: (text) => moment(text).format("hh:mm:ss A"),
            },
            {
              title: "Lunch Out  ",
              dataIndex: "lunchOut",
              key: "lunchOut",
              width: 150,
              render: (text) => moment(text).format("hh:mm:ss A"),
            },
            {
              title: "Break In ",
              dataIndex: "breakIn",
              key: "industry",
              width: 130,
              render: (text) => moment(text).format("hh:mm:ss A"),
            },
            {
              title: "Break Out  ",
              dataIndex: "breakOut",
              key: "breakOut",
              width: 130,
              render: (text) => moment(text).format("hh:mm:ss A"),
            },
            {
              title: "OfficeOut ",
              dataIndex: "officeOut",
              key: "officeOut",
              width: 130,
              render: (text) => moment(text).format("hh:mm:ss A"),
            },
            {
              title: " Work Hours",
              dataIndex: "totalWorkingHours",
              key: "totalWorkingHours",
              width: 130,
            },
            {
              title: "IP Address",
              dataIndex: "ipAddress",
              key: "ipAddress",
              width: 130,
            },
        
            {
              title: "Status",
              dataIndex: "status",
              key: "status? Present:Absent",
              width: 130,
            },
            
          ];
    
      return (
    
        <div>
            
            
            <div className="table-container" >
                <Table 
                columns={columns}
              
                dataSource={allAttendance}
                pagination={false}
                scroll={{
                y: 1200,
                }}
            />
            
    
            </div>
      
          
        </div>
      )
}
