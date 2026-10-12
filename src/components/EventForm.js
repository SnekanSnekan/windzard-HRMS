"use client"
import React, { useEffect, useRef, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row , Col, Upload  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import TextArea from 'antd/es/input/TextArea';
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'
import { uploadImagesAndReturnUrls } from "../helpers/fileUploadHandling"


export const EventForm = ({showForm, setShowForm, eventRecord, reloadData}) => {
  const { Option } = Select
  const[selectedClients, setSelectedClients]= useState([])
  const [allClients, setAllClients]= useState([])
  const [allDepartments, setAllDepartments]= useState([]);
  const [selectedDepartment, setSelectedDepartment]= useState([]);
  const [eventDate, setEventDate] = useState();
  const [files, setFiles] = useState([]); 
  // const CLOUD_NAME = 'dwhhx2vhc';
  // const UPLOAD_PRESET = 'test-cloudinary-uploads';
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);
  const[selectedFiles, setSelectedFiles]= useState([])
  const [form] = Form.useForm();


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
        message.error(error.message);
      })
    } catch (error) {
      dispatch(SetLoading(false));
      message.error(error.message);
    }finally {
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
      message.error(error.message);
    }finally {
      dispatch(SetLoading(false));
   
    }
  };


  useEffect(()=>{
    
    
    getClients()
    getDepartments()
    
    // To show the values in the dropdown during Edit
    // if (eventRecord) {
      
    //   //setSelectedClients(eventRecord.clients.clientName),
    //   setSelectedClients(eventRecord.clients);
    //   setSelectedDepartment(eventRecord.departments),
    //   setFiles(eventRecord.files)

    // }


    if (eventRecord) {
      form.setFieldsValue({
      
        clients: eventRecord?.clients,
        department: eventRecord?.department,
      });
    }

  },[eventRecord])




  const handleInterviewDateChange = (event) => {
   
    setEventDate(event.target.value);

}
const formatDate = (dateString) => {
  const options = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' };
  const date = new Date(dateString);
  const formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}T${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  return formattedDate;
};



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
        //Cloudinary Upload working
       // const fileUrls = await handleCloudinaryUpload(files);
      //  console.log("These are file URLs from handleSubmit ", fileUrls);

        //FirebaeUpload
        const fileUrls= await uploadImagesAndReturnUrls(selectedFiles)
        console.log("These are file URLs from handleSubmit ", fileUrls);
        // Construct the payload as a JSON object
                const payload = {
                  _id: eventRecord._id,
                  name: values.name,
                  description: values.description,
                  reason: values.reason,
                  eventDate: eventDate,
                  clients: selectedClients,
                  departments: selectedDepartment,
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
      //Cloudinary Upload working
      //  const fileUrls = await handleCloudinaryUpload(files);
       // console.log("These are file URLs from handleSubmit ", fileUrls);


       //FirebaeUpload
       const fileUrls= await uploadImagesAndReturnUrls(selectedFiles)
        console.log("These are file URLs from handleSubmit ", fileUrls);

        // Construct the payload as a JSON object
                const payload = {
                  name: values.name,
                  description: values.description,
                  reason: values.reason,
                  eventDate: eventDate,
                  clients: selectedClients,
                  departments: selectedDepartment,
                  files: fileUrls

              
                };

        await axios.post('/api/events',payload, {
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
        title={eventRecord ? "Update  event" : "Create event" }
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
            name={form}
          
          >
                 <Row gutter={[32, 48]}>
                 {/* Cloudinary upload */}
              {/* <Col span={24}>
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
              </Col> */}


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
                      value={eventRecord? formatDate(eventRecord?.eventDate) : eventDate}
                     // value={eventDate}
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

            
           
                      <Col span={12}>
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
            
           
                      <Col span={12}>
            <Form.Item label="Departments"  name="Departments"  
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Select Departments" 
                       mode='multiple' 
                       onChange={(e)=>setSelectedDepartment(e)} 
                        value={selectedDepartment}
                        maxTagCount={2}
                        allowClear
                        showSearch
                        
                        >
                       { Array.isArray(allDepartments)  && allDepartments && allDepartments?.map((Deptartment) => (
                          <Option key={Deptartment?._id} value={Deptartment?._id}>
                            {Deptartment?.name}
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
