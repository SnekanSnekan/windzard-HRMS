"use client"
import React, { useEffect, useState } from "react";
import { Table, Button, Popconfirm, message, Divider , Input, Row, Col, AutoComplete} from "antd";
import AttendanceForm  from "../../components/AttendanceForm";
import moment from "moment";
import axios from "axios";
import Loader from '../../components/Loader'
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../../redux/loadersSlice";



export default function Attendance() {
    const [showForm, setShowForm] = useState(false);
    const [allAttendance, setAllAttendance] = useState([]);
    const [attendanceRecord, setAttendanceRecord] = useState(false);
    const { currentUser } = useSelector((state) => state.users);
    const [searchText, setSearchText] = useState('');
    const [searchEmail, setSearchEmail] = useState('');
    const [searchStatus, setSearchStatus] = useState('');
    const [userCode, setUserCode] = useState('');
    const [users, setUsers]= useState()
    const { loading } = useSelector((state) => state.loaders);
    const dispatch = useDispatch();




    const getAllUsers = async ()=>{
      dispatch(SetLoading(true));
      const response= await axios.get("/api/users")
      .then((response) => {
        setUsers(response.data.data);
        message.info("Users List Refreshed");
       
      })
      .catch((err) => {
        dispatch(SetLoading(false));
        console.log(err)
        message.error(err);
      })
      .finally(() => {
        dispatch(SetLoading(false));
     })

  }

   const getAllAttendance = async ()=>{
    dispatch(SetLoading(true));
      const response= await axios.get("/api/attendance")
      .then((response) => {
        setAllAttendance(response.data.data);
        message.info("Attendance List Refreshed");
       
      })
      .catch((err) => {
        dispatch(SetLoading(false));
        console.log(err)
        message.error(err);
      })
      .finally(() => {
        dispatch(SetLoading(false));
     })

  }
  
 
    useEffect(() => {

        getAllAttendance()
        getAllUsers()


    }, []);
  
  

    const handleDelete= async(attendanceId)=>{
      try {
        const response= await axios.delete(`/api/attendance/${attendanceId}`)
        .then((response) => {
          console.log(response);
          message.success('Record deleted Successfully');
          setShowForm(false);
          getAllAttendance();
         
        })
        .catch((error) =>{
          message.error(error.message);
  
        });
     } catch(error) {
        message.error(error.message)
        
      }
    
    }


    const onChange = (pagination, filters, sorter, extra) => {
      if(filters.email){
    
      setSearchEmail(filters.email);
    }else{
      setSearchEmail('')  
    }

      if(filters.userCode){
    
      setUserCode(filters.userCode);
    }else{
      setUserCode('')  
    }
      if(filters.date){
    
      setSearchText(filters.date);
    }else{
      setSearchText('')  
    }

    if(filters.status){
    
      setSearchStatus(filters.status);
    } else{
      setSearchStatus('')  
    }
  }

  
    // const columns = [
    //   {
    //     title: "S.No",
    //     render: (text, record, index) => index + 1,
    //     width: 80,
    //     fixed: "left",
    //   },
    //   // {
    //   //   title: "Date",
    //   //   dataIndex: "date",
    //   //   key: "date",
    //   //  align: 'left',
    //   //   render: (text) => moment(text).format("DD-MM-YYYY"),
    //   //   defaultSortOrder: 'descend',
    //   //      sorter: (a, b) => a.date - b.date,   // this method is for numbers

    //   //    // sorter: (a, b) => a.clientName.localeCompare(b.clientName),  // this tis to sort string
    //   // },

    //   {
    //     title: 'Date',
    //     dataIndex: 'date',
    //     key: 'date',
    //    align: 'left',
    //     render: (text) => moment(text).format('DD-MM-YYYY'),
    //     filteredValue: [searchText],
        
    //       onFilter: (value, record)=>{
    //         const monthName = moment(record.date).format('MMMM-YYYY').toLowerCase();
    //         return String(record.date).toLowerCase().includes(value.toLowerCase())  ||
    //         monthName.includes(value.toLowerCase())  ||
    //          String(record.email).toLowerCase().includes(value.toLowerCase()) 

    //       },
    //     defaultSortOrder: 'descend',
    //     sorter: (a, b) => {
    //       // Parse the dates using moment for comparison
    //       const dateA = moment(a.date);
    //       const dateB = moment(b.date);
    //       // Compare the parsed dates
    //       return dateA.isBefore(dateB) ? -1 : dateA.isAfter(dateB) ? 1 : 0;
    //     },
    //   },

    //   {
    //     title: "Month",
    //     dataIndex: "date",
    //     key: "date",
    //    align: 'left',
    //     render: (text) => moment(text).format("MMMM-YYYY"),
       
    //     defaultSortOrder: 'descend',
    //        sorter: (a, b) => a.date - b.date,   // this method is for numbers

    //     // Filter Search Logic
    //     filters: allAttendance?.map((attendance, index) => ({
    //       text: moment(attendance.date).format("MMMM-YYYY"),
    //       value: attendance.date,
    //       key:index
    //     })),
  
    //     filterSearch: true,
    //     onFilter: (value, record) => record.date.startsWith(value),
    //      filterMultiple: false,
    //    filteredValue: [searchText] ,

    //    // Filter Search Logic Ends Here
    //   },
    //   {
    //     title: "User Code",
    //     dataIndex: ["user", "userCode"], 
    //     key: "userCode",
    //    align: 'left',
    //     // filteredValue: [userCode], // Apply the filteredValue state to filter the table
    //     // onFilter: (value, record) => {
    //     //   return String(record.user?.userCode).toLowerCase().includes(value.toLowerCase());
    //     // },
        
    //    filters: users?.map((user, index) => ({
    //     text: user?.userCode,
    //     value: user?.userCode,
    //     key:index
    //   })),

    //   filterSearch: true,
    //   onFilter: (value, record) => record.user?.userCode.startsWith(value),
    //    filterMultiple: false,
    //    filteredValue: [userCode] ,
    //     sorter: (a, b) => a.user?.userCode.localeCompare(b.user?.userCode),
    //   }, 
      
      

    //   // {
    //   //   title: "User",
    //   //   dataIndex: ["user", "email"], 
    //   //   key: "email",
    //   //  align: 'left',
    //   //   filteredValue: [searchEmail], // Apply the filteredValue state to filter the table
    //   //   onFilter: (value, record) => {
    //   //     return String(record.user?.email).toLowerCase().includes(value.toLowerCase());
    //   //   },
    //   //   sorter: (a, b) => a.user?.email.localeCompare(b.user?.email),
    //   // },      

    //   {
    //    title: "User",
    //    dataIndex: ["user", "email"], 
    //    key: "email",
    //    align: 'left',
        
       
    //    filters: users?.map((user, index) => ({
    //        text: user?.email,
    //        value: user?.email,
    //        key:index
    //      })),

    //      filterSearch: true,
    //      onFilter: (value, record) => record.user?.email.startsWith(value),
    //       filterMultiple: false,
    //     filteredValue: [searchEmail] ,
    //      // Apply the filteredValue state to filter the table
    //    //  onFilter: (value, record) => {
    //     // return String(record.user?.email).toLowerCase().includes(value.toLowerCase());
    //   //  return record.user?.email.includes(value);

        
        
    //     // },
    //      sorter: (a, b) => a.user?.email.localeCompare(b.user?.email),
    //    },
    //   {
    //     title: "OfficeIn ",
    //     dataIndex: "officeIn",
    //     key: "officeIn",
    //    align: 'left',
    //     render: (text) => moment(text).format("hh:mm:ss A"),
    //   },
    //   {
    //     title: "Lunch In ",
    //     dataIndex: "lunchIn",
    //     key: "lunchIn",
    //    align: 'left',
    //     render: (text) => moment(text).format("hh:mm:ss A"),
    //   },
    //   {
    //     title: "Lunch Out  ",
    //     dataIndex: "lunchOut",
    //     key: "lunchOut",
    //     width: 150,
    //     render: (text) => moment(text).format("hh:mm:ss A"),
    //   },
    //   {
    //     title: "Break In ",
    //     dataIndex: "breakIn",
    //     key: "industry",
    //    align: 'left',
    //     render: (text) => moment(text).format("hh:mm:ss A"),
    //   },
    //   {
    //     title: "Break Out  ",
    //     dataIndex: "breakOut",
    //     key: "breakOut",
    //    align: 'left',
    //     render: (text) => moment(text).format("hh:mm:ss A"),
    //   },
    //   {
    //     title: "OfficeOut ",
    //     dataIndex: "officeOut",
    //     key: "officeOut",
    //    align: 'left',
    //     render: (text) => moment(text).format("hh:mm:ss A"),
    //   },
    //   {
    //     title: " Work Hours",
    //     dataIndex: "totalWorkingHours",
    //     key: "totalWorkingHours",
    //    align: 'left',
    //   },
    //   {
    //     title: "IP Address",
    //     dataIndex: "ipAddress",
    //     key: "ipAddress",
    //    align: 'left',
    //   },
  
    //   {
    //     title: "Status",
    //     dataIndex: "status",
    //     key: "status",
    //    align: 'left',
    //    filters: [
    //     {
    //       text: 'Present',
    //       value: 'Present',
    //     },
    //     {
    //       text: 'Absent',
    //       value: 'absent',
    //     },
    //   ],
    //   filterMultiple: false,

    //   filterSearch: true,
    //   onFilter: (value, record) => record.status.startsWith(value),
    //   filteredValue: [searchStatus] ,
     
    //   },
    //   {
    //     title: "Action",
    //     key: "operation",
    //     fixed: "right",
    //     width: 150,
    //     render: (text, record) => {
    //       return (
    //         <div className="flex gap-4">
    //           <Button className="ri-pencil-line"  onClick={()=>{
    //             setAttendanceRecord(record)
    //             setShowForm(true)} } >
                  
    //             </Button>
  
    //           <Popconfirm
    //             title="Are you sure you want to delete this record?"
    //             onConfirm={()=>handleDelete(record._id)}
    //             okText="Yes"
    //             cancelText="No"
    //           >
    //             <Button
    //             type="primary" danger 
    //             className="ri-delete-bin-line"
    //             ></Button>
    //           </Popconfirm>
    //         </div>
    //       );
    //     },
    //   },
    // ];





    const columns = [
      {
        title: "S.No",
        render: (text, record, index) => index + 1,
        width: 80,
        fixed: "left",
      },
      {
        title: 'Date',
        dataIndex: 'date',
        key: 'date',
        align: 'left',
        render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format('DD-MM-YYYY') : '-',
        filteredValue: [searchText],
        onFilter: (value, record) => {
          const monthName = moment(record.date).format('MMMM-YYYY').toLowerCase();
          return String(record.date).toLowerCase().includes(value.toLowerCase()) ||
            monthName.includes(value.toLowerCase()) ||
            String(record.email).toLowerCase().includes(value.toLowerCase())
        },
        defaultSortOrder: 'descend',
        sorter: (a, b) => {
          const dateA = moment(a.date);
          const dateB = moment(b.date);
          return dateA.isBefore(dateB) ? -1 : dateA.isAfter(dateB) ? 1 : 0;
        },
      },
      {
        title: "Month",
        dataIndex: "date",
        key: "date",
        align: 'left',
        render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("MMMM-YYYY") : '-',
        defaultSortOrder: 'descend',
        sorter: (a, b) => a.date - b.date,
        filters: allAttendance?.map((attendance, index) => ({
          text: moment(attendance.date).format("MMMM-YYYY"),
          value: attendance.date,
          key: index
        })),
        filterSearch: true,
        onFilter: (value, record) => record.date.startsWith(value),
        filterMultiple: false,
        filteredValue: [searchText],
      },
      {
        title: "User Code",
        dataIndex: ["user", "userCode"],
        key: "userCode",
        align: 'left',
        filters: users?.map((user, index) => ({
          text: user?.userCode,
          value: user?.userCode,
          key: index
        })),
        filterSearch: true,
        onFilter: (value, record) => record.user?.userCode.startsWith(value),
        filterMultiple: false,
        filteredValue: [userCode],
        sorter: (a, b) => a.user?.userCode.localeCompare(b.user?.userCode),
      },
      {
        title: "User",
        dataIndex: ["user", "email"],
        key: "email",
        align: 'left',
        filters: users?.map((user, index) => ({
          text: user?.email,
          value: user?.email,
          key: index
        })),
        filterSearch: true,
        onFilter: (value, record) => record.user?.email.startsWith(value),
        filterMultiple: false,
        filteredValue: [searchEmail],
        sorter: (a, b) => a.user?.email.localeCompare(b.user?.email),
      },
      {
        title: "OfficeIn",
        dataIndex: "officeIn",
        key: "officeIn",
        align: 'left',
        render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
      },
      {
        title: "Lunch In",
        dataIndex: "lunchIn",
        key: "lunchIn",
        align: 'left',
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
        key: "industry",
        align: 'left',
        render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
      },
      {
        title: "Break Out",
        dataIndex: "breakOut",
        key: "breakOut",
        align: 'left',
        render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
      },
      {
        title: "OfficeOut",
        dataIndex: "officeOut",
        key: "officeOut",
        align: 'left',
        render: (text) => moment(text, moment.ISO_8601, true).isValid() ? moment(text).format("hh:mm:ss A") : '-',
      },
      {
        title: "Work Hours",
        dataIndex: "totalWorkingHours",
        key: "totalWorkingHours",
        align: 'left',
      },
      {
        title: "IP Address",
        dataIndex: "ipAddress",
        key: "ipAddress",
        align: 'left',
      },
      {
        title: "Status",
        dataIndex: "status",
        key: "status",
        align: 'left',
        filters: [
          {
            text: 'Present',
            value: 'Present',
          },
          {
            text: 'Absent',
            value: 'absent',
          },
        ],
        filterMultiple: false,
        filterSearch: true,
        onFilter: (value, record) => record.status.startsWith(value),
        filteredValue: [searchStatus],
      },
      {
        title: "Action",
        key: "operation",
        fixed: "right",
        width: 150,
        render: (text, record) => {
          return (
            <div className="flex gap-4">
              <Button className="ri-pencil-line" onClick={() => {
                setAttendanceRecord(record);
                setShowForm(true);
              }}>
              </Button>
              <Popconfirm
                title="Are you sure you want to delete this record?"
                onConfirm={() => handleDelete(record._id)}
                okText="Yes"
                cancelText="No"
              >
                <Button
                  type="primary" danger
                  className="ri-delete-bin-line"
                ></Button>
              </Popconfirm>
            </div>
          );
        },
      },
    ];
    
  
    const isAdmin= currentUser?.userType==="employer"


    const handleReset = () => {
      setSearchText('');
      setSearchEmail('');
      setUserCode('');
    };
    return (

      <div>
       {loading&&<Loader/>}
       
        <div className="flex justify-end mb-5">
          {/* {isAdmin && (
            <Button type="default" onClick={() => setShowForm(true)}>
              Add Record
            </Button>
          )} */}

        </div>
       
       
      <Row>

      <Col span={6}>
      <label>Search by Month: </label>

        <AutoComplete
        style={{width:'350px', margin:'0 8px 8px 0',}}
             placeholder='Ente your Month here'
             onSearch={(value)=>{
              setSearchText(value)
             }}

             onChange={(value)=>{
              setSearchText(value)

             }}

             //strip the year from the date and set only MMMM value in the onchange vaue



          options={allAttendance?.map((data, index) => ({
          value: moment(data.date).format("MMMM-YYYY"),
          key: index,
      
          }))

        }
     

        value={searchText}

        filterOption={(inputValue, option) =>
          option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
        } />
        
         </Col>

            <Col span={6}>
            <label>Search by Email: </label>
       <AutoComplete
        placeholder="Enter email to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
           //setSearchEmail(value)
            console.log("searchEmail", searchEmail)
            
            }

            
       
        }
      
        
        onChange={(value) => setSearchEmail(value)}
        
        options={users?.map((user, index) => ({
          value: user?.email,
          key: index,
        }))
        }

        value={searchEmail}

        filterOption={(inputValue, option) =>
          option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
        }

      />
      </Col>

    <Col span={6}>
    <label>Search by User Code: </label>
       {/* <Input
        placeholder="Enter User Code to filter"
        onSearch={(value) => setUserCode(value)}
        onChange={(e) => setUserCode(e.target.value)}
        value={userCode}
      /> */}
      
      <AutoComplete
        style={{width:'350px', margin:'0 8px 8px 0',}}
             placeholder='Enter your User Code here'
             onSearch={(value)=>{
              setUserCode(value)
             }}

             onChange={(value)=>{
              setUserCode(value)

             }}

             options={users?.map((user, index) => ({
          value: user?.userCode,
          key: index,
        }))
        }

        value={userCode}

        filterOption={(inputValue, option) =>
          option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
        }

            />
      </Col>

      <Col span={6}>
      
        <Button  style={{width:'350px', margin : '15px 8px 20px 0px',}}  onClick={handleReset}>Reset</Button>
      </Col>
      </Row>



        <div className="table-container">
          <Table
            columns={columns}
            dataSource={allAttendance}
            pagination={false}
            onChange={onChange}
            bordered
            size="small"
            align="left"
            scroll={{
              y: 1200,
            }}
            loading={Loader}
          />
        </div>
  
        <AttendanceForm
          showForm={showForm}
          setShowForm={setShowForm}
          attendanceRecord={attendanceRecord}
          reloadData={()=>getAllAttendance()}
        />
      </div>
    );
}
