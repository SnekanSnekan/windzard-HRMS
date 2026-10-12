"use client"
import React, { useEffect, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row , Col, Upload  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import TextArea from 'antd/es/input/TextArea';
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'


export const FirebaseUploadsForm = ({showForm, setShowForm, eventRecord, reloadData}) => {
  const { Option } = Select
  const[selectedClients, setSelectedClients]= useState([])
  const [selectedDepartment, setSelectedDepartment]= useState([]);
  const [eventDate, setEventDate] = useState();
  const [files, setFiles] = useState([]); 
  const CLOUD_NAME = 'dwhhx2vhc';
  const UPLOAD_PRESET = 'test-cloudinary-uploads';
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);


  const reloadPage=()=>{
    window.location.reload()
  }
 

  useEffect(()=>{
     
    // To show the values in the dropdown during Edit
    if (eventRecord) {
      setEventDate(eventRecord.eventDate),
      setFiles(eventRecord.files)

    }

  },[eventRecord])

  const handleInterviewDateChange = (event) => {
   
    setEventDate(event.target.value);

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

    if(eventRecord){
      // Update task
      try {
        dispatch(SetLoading(true));
        const fileUrls = await handleCloudinaryUpload(files);
        console.log("These are file URLs from handleSubmit ", fileUrls);
        // Construct the payload as a JSON object
                const payload = {
                  _id: eventRecord._id,
                  name: values.name,
                  description: values.description,
                  reason: values.reason,
                  eventDate: eventDate,             
                  files: fileUrls
                };

        const response = await axios.put('/api/events',payload, {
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



    }else{
 //Add Task
 try {
        dispatch(SetLoading(true));

        const fileUrls = await handleCloudinaryUpload(files);
        console.log("These are file URLs from handleSubmit ", fileUrls);
        // Construct the payload as a JSON object
                const payload = {
                  name: values.name,
                  description: values.description,
                  reason: values.reason,
                  eventDate: eventDate,
                  files: fileUrls
                };

        const response = await axios.post('/api/events',payload, {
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
              }}
            
  return (
    <div>
      {loading&&<Loader/>}
    <Modal
        title={eventRecord ? "Update  File " : "Create File " }
        open={showForm}
        initialValues={eventRecord}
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
            initialValues={eventRecord}
          
          >
                 <Row gutter={[32, 48]}>
              <Col span={24}>
                <Upload.Dragger 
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
                </Upload.Dragger>
              </Col>

              </Row>
              <Row gutter={[32, 48]}>

            <Col span={12}>
            <Form.Item label="EventName" name="name" >
              <Input />
            </Form.Item>
            </Col>
            <Col span={12}>
            <Form.Item label="Description" name="description" >
              <Input />
            </Form.Item>
            </Col>
            <Col span={12}>
            <input
                      type="datetime-local"
                      className="datetime"
                      id="eventDate"
                      name="eventDate"
                      value={eventDate}
                      onChange={handleInterviewDateChange}
                  />
            </Col>
            <Col span={12}>
            <Form.Item label="Event Details" name="reason" >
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
