"use client"
import { Button, Form, Input, Modal, Radio, Select, DatePicker, TimePicker, InputNumber, Upload, message, Col, Row, Space} from "antd";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import moment from 'moment'
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'



export default function TaskForm({ showAdminTaskForm, setAdminShowTaskForm, reloadData}) {
  const { Option } = Select;
  const { TextArea } = Input;
  const [allUsers, setAllUsers]= useState([])
  const [selectedAssignedTo, setSelectedAssignedTo] = useState();
  const [selectedAssignedBy, setSelectedAssignedBy] = useState();
  const [clients, setClients]= useState([])
  const [selectedClient, setSelectedClient] = useState();
  const [interviewDate, setInterviewDate] = useState();
  const [formItems, setFormItems] = useState([]);
  const [selectedInterviewStatus, setSelectedInterviewStatus] = useState([]);
  const [interviewStatus, setInterviewStatus] = useState([]);
 
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [files, setFiles] = useState([]);
  const CLOUD_NAME = 'dwhhx2vhc';
  const UPLOAD_PRESET = 'test-cloudinary-uploads';
  const dispatch = useDispatch();
 // const [loader, setLoader]= useState()
 const [selectedSource, setSelectedSource]=useState();
 



const FormItem = Form.Item;
  
 
const [form] = Form.useForm();

 //get the current loged in users id
  const { currentUser } = useSelector((state) => state.users);
  const { loading } = useSelector((state) => state.loaders);
  const isAdmin= currentUser?.userType ==="employer"



 

 
  useEffect(()=>{

    const getUsers = async () => {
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
  

    getUsers();

  },[])

 

  const handleCloudinaryUpload = async (files) => {
    
    const uploadedFileUrls = [];

    for (let file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", UPLOAD_PRESET);
        try {
          dispatch(SetLoading(true))
            const res = await axios.post(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/raw/upload`, formData);
            const fileUrl = res.data['secure_url'];
            uploadedFileUrls.push(fileUrl);
            dispatch(SetLoading(false))
        } catch (error) {
          dispatch(SetLoading(false))
            console.error('Error uploading a file to Cloudinary:', error);
        }
    }

    return uploadedFileUrls; // Return the array of URLs so they can be used elsewhere
   
};




  const handleSubmit = async (values) => {
  //Add Task
   
      try {
        dispatch(SetLoading(true));

        const fileUrls = await handleCloudinaryUpload(files);
        console.log("These are file URLs from handleSubmit ", fileUrls);
        // const formData = new FormData();
        // formData.append("assignedTo", "65031ed9ee68fb9b46ace21a");
        // formData.append("createdBy", "65031ed9ee68fb9b46ace21a");
        // formData.append("assignedBy","65031e8cee68fb9b46ace20c");
        // formData.append('files', fileUrls);  

        // Construct the payload as a JSON object
                const payload = {
                  assignedTo: selectedAssignedTo,
                  createdBy: currentUser?._id,
                  assignedBy:  currentUser?._id,
                  files: fileUrls
                };

        const response = await axios.post('/api/tasks',payload, {
          headers: {
            //  "Content-Type": "multipart/form-data",
              'Content-Type': 'application/json'
          }
      })
      .then((response) => {
        setAdminShowTaskForm(false);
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

    const ReloadPage = () => {
      window.location.reload();
   
  };

  const handleReset = () => {
    formRef.current?.resetFields();
  };


  const handleRemove = (id) => {
    const newFormItems = formItems.filter((item) => item.id !== id);
    setFormItems(newFormItems);
  };


  // const handleFileChange = (info) => {
  //   if (info.file) {
  //     // Check if the file status is 'done' and update the files state
  //     if (info.file.status === 'done') {
  //       setFiles([...e.target.files]);
  //       console.log("handleFileChange files ", files);
  //     } else if (info.file.status === 'error') {
  //       // Handle error if file upload fails
  //       console.error(`${info.file.name} file upload failed.`);
  //     }
  //   }
  // };

  return (

   
    <div>
    {loading&&<Loader/>}
      <Row gutter={[32, 48]}>
        <Col span={24}>
          <Modal
            title={ "Add Task"}
            open={showAdminTaskForm}
            onCancel={() => {
           
              setAdminShowTaskForm(false);
            }}
            width={1200}
           
            footer={null}
          >
          
            <Form 
            onFinish={handleSubmit} 
            layout="vertical"
            >
              {" "}
             <Row gutter={[32, 48]}>
              <Col span={24}>
              <Upload.Dragger 
              multiple 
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
              Click To Upload or Your Files Here
              {/* <Button>Click To Upload</Button> */}

              </Upload.Dragger>
              {/* <input type="file" multiple onChange={(e) => setFiles([...e.target.files])}/> */}
              </Col>
        
              </Row>

             
                
         <Row gutter={[32, 48]}>
                 {/* <Col span={8}>
                          <Form.Item label="Task Status" name="taskStatus"  
                           rules={[
                            {
                              required: true,
                              message: "Please select a task status!",
                            },
                          ]}
                          >
                            <Select defaultValue="pending"  >
                              <Option value="">Select One</Option>
                              <Option value="pending"> Pending</Option>
                              <Option value="completed"> Completed</Option>
                              <Option value="incomplete"> Incomplete</Option>
                            </Select>
                          </Form.Item>
                        </Col> */}

                  

                    <Col span={8}>
                      <Form.Item label="assignedTo" 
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
                 
                    
                </Row>

                
            
              
               <Row gutter={[32, 48]} >
                <Col span={24}>
                  <Form.Item>
                    <Button type="primary" htmlType="submit"  style={{margin: "50px", color :"white", background:"#213555" }}>
                      Submit
                    </Button>
                    <Button type="primary" onClick={ReloadPage} style={{backgroundColor:"#ff7875"}} >
                      Cancel
                    </Button>
                  </Form.Item>

                </Col>
              </Row>
            </Form>
          </Modal>
        </Col>
      </Row>
    </div>
  );
}
