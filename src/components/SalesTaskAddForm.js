"use client"
import React, { useEffect, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row , Col, Upload  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import TextArea from 'antd/es/input/TextArea';
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../redux/loadersSlice";
import { get } from 'mongoose';
import { uploadImagesAndReturnUrls } from '../helpers/fileUploadHandling';


export const SalesTaskAddForm = ({showForm, setShowForm, reloadData, allClients, allStatus}) => {
  const { Option } = Select
  const[selectedClients, setSelectedClients]= useState()
  const [date, setDate] = useState();
  const [files, setFiles] = useState([]); 
  const CLOUD_NAME = 'dwhhx2vhc';
  const UPLOAD_PRESET = 'test-cloudinary-uploads';
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);
  const [selectedStatus, setSelectedStatus]= useState();
  const [selectedAssignedTo, setSelectedAssignedTo] = useState();
  const [allUsers, setAllUsers]= useState([])
  const { currentUser } = useSelector((state) => state.users);
  const isAdmin= currentUser?.userType==="employer"
 
 

  const reloadPage=()=>{
    window.location.reload()
  }
 
  
  const getAllUsers = async () => {
    try {
    //  setLoader(true)
      dispatch(SetLoading(true));
      const response= await axios.get("/api/users/allusers")
      .then((response) => {
        setAllUsers(response.data.data);
        message.info("Users List Refreshed");
       
      })
      .catch((err) => {
        console.log(err)
        message.error(err);
      })
      
    } catch (error) {
      dispatch(SetLoading(false));
      console.log(error);
      
    }finally {
      dispatch(SetLoading(false));
      //setLoader(false)
    }
  
  };

  useEffect(()=>{

    getAllUsers()

  },[])

  const handleInterviewDateChange = (event) => {
   
    setDate(event.target.value);

}



//   const handleCloudinaryUpload = async (files) => {
    
//     const uploadedFileUrls = [];

//     for (let file of files) {
//         const formData = new FormData();
//         formData.append("file", file);
//         formData.append("upload_preset", UPLOAD_PRESET);
//         try {
//           dispatch(SetLoading(true))
//             const res = await axios.post(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/raw/upload`, formData);
//             const fileUrl = res.data['secure_url'];
//             uploadedFileUrls.push(fileUrl);
//             dispatch(SetLoading(false))
//         } catch (error) {
//           dispatch(SetLoading(false))
//             console.error('Error uploading a file to Cloudinary:', error);
//         }
//     }

//     return uploadedFileUrls; // Return the array of URLs so they can be used elsewhere
   
// };

// const handleFirebaseUpload = async (files) => {
//   const uploadedFileUrls = await uploadImagesAndReturnUrls(files);
//   return uploadedFileUrls;
// };




  const handleSubmit = async (values) => {

       //Add Task
   
       try {
        dispatch(SetLoading(true));

        const fileUrls = await uploadImagesAndReturnUrls(files);
        // Construct the payload as a JSON object
                const payload = {
                  date : date,
                  remarks : values.remarks,
                  client : selectedClients,
                  salesStatus : selectedStatus,
                  files : fileUrls,
                  assignedTo: selectedAssignedTo,
                  assignedBy: currentUser._id
                };

          await axios.post('/api/sales-tasks',payload, {
          headers: {
            //  "Content-Type": "multipart/form-data",
              'Content-Type': 'application/json'
                    }
                })
                .then((response) => {
                  setShowForm(false);
                  message.success(response.data.message);
                  reloadData()
                })
                .catch((err) => {
                  
                  console.log(err.message)
                  message.success(err);
                })
              
                  
                } catch (error) {
                  dispatch(SetLoading(false))
                  console.log(error);
                  
                }finally{
                  dispatch(SetLoading(false));
                }
               
              }
            
  return (
    <div>
    <Modal
        title={"Add Task" }
        open={showForm}
        onCancel={() => {
        setShowForm(false);
       
        }}
        width={800}
        footer={null}
        destroyOnClose={true}
    >

    <div className="grid grid-cols-1">      
      <div className="flex justify-center items-center">
        <div className="w-[1420px]">
          <Form
            layout="vertical"
            onFinish={handleSubmit} // This function executes when the “submit button is clicked”
            >
             <Row gutter={[32, 48]}> 
              <Col span={24}>
              <Upload.Dragger 
               
              listType='picture-card'
              showUploadList={{showPreviewIcon: false, showRemoveIcon: true, showDownloadIcon: false}}
              beforeUpload={() => false}
              // action={handleFileChange}
              onChange={(info) => {
                  const { fileList } = info;
                  // fileList is an array of uploaded files
                  setFiles(fileList.map(file => file.originFileObj));
                }}
            
               >
                {console.log("These are files", files)}
              Click To Upload or Drag Your Files Here
              {/* <Button>Click To Upload</Button> */}

              </Upload.Dragger>
              {/* <input type="file" multiple onChange={(e) => setFiles([...e.target.files])}/> */}
              </Col>
        
              </Row>
              <Row gutter={[32, 48]}>
              <Col span={12}>
            <Form.Item label="Clients"  name="clients"  
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Select Clients"  onChange={(e)=>setSelectedClients(e)}  value={selectedClients}>
                      {/* "allClients && " is used By mount the component only if the "allClients data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                       {allClients && allClients?.map((clients) => (
                          <Option key={clients?._id} value={clients?._id}>
                            {clients?.clientName}
                          </Option>
                        ))}
                      </Select>
                       <p>Selected option: {selectedClients}</p>
                  
                      </Form.Item>
                      </Col>

            <Col span={12}>
           
           <Form.Item label="Status" name="salesStatus" 
                     // rules={[{ required: true, message: `Please select Assigned By`}]}
                     >
                     <Select placeholder="Select a Status"  onChange={(e) => setSelectedStatus(e)} value={selectedStatus}>
                     {/* "allDepartments && " is used for mount the component only if the "allDepartments data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                       {Array.isArray(allStatus)  && allStatus && (allStatus).map((stat) => (
                         <Option key={stat?._id} value={stat?._id}>
                           {stat?.name}
                         </Option>
                       ))}

                     </Select>
                      <p>Selected option: {selectedStatus}</p>
                 
                     </Form.Item>
                     </Col>
                

                     <Col span={24}>
                      <Form.Item label="Assigned To" 
                       rules={[
                        {
                          required: true,
                          message: "Please select an task assigned to member!",
                        },
                      ]}
                      >
                     

                      <Select placeholder="Select a Assign To"   name="assignedTo"  required onChange={(e)=>setSelectedAssignedTo(e)}  value={selectedAssignedTo}  >
                      {/* "allUsers && " is used to mount the component only if the "allUsers data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                        {Array.isArray(allUsers)  && allUsers && allUsers.map((alluser) => (
                          <Option key={alluser?._id} value={alluser?._id}>
                            {alluser?.email}
                          </Option>
                        ))}
                      </Select>
                      </Form.Item>

                        {/* <p>Selected option: {selectedAssignedTo}</p> */}

                    </Col>
                 
        
            <Col span={12}>
            <input
                      type="date"
                      className="datetime"
                      id="date"
                      name="date"
                      value={date}
                      onChange={handleInterviewDateChange}
                  />
            </Col>
            <Col span={12}>
            <Form.Item label="Remarks" name="remarks" >
              <TextArea 
              rows={16}

              />
            </Form.Item>
            </Col>
    
            </Row>

            <Form.Item>
                <Button  htmlType="submit"  style={{margin: "50px" }}>
                  Submit
                </Button>
                <Button type="primary" danger htmlType="button" onClick={reloadPage}>
                  Cancel
                </Button>
            </Form.Item>
          
          </Form>
        </div>
      </div>
    </div>
 </Modal>
    </div>
  )
}
