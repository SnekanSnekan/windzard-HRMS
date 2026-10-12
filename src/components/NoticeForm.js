"use client"
import React, { useEffect, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row , Col, Upload  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import TextArea from 'antd/es/input/TextArea';
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loader';
import { uploadImagesAndReturnUrls } from "../helpers/fileUploadHandling"


export const NoticeForm = ({showForm, setShowForm, noticeRecord, reloadData}) => {
  const { Option } = Select
  const[selectedClients, setSelectedClients]= useState(noticeRecord?.email)
  const [allClients, setAllClients]= useState([])
  const [allDepartments, setAllDepartments]= useState([]);
  const [selectedDepartment, setSelectedDepartment]= useState();
  const [noticeDate, setnoticeDate] = useState();
  const [files, setFiles] = useState([]); 
  // const CLOUD_NAME = 'dwhhx2vhc';
  // const UPLOAD_PRESET = 'test-cloudinary-uploads';
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);
  const[selectedFiles, setSelectedFiles]= useState([])

  const reloadPage=()=>{
    window.location.reload()
  }


  const getClients  = async () => {
    try {
      dispatch(SetLoading(true));
      const response  = await axios.get("/api/clients")
      .then((response) => {
        setAllClients(response?.data?.data);
        message.info("Got All The Clients");
       
      })
      .catch((error) => {
        dispatch(SetLoading(false));
        message.error(error.message);
      })
    } catch (error) {
      dispatch(SetLoading(false));
      message.error(error.message);
    }finally{
      dispatch(SetLoading(false));
    }
  };

  const getDepartments = async () => {
    try {
      dispatch(SetLoading(true));
      const response = await axios.get("/api/departments")
      .then((response) => {
        setAllDepartments(response?.data?.data);
        message.success(response?.data?.message);
       
       
      })
      .catch((error) => {
        dispatch(SetLoading(false));
        message.error(error.message);
      })
    } catch (error) {
      dispatch(SetLoading(false));
      message.error(error.message);
    }finally{
      dispatch(SetLoading(false));
    }
  };
  

  useEffect(()=>{
   
    
    getClients()
    getDepartments()
    
    // To show the values in the dropdown during Edit
    if (noticeRecord) {

      setnoticeDate(noticeRecord.eventDate),
      //setSelectedClients(noticeRecord.clients.clientName),
      setSelectedClients(noticeRecord.clients);
      setSelectedDepartment(noticeRecord.departments),
      setFiles(noticeRecord.files)

    }

  },[noticeRecord])

  const handlenoticeInterviewChange = (event) => {
   
    setnoticeDate(event.target.value);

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


  const handleSubmit = async (values) => {

    if(noticeRecord){
       //Add Task
   
       try {
        dispatch(SetLoading(true));

        // const fileUrls = await handleCloudinaryUpload(files);
        // console.log("These are file URLs from handleSubmit ", fileUrls);

          //FirebaeUpload
          const fileUrls= await uploadImagesAndReturnUrls(selectedFiles)
          console.log("These are file URLs from handleSubmit ", fileUrls);


        // Construct the payload as a JSON object
                const payload = {
                  _id: noticeRecord._id,
                  name: values.name,
                  description: values.description,
                  reason: values.reason,
                  clients: selectedClients,
                  departments: selectedDepartment,
                  files: fileUrls
                };

        const response = await axios.put('/api/notices',payload, {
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
    else{
       //Add Task
   
       try {
        dispatch(SetLoading(true));

        // const fileUrls = await handleCloudinaryUpload(files);
        // console.log("These are file URLs from handleSubmit ", fileUrls);

          //FirebaeUpload
          const fileUrls= await uploadImagesAndReturnUrls(selectedFiles)
          console.log("These are file URLs from handleSubmit ", fileUrls);


        // Construct the payload as a JSON object
                const payload = {
                  name: values.name,
                  description: values.description,
                  reason: values.reason,
                  clients: selectedClients,
                  departments: selectedDepartment,
                  files: fileUrls
                };

        const response = await axios.post('/api/notices',payload, {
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
 
        
    }
  
  return (
    <div>
      {loading&&<Loader/>}
    <Modal
        title={noticeRecord ? "Update  notice" : "Create notice" }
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
            initialValues={noticeRecord}
          
          >
                 <Row gutter={[32, 48]}>
              {/* <Col span={24}> */}
              {/* <Upload.Dragger 
                  multiple 
                  listType='picture-card'
                  showUploadList={{ showPreviewIcon: false, showRemoveIcon: true, showDownloadIcon: false }}
                  beforeUpload={() => false}
                  fileList={files.map((file, index) => ({
                    uid: index,
                    name: `image-${index + 1}.png`, // You can set the desired file name
                    status: 'done',
                  //  url:  URL?.createObjectURL(file) || file , // Use the Blob URL of the selected file
                    originFileObj: file,
                  }))}
                 
                  onChange={(info) => {
                    const { fileList } = info;
                    // fileList is an array of uploaded files
                    setFiles(fileList.map(file => file.originFileObj));
                  }}
                >
                  Click To Upload or Drag Your Files Here
                </Upload.Dragger> */}
              {/* <input type="file" multiple onChange={(e) => setFiles([...e.target.files])}/> */}
              {/* </Col> */}


              
              {/* Firebae upload */}
              <Col span={24}>
                <Upload.Dragger 
                  //  multiple={false}  // disable multi file uploaad 
                   multiple //  multi file uploaad 
                  listType='picture-card'
                  showUploadList={{ showPreviewIcon: false, showRemoveIcon: true, showDownloadIcon: false }}
                  beforeUpload={() => false}
                  fileList={selectedFiles.map((file, index) => ({
                    uid: String(index),
                    name: `image-${index + 1}.png`,
                    status: 'done',
                    originFileObj: file,
                  }))}
                  
                 
                  onChange={(info) => {
                    const { fileList }= info;
                    // fileList is an array of uploaded selectedFiles
                    setSelectedFiles(fileList.map((file) => file.originFileObj));
                    console.log(fileList);
                  }}
                >
                  Click To Upload or Drag Your selectedFiles Here
                </Upload.Dragger>
              </Col>
        
              </Row>
              <Row gutter={[32, 48]}>

            <Col span={12}>
            <Form.Item label="notice Name" name="name" >
              <Input />
            </Form.Item>
            </Col>
            <Col span={12}>
            <Form.Item label="Description" name="description" >
              <Input />
            </Form.Item>
            </Col>
            {/* <Col span={12}>
            <input
                      type="datetime-local"
                      className="datetime"
                      id="noticeDate"
                      name="noticeDate"
                      value={noticeDate}
                      onChange={handlenoticeInterviewChange}
                  />
            </Col> */}
            <Col span={24}>
            <Form.Item label="Notice Details" name="reason" >
              <TextArea 
              rows={16}

              />
            </Form.Item>
            </Col>

            <Col span={24}>
           
           <Form.Item label="Departments" name="departments" 
                     // rules={[{ required: true, message: `Please select Assigned By`}]}
                     >
                     <Select placeholder="Select a Department" mode='multiple' onChange={(e) => setSelectedDepartment(e)} value={selectedDepartment}>
                     {/* "allDepartments && " is used for mount the component only if the "allDepartments data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                       {Array.isArray(allDepartments)  && allDepartments && (allDepartments).map((department) => (
                         <Option key={department?._id} value={department?._id}>
                           {department?.name}
                         </Option>
                       ))}

                      
                   
                     </Select>
                   
                 
                     </Form.Item>
                     </Col>
           
                      <Col span={24}>
            <Form.Item label="Clients"  name="clients"  
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Select Clients"  mode='multiple' onChange={(e)=>setSelectedClients(e)}  value={selectedClients}>
                      {/* "allClients && " is used By mount the component only if the "allClients data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                       { Array.isArray(allClients)  && allClients && allClients?.map((clients) => (
                          <Option key={clients?._id} value={clients?._id}>
                            {clients?.clientName}
                          </Option>
                        ))}
                      </Select>
                  
                  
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
