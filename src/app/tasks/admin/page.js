"use client"
import React, { useState, useEffect } from "react";
import { Button, Divider, Modal, Table, message, Anchor, Popconfirm, Upload  } from "antd";
import TaskFormAdmin  from "../../../components/TaskFormAdmin";
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../../redux/loadersSlice";
import { getDateFormat } from "../../../helpers/dateAndTimeFormatting";
import fileview from '../../../../public/assets/fileview.png'
import fallback from '../../../../public/assets/fallback.png'
import folders from '../../../../public/assets/004-folders.png'
import axios from "axios";
import AnchorLink from "antd/es/anchor/AnchorLink";
//import * as XLSX from 'xlsx';

export default function Tasks() {
    const [showTaskForm, setShowTaskForm] = useState(false);
    const [tasks, setTasks] = useState([]);
    const dispatch = useDispatch();
    const { currentuser } = useSelector((state) => state.users);
    const [task, setTask] = useState(null);
    const [showViewTaskDesc, setShowViewTaskDesc] = useState(false);
    const { Link } = Anchor;
    const [updateTask, setUpdateTask]= useState(null)
    const [deleteTaskId, setDeleteTaskId]= useState()
    const [showImageModal, setShowImageModal] = useState(false);
    const [selectedImage, setSelectedImage] = useState('');
    const [uploadedImagePath, setUploadedImagePath] = useState('');
    const [data, setData] = useState([]);
    const [file, setFile] = useState(null);
    const [allTasks, setAllTasks] = useState([]);
    const [allTasksByUser, setAllTasksByUser] = useState([]);

  
  
    const itsAdmin= currentuser?.role==="owner"
  
    // const getTasks = async () => {
    //   if(itsAdmin){
    //       try {
    //           dispatch(SetLoading(true));
    //           const response = await  axios.get("/api/tasks");
    //           dispatch(SetLoading(false));
    //           if (response.success) {

    //             console.log("response.data",response.data);
    //             console.log("response.data.data",response.data.data);
    //             setTasks(response.data);
               
                
    //           } else {
    //             throw new Error(response.message);
    //           }
    //         } catch (error) {
    //           dispatch(SetLoading(false));
    //           message.error(error.message);
    //         }
  
    //   }else{
    //       try {
    //           dispatch(SetLoading(true));
    //           const response = axios.get("/api/tasks", { assignedTo: currentuser?._id} );
    //           dispatch(SetLoading(false));
    //           if (response.success) {
    //             setTasks(response.data);
    //             setData(response.data);
  
                
    //           } else {
    //             throw new Error(response.message);
    //           }
    //         } catch (error) {
    //           dispatch(SetLoading(false));
    //           message.error(error.message);
    //         }
    //   }
   
    // };

      
    const getAllTasks= async ()=>{
      try {
        const response= await axios.get("/api/tasks")
        .then((response) => {
          setAllTasks(response?.data?.data);
          message.info("Tasks List Refreshed");
         
        })
        .catch((err) => {
          console.log(err)
          message.error(err?.message);
        })
        
      } catch (error) {
        console.log(error);
        
      }

     }
    const getAllTasksByUser= async ()=>{
      try {
        const response= await axios.get("/api/tasks")
        .then((response) => {
          setAllTasksByUser(response?.data?.data);
          message.info("Tasks List Refreshed");
         
        })
        .catch((err) => {
          console.log(err)
          message.error(err?.message);
        })
        
      } catch (error) {
        console.log(error);
        
      }

     }
        useEffect( ()=>{
    
          getAllTasks()
    
        }, [])
    
        const handleDelete= async(taskId)=>{
    
          try {
          
           const response= await axios.delete(`/api/tasks/${taskId}`)
              .then((response) => {
                setShowForm(false);
                message.success(response.data.message);
                getAllTasks()
    
              })
              .catch((err) => {
                console.log(err)
                message.error(err);
              })
            
          } catch (error) {
            console.log(error);
          }
          
      }
    
    
    const handleImageClick = (image) => {
      setSelectedImage(image);
      console.log("Selected Image",selectedImage);
      setShowImageModal(true);
    };
    const handleImageModalClose = () => {
      setShowImageModal(false);
    };
    
    // const onStatusUpdate = async ({ task, status }) => {
    //   try {
    //     dispatch(SetLoading(true));
    //     const response = await UpdateTask({
    //       _id: task._id,
    //       status,
    //     });
    //     if (response.success) {
    //       getTasks();
    //       message.success(response.message);
    //       // "AddNotification" comes from the apicalls and the notification are send by the employee  to the admin or owner who create this task
    //       AddNotification({
    //         title: "Task Status Updated",
    //         description: `${task.name} status has been updated to ${status}`,
    //         user: task.assignedBy._id,
    //         onClick: `/project/${project._id}`,
    //       });
    //     } else {
    //       throw new Error(response.message);
    //     }
    //     dispatch(SetLoading(false));
    //   } catch (error) {
    //     dispatch(SetLoading(false));
    //     message.error(error.message);
    //   }
    // };
  
 
  
  
    const handleFileChange = (file) => {
      setFile(file);
    };
  
    // const handleFileUpload = () => {
    //   if (file) {
    //     const reader = new FileReader();
    //     reader.onload = (e) => {
    //       const data = e.target.result;
    //       const workbook = XLSX.read(data, { type: 'binary' });
    //       const sheetName = workbook.SheetNames[0];
    //       const worksheet = workbook.Sheets[sheetName];
    //       const parsedData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  
    //       // Process parsedData and update the MongoDB database
    //       updateDatabase(parsedData);
    //     };
    //     reader.readAsBinaryString(file);
    //   } else {
    //     message.error('No file selected.');
    //   }
    // };
  
    // const updateDatabase = async (parsedData) => {
    //   try {
    //     // Iterate through the parsedData and update records in the database
    //     // You need to implement the logic to update records here
    //     // You might use axios or any other library to send PUT requests to your API
  
    //     // Example:
    //     for (const row of parsedData) {
    //       const candidateName = row[0]; // Assuming the first column is candidateName
    //       const candidateEmail = row[1]; // Assuming the second column is age
    //      // const address = row[2]; // Assuming the third column is address
  
    //       // Update the record in the database
    //       await axios.post(`/api/task-management//update-task-from-csv`, {
    //         candidateName,
    //         candidateEmail,
    //         // Include other fields as needed
    //       });
    //     }
  
    //     message.success('File uploaded and database updated successfully.');
    //   } catch (error) {
    //     console.error(error);
    //     message.error('An error occurred while updating the database.');
    //   }
    // };
  
  
    // React component for uploading and updating CSV
  // ... (same as previous code)
  
  const handleFileUpload = async () => {
    if (file) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = e.target.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const parsedData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  
        try {
          const response = await axios.put('/api/task-management//update-task-from-csv', { parsedData });
          message.success(response.data.message);
          //fetchData(); // Refresh data after update
        } catch (error) {
          console.error(error);
          message.error('An error occurred while updating the database.');
        }
      };
      reader.readAsBinaryString(file);
    } else {
      message.error('No file selected.');
    }
  };
  
  
  
  
    const handleExportCSV = () => {
      const csvData = tasks.map((item) => [
        item.candidateName,
        item.candidateEmail,
       
        // Add other fields as needed
      ]);
    
      const header = ['Name', 'Email']; // Add other headers here
      const csvContent = [header, ...csvData].map((row) => row.join(',')).join('\n');
    
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.setAttribute('download', 'exported-data.csv');
      link.click();
    };
  
 
  
   
    // Create a fixed column ant d table withe action column fixed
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
          <img
            // src={record.fileName?`/uploads/${record.fileName}`:fallback}
            src={record? record.files : fallback}
            alt={record.name}
            style={{ width: '50px',  cursor: 'pointer' }}
            onClick={() => handleImageClick(record.files)}
          
          />
         
          </div>
        )
  
  
      },
      
      {  
      title: "Name",
      dataIndex: "candidateName", 
      key: 'candidateName',
      
      filters: [
          {
            text: 'Joe',
            value: 'Joe',
          },
          
        ],
        filterMode: 'tree',
        filterSearch: true,
      sorter: (a, b) => a.candidateName.length - b.candidateName.length,
      filterMultiple: false, // Allow only one search term
      onFilter: (value, record) => record.candidateName.startsWith(value),
      filterSearch: true,
      
  },
       {
        title: "C-Email",
        dataIndex: "candidateEmail",
        key:"candidateEmail",
       
        sorter: (a, b) => a.candidateEmail.localeCompare(b.candidateEmail),
      
        
        // render: (text) => text.toUpperCase(), key: 'candidateEmail',
       
     
       },
     
      {
        title: "Interview Date",
        dataIndex: "interviewDate",
        key:"interviewDate",
        sorter: (a, b) => new Date(a.interviewDate) - new Date(b.interviewDate),
       
        render: (text) => getDateFormat(text)     
       },
     
      {
        title: "C-Phone",
        dataIndex: "candidatePhone",
        // render: (text) => text.toUpperCase(),
        key: '2',
       
       
       },
      // {
      //   title: "Alternate Phone",
      //   dataIndex: "candidateAlternatePhone",
      //   // render: (text) => text.toUpperCase(),
      //   key: '3',
       
       
      //  },
      // {
      //   title: "Interview Branch",
      //   dataIndex: "candidateBranch",
      //   key: '4',
       
       
      //  },
      // {
      //   title: "Last Company",
      //   dataIndex: "candidateLastCompany",
      //   key: '5',
       
       
      //  },
      
      // {
      //   title: "Candidate State",
      //   dataIndex: "candidateState",
      //   // render: (text) => text.toUpperCase(),
      //   key: '6',
       
       
      //  },
      // {
      //   title: "Candidate City",
      //   dataIndex: "candidateCity",
      //   // render: (text) => text.toUpperCase(),
      //   key: '7',
       
       
      //  },
      {
        title: "Clients",
        dataIndex: ["clientName","clientName"],  // This is the way to get the nested object data. First is the" object name "and second is the "key name"
        key: 'clientName',
       
       
       },
      //  {
      //    title: "Clients Industry",
      //    dataIndex: ["clientIndustry","clientIndustry"],
      //    key: 'clientIndustry',
        
         
      //   },
      //   {
      //     title: "Interview Status",
      //     dataIndex: "interviewStatus",
      //     // render: (text) => text.toUpperCase(),
      //     key: '9',
         
         
      //    },
      //   {
      //   title: "Experience In Sales",
      //   dataIndex: "experienceInSales",
      //   // render: (text) => text.toUpperCase(),
      //   key: '11',
       
       
      //  },
      // {
      //   title: "Total Years OF Exp",
      //   dataIndex: "totalExperience",
      //   // render: (text) => text.toUpperCase(),
      //   key: '12',
       
       
      //  },
      // {
      //   title: "Current CTC",
      //   dataIndex: "currentCtc",
      //   // render: (text) => text.toUpperCase(),
      //   key: '13',
       
       
      //  },
      // {
      //   title: "Expected CTC",
      //   dataIndex: "expectedCtc",
      //   // render: (text) => text.toUpperCase(),
      //   key: '14',
       
       
      // },
      {
        title: "Remarks",
        dataIndex: "remarks",
        // render: (text) => text.toUpperCase(),
         key: 'remarks',
       
        render: (text) => (
          <div style={{ width: '75%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {text}
          </div>
        ),
       
      },
      {
        title: "Assigned By",
        dataIndex: ["assignedBy", "email"],
        // render: (text) => text.toUpperCase(),
         key: 'email',
       
       
      },
      {
        title: "Assigned To",
        dataIndex: ["assignedTo", "email"],
        // render: (text) => text.toUpperCase(),
         key: 'email',
       
       
      },
      {
        title: "Created At",
        dataIndex: "createdAt",
        render: (text) => getDateFormat(text),
      },
      {
        title: 'Action', 
        key: 'operation',
        fixed: 'right',
        width: '200px',
       
        render: (text, record) =>{
          return (
         <div className="flex gap-4">
  
              <Button 
              
              type="primary" style={{ background: "#4588fb" }} 
               onClick={()=>{
                setUpdateTask(record)
                setShowTaskForm(true)
                }} 
                 ><span className="ri-pencil-line" ></span></Button>
                 
               <Button  type="primary" style={{ background: "#feae44" }}  href={`/uploads/${record?.fileName}`} target="_blank" rel="noopener noreferrer"> 
               
               <span className='ri-external-link-line'></span></Button>
                 
                 {/* <a href={`/uploads/${record.fileName}`} target="_blank" rel="noopener noreferrer" ><span   class='ri-eye-fill'></span></a> */}
  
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
   
    const tableOnChange = (pagination, filters, sorter, extra) => {
      console.log('params', pagination, filters, sorter, extra);
    };
    const isEmployee = currentuser?.role === "employee"



   
    return (
      <div>
        {!isEmployee && (
          <div className="flex justify-end">
            <Button
              type="default"
              onClick={() => {
                setShowTaskForm(true);
              }}
            >
              Add Task
            </Button>
            <Button onClick={handleExportCSV}>Export as CSV</Button>
  
            {/* <Upload beforeUpload={(file) => false} onChange={(info) => handleFileChange(info.file)}>
              <Button>Choose CSV or XLSX File</Button>
            </Upload>
  
            <Button onClick={handleFileUpload}>Upload File</Button> */}
            <div>
     
            </div>
          </div>
  
        
        )}
       
          {/* <div className="flex justify-end" >
            <Button
              type="default"
              onClick={() => {
                setShowTaskForm(true);
              }}
            >
              Add Task
            </Button>
          </div>
         */}
  
     <div className="table-container" >
       <Table 
               rowClassName="custom-row"
               rowSelection={rowSelection}
              columns={columns} 
              dataSource={itsAdmin? allTasks: allTasksByUser}
              pagination={true}
              rowKey="_id"
            scroll={{
            
              y: 450,
            }}
            onChange={tableOnChange} 
          />
          </div>
        {showTaskForm && (
          <TaskFormAdmin
            showTaskForm={showTaskForm}
            setShowTaskForm={setShowTaskForm}
            task={updateTask}
            reloadData={getAllTasks}
           
          />
        )}
  
        <Modal 
        open={showImageModal} 
        onCancel={handleImageModalClose} 
        footer={null}>
          <img src={selectedImage?selectedImage:fallback} alt="Image" style={{ maxWidth: '100%' }} />
        </Modal>
  
  
        {showViewTaskDesc && (
          <Modal
            title="TASK DETAILS"
            open={showViewTaskDesc}
            onCancel={() => setShowViewTaskDesc(false)}
            centered
            footer={null}
            width={700}
          >
            <Divider />
            <div className="flex flex-col">
              <span className="text-md text-primary font-semibold">
                {task.name}
              </span>
              <span className="text-[14px] text-gray-500">
                {task.description}
              </span>
              <div className="flex gap-5">
                {task.attachments.map((image) => {
                  return (
                    <img
                      src={image}
                      alt=""
                      className="w-40 h-40 object-cover mt-2 p-2 border border-solid rounded border-gray-500"
                    />
                  );
                })}
              </div>
            </div>
          </Modal>
        )}
      </div>
    );
}

