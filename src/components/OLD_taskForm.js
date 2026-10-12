"use client"
import { Button, Form, Input, Modal, Radio, Select, DatePicker, TimePicker, InputNumber, Upload, message, Col, Row, Space,} from "antd";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import moment from 'moment'
import { useSelector } from "react-redux";



export default function TaskForm({ showTaskForm, setShowTaskForm, task , reloadData}) {
  const { Option } = Select;
  const { TextArea } = Input;
  const [allUsers, setAllUsers]= useState()
  const [selectedAssignedTo, setSelectedAssignedTo] = useState();
  const [selectedAssignedBy, setSelectedAssignedBy] = useState();
  const [clients, setClients]= useState()
  const [selectedClient, setSelectedClient] = useState();
  const [clientIndustry, setClientIndustry]=useState()
  const [interviewDate, setInterviewDate] = useState();
  const [formItems, setFormItems] = useState([]);
 
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [files, setFiles] = useState([]);
  const CLOUD_NAME = 'dwhhx2vhc';
  const UPLOAD_PRESET = 'test-cloudinary-uploads';
 



const FormItem = Form.Item;
  
 
const [form] = Form.useForm();

 //get the current loged in users id
  const { currentUser } = useSelector((state) => state.users);


 
  useEffect(()=>{
    
  const getUsers = async () => {
    try {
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
      console.log(error);
      
    }
  
  };

  const getClients = async () => {
    try {
      const response= await axios.get("/api/clients")
      .then((response) => {
        setClients(response.data.data);
        message.info("Clients List Refreshed");
       
      })
      .catch((err) => {
        console.log(err)
        message.error(err);
      })
      
    } catch (error) {
      console.log(error);
      
    }
  
  };


  
    getUsers();
    getClients();

  },[])

 
  


const istrue= currentUser?.isAdmin === "true"

  // const handleDateInterviewChange = (value, dateString) => {
  //   // console.log(value)
  //   // console.log(dateString);
 
  //   //   setInterviewDate(dateString);

  //   //   const formattedDateTime = moment(interviewDate).format('YYYY-MM-DD HH:mm:ss');
  //   //   console.log(`This is from handleDate ${formattedDateTime}`);
    
  // }
  const handleDateInterviewChange = (event) => {
   
      setInterviewDate(event.target.value);

  }
  const handleCloudinaryUpload = async (files) => {
    const uploadedFileUrls = [];

    for (let file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", UPLOAD_PRESET);
        try {
            const res = await axios.post(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, formData);
            const fileUrl = res.data['secure_url'];
            uploadedFileUrls.push(fileUrl);
        } catch (error) {
            console.error('Error uploading a file to Cloudinary:', error);
        }
    }

    return uploadedFileUrls; // Return the array of URLs so they can be used elsewhere
   
};


  // const handleUpload = (e) => {
    
  //     setFiles(e.target.files);
  // }

  const handleReset = () => {
    formRef.current?.resetFields();
  };

  const handleSubmit = async (values) => {
    // update Query
    if (task){

      console.log("Update task executed");
      // const formData = new FormData();
      // formData.append("_id",task._id);
      // formData.append('files', files);
      // formData.append("candidateName", values.candidateName);
      // formData.append("candidateBranch", values.candidateBranch);
      // formData.append("candidateLastCompany", values.candidateLastCompany);
      // formData.append("candidateEmail", values.candidateEmail);
      // formData.append("candidatePhone", values.candidatePhone);
      // formData.append("candidateAlternatePhone", values.candidateAlternatePhone);
      // formData.append("interviewDate", interviewDate);
      // formData.append("candidateCity", values.candidateCity);
      // formData.append("candidateState", values.candidateState);
      // formData.append("clientName", selectedClient);
      // formData.append("clientIndustry", clientIndustry);
      // formData.append("interviewStatus", values.interviewStatus);
      // formData.append("experienceInSales", values.experienceInSales);
      // formData.append("totalExperience", values.totalExperience);
      // formData.append("currentCtc", values.currentCtc);
      // formData.append("expectedCtc", values.expectedCtc);
      // formData.append("remarks", values.remarks);
      // formData.append("taskStatus", values.taskStatus);
      // formData.append("project", project._id,)
      // formData.append("createdBy", user?._id);
      // formData.append("assignedTo", selectedAssignedTo);
      // formData.append("assignedBy", selectedAssignedBy );   

      const updatedValues = {
        ...values,
        interviewDate: interviewDate,
        clientName: selectedClient,
        clientIndustry: clientIndustry,
        assignedTo: selectedAssignedTo,
        assignedBy: selectedAssignedBy,
        _id: task._id, 
  
      };
     const response= axios.put("/api/tasks", updatedValues )
            .then(() => {
          setShowTaskForm(false);
         message.success(response.data.message);
         reloadData()
        })
        .catch((err) => {
          console.log(err)
          message.success(err);
        })

    }else{
      try {
        console.log("Create task executed");
        // console.log("uploadedFileUrls", uploadedFileUrls);
        
        // const formData = new FormData();
        // formData.append('files', fileUrls);  
        // formData.append("assignedTo", "65031ed9ee68fb9b46ace21a");
        // formData.append("assignedBy","65031e8cee68fb9b46ace20c");
        // console.log(`From the create task${files}`);
        // axios.post("/api/tasks", formData, {
        //     headers: {
        //       //"Content-Type": "multipart/form-data",
        //       'Content-Type': 'application/json'
        //     },
        //   })
        //   .then((response) => {
        //     console.log(response);
        //     setShowTaskForm(false);
        //    message.success(response.message);
        //    reloadData()
        //   })
        //   .catch((error) =>{
        //     message.error(error.message);

        //   });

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
      .then(() => {
        setShowTaskForm(false);
       message.success(response.data.message);
       reloadData()
      })
      .catch((err) => {
        console.log(err.message)
        message.success(err);
      })
     
        
      } catch (error) {
        console.log(error);
        
      }
    }
        
    }

    const ReloadPage = () => {
      window.location.reload();
   
  };

  const itsAdmin= currentUser?.isAdmin === "true"

  const handleRemove = (id) => {
    const newFormItems = formItems.filter((item) => item.id !== id);
    setFormItems(newFormItems);
  };

  return (
    <div>
      <Row gutter={[32, 48]}>
        <Col span={24}>
          <Modal
            title={ task ? "Update Task": "Add Task"}
            open={showTaskForm}
            onCancel={() => {
           
              setShowTaskForm(false);
            }}
            width={1800}
           
            footer={null}
          >
          
            <Form 
            onFinish={handleSubmit} 
            layout="vertical"
            initialValues={task}
            >
              {" "}
             <Row gutter={[32, 48]}>
              <Col span={24}></Col>
                {!task &&<input type="file" multiple onChange={(e) => setFiles([...e.target.files])}/>}

                    {/* <Upload 
                beforeUpload={()=>false}
                listType="picture"
                maxCount={50}
                multiple
                // onChange={(info)=>{
                //  if(info.file.status === "done"){
                //     setFiles(info.files)
                //     //console.log(info.file)                
                //     console.log(file)
                //   }
                // }}
                onChange={handleUpload} 
                >
                  <Button icon={<UploadOutlined />}>Upload(Max: 3)</Button>
                </Upload> */}


              </Row>

              { task && <Row gutter={[32, 48]}>
                <Col span={24} >
                  {" "}
                  
                  {/* <Form.Item label="Interview interviewDate" name="interviewDate">
                     <DatePicker 
                      onChange={handleDateInterviewChange} value={interviewDate}
                       />
                        <p>Selected date: {    moment(interviewDate).format('DD-MM-YYYY')}</p>

                  </Form.Item> */}

                  <input
                      type="datetime-local"
                      className="datetime"
                      id="interviewDate"
                      name="interviewDate"
                      value={interviewDate}
                      onChange={handleDateInterviewChange}
                  />
                </Col>
             
                <p>Selected Date : {interviewDate}</p>
              </Row>}
            

              { task && <Row gutter={[32, 48]}>
                <Col span={24}>
               
                </Col>
              </Row>}
         
              { task && <Row gutter={[32, 48]}>
                <Col span={6}>
                  <Form.Item
                    name="candidateName"
                    label="Candidate Name"
                    // rules={[
                    //   {
                    //     message: "Please input your Name ",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>

                <Col span={6}>
                  <Form.Item
                    name="candidateBranch"
                    label="Interview Branch"
                    // rules={[
                    //   {
                    //     message: "Please input your Branch ",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    name="candidateLastCompany"
                    label="Last Company"
                    // rules={[
                    //   {
                    //     message: "Please input your Last Company ",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>

                <Col span={6}>
                  <Form.Item
                    name="candidateEmail"
                    label="Candidate Email"
                    // rules={[
                    //   {
                    //     message: "Please input your Email ",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
              </Row>}
              { task && <Row gutter={[32, 48]}>
                <Col span={6}>
                  <Form.Item
                    name="candidatePhone"
                    label="Candidate Phone"
                    // rules={[
                    //   {
                    //     message: "Please input your Phone ",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    name="candidateAlternatePhone"
                    label="Candidate Alternate Phone"
                    // rules={[
                    //   {
                    //     message: "Please input your Name ",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    name="candidateState"
                    label="Candidate City"
                    // rules={[
                    //   {
                    //     message: "Please input your City ",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    name="candidateCity"
                    label="Candidate State"
                    // rules={[
                    //   {
                    //     message: "Please input your State ",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
              </Row>}
              { task && <Row gutter={[32, 48]}>
                <Col span={6}>
                  <Form.Item
                    name="experienceInSales"
                    label="Experience In Sales"
                    // rules={[
                    //   {
                    //     message: "Please input yourExperience In Sales",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    name="totalExperience"
                    label="Total Years OF Experience"
                    // rules={[
                    //   {
                    //     message: "Please input your Total Years OF Experience",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    name="currentCtc"
                    label="Current CTC"
                    // rules={[
                    //   {
                    //     message: "Please input yourCurrent CTC",
                    //   },
                    // ]}
                    //create a Select dropdown that will show the assignedTo values for the task 
                    
                  >
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item
                    name="expectedCtc"
                    label="Expected CTC"
                    // rules={[
                    //   {
                    //     message: "Please input your Expected CTC",
                    //   },
                    // ]}
                  >
                    <Input />
                  </Form.Item>
                </Col>
              </Row>}
              { task && <Row gutter={[32, 48]}>
                <Col span={8}>

                  {/* <Form.Item name="client" label="Client"  rules={[{ required: true, message: 'Please select a client' }]}> */}
                  <Form.Item  label="Client Name" name="clientName"  >
                  <Select placeholder="Select a client name" onChange={(e)=>setSelectedClient(e)} value={selectedClient} >
            {/* "clients && " is used to mount the component only if the "clients data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                    {Array.isArray(clients)  && clients && clients.map((client) => (
                      <Option id={client?._id} value={client?._id}>
                        {client?.clientName}
                        </Option>
                      
                    ))}
                  
                  </Select>
                  <p>Selected option: {selectedClient}</p> 
                 

              </Form.Item>
                </Col>
                <Col span={8}>

                  <Form.Item label="Client Industry"  
                  // rules={[{ required: true, message: `Please select a Client's Industry `}]} 
                  >
                  <Select placeholder="Select a Client Industry " name="clientIndustry" onChange={(e)=>setClientIndustry(e)} value={clientIndustry} >
            {/* "clients && " is used to mount the component only if the "clients data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                    {Array.isArray(clients)  && clients && clients.map((client) => (
                      <Option id={client?._id} value={client?._id}>
                      {client?.clientIndustry}
                      </Option>
                      
                    ))}
                  
                  </Select>
                 <p>Selected option: {clientIndustry}</p> 

              </Form.Item>
                </Col>
                
            
              <Col span={8}>
                  <Form.Item label="Interview Status" name="interviewStatus" 
                  //  rules={[{ required: true, message: `Please select a Interview Status`}]}
                   >
                    <Select placeholder="Select a Interview Status">
                      <Option value="">Select One</Option>
                      <Option value="selected">Selected</Option>
                      <Option value="pending">Pending</Option>
                      <Option value="review">Review</Option>
                    </Select>
                  </Form.Item>
                </Col>
              
            </Row>}
                
            <Row gutter={[32, 48]}>
                  { task &&  <Col span={8}>
                          <Form.Item label="Task Status" name="taskStatus"  
                          // rules={[{ required: true, message: `Please select a Status`}]}
                          >
                            <Select defaultValue="pending"  >
                              <Option value="">Select One</Option>
                              <Option value="pending"> Pending</Option>
                              <Option value="completed"> Completed</Option>
                              <Option value="incomplete"> Incomplete</Option>
                            </Select>
                          </Form.Item>
                        </Col>}

                  

                    <Col span={8}>
                      <Form.Item label="assignedTo" 
                      // rules={[{ required: true, message: `Please select Assigned To`}]}
                      >
                     


                      <Select placeholder="Select a Assign To"   name="assignedTo"  required onChange={(e)=>setSelectedAssignedTo(e)}  value={selectedAssignedTo} >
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
{/* 
                {formItems.map((item, index) => (
                    <div key={item.id}>
                      <FormItem name={`name${item.id}`} label="Name" rules={[{ required: true }]}>
                        <Input />
                      </FormItem>
                      <FormItem name={`email${item.id}`} label="Email" rules={[{ required: true, type: 'email' }]}>
                        <Input />
                      </FormItem>
                      <FormItem name={`phone${item.id}`} label="Phone" rules={[{ required: true }]}>
                        <Input />
                      </FormItem>
                      <Button type="danger" onClick={() => handleRemove(item.id)}>
                        Remove
                      </Button>
                    </div>
                 ))} */}

                
              { task && <Row gutter={[32, 48]}>
                <Col span={24}>
                  <Form.Item name="remarks" label="Remarks">
                    <TextArea
                      rows={3}
                      placeholder="Input your Description Here"
                      maxLength={10000}
                    />
                  </Form.Item>
                </Col>
              </Row>}
              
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
