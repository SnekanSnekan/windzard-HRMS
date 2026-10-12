"use client"
import { Button, Form, Input, Modal, Radio, Select, DatePicker, TimePicker, InputNumber, Upload, message, Col, Row, Space,} from "antd";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import moment from 'moment'
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'
import StatusComponent from "./StatusComponent"
import { uploadImagesAndReturnUrls } from "../helpers/fileUploadHandling"
import {formatDate} from '../helpers/dateAndTimeFormatting'


export default function TaskFormEmployee({ showEmployeeTaskForm, setShowEmployeeTaskForm, task , reloadData}) {
  const { Option } = Select;
  const { TextArea } = Input;
  const [allUsers, setAllUsers]= useState([])
  const [selectedAssignedTo, setSelectedAssignedTo] = useState();
  const [selectedAssignedBy, setSelectedAssignedBy] = useState();
  //const [clients, setClients]= useState([])
 // const [selectedClient, setSelectedClient] = useState();
  const [interviewDate, setInterviewDate] = useState();
  const [formItems, setFormItems] = useState([]);
  const [cities, setCities] = useState();
  const [selectedCity, setSelectedCity] = useState();
  const [experiences, setExperiences] = useState();
  const [selectedExperience, setSelectedExperience] = useState();
  const [selectedTotalYearsOfExp, setSelectedTotalYearsOfExp] = useState();
  //const [selectedCurrentCtc, setSelectedCurrentCtc] = useState();
  //const [selectedExpectedCtc, setSelectedExpectedCtc] = useState();
  const [selectedCurrentOrganisation, setSelectedCurrentOrganisation] = useState();

 
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [files, setFiles] = useState([]);
  const CLOUD_NAME = 'dwhhx2vhc';
  const UPLOAD_PRESET = 'test-cloudinary-uploads';
  const dispatch = useDispatch();
 // const [loader, setLoader]= useState()
 const  [selectedSource,setSelectedSource]=useState();
 const [selectedStatus, setSelectedStatus]= useState();

 //Status Component Codes

 const [taskStatus, setTaskStatus] = useState([]);
 const [selectedTaskStatus, setSelectedTaskStatus] = useState();
 const [selectedExpectedCtc, setSelectedExpectedCtc] = useState();
 const [selectedCurrentCtc, setSelectedCurrentCtc] = useState();
 const [selectedNoOpeningInCity, setSelectedNoOpeningInCity] = useState();
// const { currentUser } = useSelector((state) => state.users);
 const [selected, setSelected] = useState();
 const [selectedScheduledForDiffCompany, setSelectedScheduledForDiffCompany] = useState();
 const [clients, setClients] = useState();
 const [selectedClient, setSelectedClient] = useState();
 const [selectedSpecifyClient, setSelectedSpecifyClient] = useState();
 const [selectedDob, setSelectedDob] = useState();
 const [selectedFollowUpDate, setSelectedFollowUpDate] = useState();
 const [selectedSecondFollowUpDate, setSelectedSecondFollowUpDate] = useState();
 const [selectedThirdFollowUpDate, setSelectedThirdFollowUpDate] = useState();
 const [selectedStatusInterviewDate, setSelectedStatusInterviewDate] = useState();
 const [selectedStatusInterviewLocation, setSelectedStatusInterviewLocation] = useState();
 const [selectedNoOpeningInState, setSelectedNoOpeningInState] = useState();
 const [states, setStates] = useState();
 




 

  const FormItem = Form.Item;
    
  
  const [form] = Form.useForm();

 //get the current loged in users id
  const { currentUser } = useSelector((state) => state.users);
  const { loading } = useSelector((state) => state.loaders);
  const isAdmin= currentUser?.userType==="employer"
  const isEmployee = currentUser?.userType==="employee"


 
 
  // const getAllClients = async () => {
  //   try {
  //    // dispatch(SetLoading(true))
  //     const response= await axios.get("/api/clients")
  //     .then((response) => {
  //       setClients(response.data.data);
  //       message.info("Clients List Refreshed");
       
  //     })
  //     .catch((err) => {
  //       console.log(err)
  //       message.error(err);
  //     })
      
  //   } catch (error) {
  //    // dispatch(SetLoading(false))
  //     console.log(error);
      
  //   }finally{
  //   //  dispatch(SetLoading(false));
  //   }
  
  // };
  // Status Component Ends------------------------------------------------------------------------------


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

 

  
  const getClients = async () => {
    try {
      dispatch(SetLoading(true))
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
      dispatch(SetLoading(false))
      console.log(error);
      
    }finally{
      dispatch(SetLoading(false));
    }
  
  };

  
  const getAllCities = async () => {
    try {
      dispatch(SetLoading(true))
      const response= await axios.get("/api/cities")
      .then((response) => {
        setCities(response.data.data);
        console.log(response.message);
      
       
      })
      .catch((err) => {
        console.log(err)
        message.error(err);
      })
      
    } catch (error) {
      dispatch(SetLoading(false))
      console.log(error);
      
    }finally{
      dispatch(SetLoading(false));
    }
  
  }


  const getAllStates = async () => {
    try {
      dispatch(SetLoading(true))
      const response= await axios.get("/api/states")
      .then((response) => {
        setStates(response.data.data);
        console.log(response.message);
      
       
      })
      .catch((err) => {
        console.log(err)
        message.error(err);
      })
      
    } catch (error) {
      dispatch(SetLoading(false))
      console.log(error);
      
    }finally{
      dispatch(SetLoading(false));
    }
  
  }



  const getAllExperiences = async () => {
    try {
      dispatch(SetLoading(true))
      const response= await axios.get("/api/experiences")
      .then((response) => {
        setExperiences(response.data.data);
        console.log(response.message);
      
       
      })
      .catch((err) => {
        console.log(err)
        message.error(err);
      })
      
    } catch (error) {
      dispatch(SetLoading(false))
      console.log(error);
      
    }finally{
      dispatch(SetLoading(false));
    }
  
  };

  // Status Component Starts ---------------------------------------------------------------------------
  const excludedStatusSlugs = [
    "selected",
    "rejected",
    "abscond",
    "offer-released",
    "joined-organisation",
    "assessment-link-shared",
    "assessment-completed",
    "assessment-not-cleared",
    "assessment-not-completed",
    "assessment-status-pending",
    "assessment-cleared",
    "document-requested",
    "document-shared",
    "offer-pending",
    "salary-discussion-pending",
    "onboarding-processing",
    "onboarding-completed",
    "employee-code-pending"
];


  const gettaskStatus = async () => {
    try {
      const response = await axios.get("/api/status");
      const filteredStatus = response.data.data.filter((status) => {
        if (currentUser.userType === "employee") {
            return !excludedStatusSlugs.includes(status?.slug);
        }
        // For admin, no filtering is applied
        return true;
    });

    //add includeStatusSlugs array items to  filteredStatus
    // const addToSlug=filteredStatus.concat(includeStatusSlugs);
    // console.log("addToSlug:", addToSlug);

      setTaskStatus(filteredStatus);
      //console.log("taskStatus:", filteredStatus);
    } catch (error) {
      console.log(error);
      message.error(error.message);
    }
  };

  const allStatus=[
'Call Unanswered ',
    'Call Back Later',
    'Number Incorrect Or Not In Use ',
    'Already Working',
    'No Response',
    'Followup',
    '2nd Followup',
    '3rd And Final Followup',
    'Switched Off',
    'Not Interested',
    'Expecting High Package',
    'No Openings In The Location',
    'Age Limit Exceeded',
    'Looking For Higher Role',
    'Interview Not Attended',
    'Interview Rescheduled',
    'Interview Needs To Be Scheduled',
    'Interview Feedback Pending',
    'Assessment Link Shared ',
    'Assessment Completed',
    'Assessment Not Cleared',
    'Assessment Not Completed',
    'Assessment Status Pending',
    'Assessment Cleared',
    'Document Requested',
    'Document Shared',
    'Offer Pending',
    'Salary Discussion Pending',
    'Onboarding Processing',
    'Onboarding Completed',
    'Employee Code Pending',
    'Scheduled For Different Company',
    'Pending'

 ]


const allAdminStaus=[
    'Call Unanswered ',
    'Call Back Later',
    'Number Incorrect Or Not In Use ',
    'Already Working',
    'No Response',
    'Followup',
    '2nd Followup',
    '3rd And Final Followup',
    'Switched Off',
    'Not Interested',
    'Expecting High Package',
    'No Openings In The Location',
    'Age Limit Exceeded',
    'Looking For Higher Role',
    'Interview Scheduled',
    'Interview Not Attended',
    'Interview Rescheduled',
    'Interview Needs To Be Scheduled',
    'Interview Feedback Pending',
    'Selected',
    'Rejected',
    'Abscond',
    'Assessment Link Shared ',
    'Assessment Completed',
    'Assessment Not Cleared',
    'Assessment Not Completed',
    'Assessment Status Pending',
    'Assessment Cleared',
    'Document Requested',
    'Document Shared',
    'Offer Released ',
    'Offer Pending',
    'Salary Discussion Pending',
    'Onboarding Processing',
    'Onboarding Completed',
    'Employee Code Pending',
    'Joined Organisation',
    'Scheduled For Different Company',
    'Interview Not Scheduled',
    'Profile Not Suitable for the Job Role',
    'Pending'

 ]

 const adminSelection=  task?.taskStatus === 'selected' ||
  task?.taskStatus === 'rejected' ||
  task?.taskStatus === 'abscond' ||
  task?.taskStatus === 'offer-released' ||
  task?.taskStatus === 'joined-organisation'

  

 
  useEffect(()=>{

  
    getUsers();
    getClients();
   
    getAllCities()
    getAllStates()
    getAllExperiences()

    // Status Component
    gettaskStatus();
    

    if(task){

      setSelectedTaskStatus(task?.taskStatus)
      setSelectedClient(task?.client?._id)
      //setSelectedAssignedTo(task?.assignedTo._id)
      setSelectedAssignedBy(task?.assignedBy)
     // setSelectedInterviewStatus(task?.interviewStatus)
      setSelectedSource(task?.selectedSource)
      setSelectedExperience(task?.selectedSource)
      setSelectedTotalYearsOfExp(task?.selectedSource)
      setSelectedCurrentCtc(task?.selectedSource)
      setSelectedExpectedCtc(task?.selectedSource)
      setSelectedCurrentOrganisation(task?.selectedSource)
      setSelectedExperience(task?.experienceIn)
     // setSelectedCity(task?.candidatelocation)
      setSelectedSpecifyClient(task?.statusOrganisationNeedToSpecify)
      setInterviewDate(task?.interviewDate)
    
    }


  },[])

     // Status Component
  // const handleStatusChange = (e) => {
  //   setSelectedTaskStatus(e);
  //   console.log("selectedTaskStatus:", selectedTaskStatus);
  // };

 
  
  const handleDateInterviewChange = (event) => {
   
      setInterviewDate(event.target.value);

  }
  const handleDobChange = (event) => {
   
    setSelectedDob(event.target.value);

  }
  const handleFollowUpDate = (event) => {
   
    setSelectedFollowUpDate(event.target.value);

  }
  const handleSecondFollowUpDate = (event) => {
   
    setSelectedSecondFollowUpDate(event.target.value);

  }
  const handleThirdFollowUpDate = (event) => {
   
    setSelectedThirdFollowUpDate(event.target.value);

  }
  const handleStatusInterviewDate = (event) => {
   
    setSelectedStatusInterviewDate(event.target.value);

  }

  // Cloudinary Upload Code
  // ----------------------------------------------------------
//   const handleCloudinaryUpload = async (files) => {
    
//     const uploadedFileUrls = [];

//     for (let file of files) {
//         const formData = new FormData();
//         formData.append("file", file);
//         formData.append("upload_preset", UPLOAD_PRESET);
//         try {
//           dispatch(SetLoading(true))
//             const res = await axios.post(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/images/upload`, formData);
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


  // const handleUpload = (e) => {
    
  //     setFiles(e.target.files);
  // }

  const handleReset = () => {
    formRef.current?.resetFields();
  };



  const handleSubmit = async (values) => {
    dispatch(SetLoading(true));

 const selectedAssignedBy= task?.assignedBy?._id || currentUser?._id
    if(task){
      //update Query
      try {
        const fileUrls = await uploadImagesAndReturnUrls(files);
       
        const updatedValues = {
          ...values,
          _id: task._id, 
          interviewDate: interviewDate,
          client: selectedClient,
         // assignedTo: selectedAssignedTo,
          assignedBy: selectedAssignedBy,
          selectedExperience: selectedExperience,
          //candidatelocation: selectedCity,
          selectedTotalYearsOfExp: selectedTotalYearsOfExp,
          selectedCurrentCtc: selectedCurrentCtc,
          selectedExpectedCtc: selectedExpectedCtc,
          selectedCurrentOrganisation: selectedCurrentOrganisation,
          sourcedFromOthers: selectedSource ,
          taskStatus: selectedTaskStatus,
          experienceIn: selectedExperience,
          statusOrganisationNeedToSpecify: selectedSpecifyClient,
          organisationNeedToSpecify: selectedSpecifyClient,
          dob:selectedDob,
          statusFollowUpDate:selectedFollowUpDate,
          statusecondFollowUpDate:selectedSecondFollowUpDate,
          statusLastFollowUpDate:selectedThirdFollowUpDate,
          statusInterviewDate:selectedStatusInterviewDate,
          statusInterviewLocation:selectedStatusInterviewLocation,
          statusScheduledForDiffCompany: selectedScheduledForDiffCompany,
          assignedTo: currentUser?._id,
          createdBy: currentUser?._id,
          assignedBy:  currentUser?._id,
          files: fileUrls
    
        };

        console.log('updatedValues:', updatedValues);
        await axios.put("/api/tasks", updatedValues)
          .then((response) => {
            setShowEmployeeTaskForm(false);
            message.success(response.data.message);
   
        
          })
      } catch (error) {
        dispatch(SetLoading(false));
        message.error(error.message)
        
      }finally{
        dispatch(SetLoading(false));
      }
    
     

    }else{
       //Create Query
       try {
        const fileUrls = await uploadImagesAndReturnUrls(files);
       
        dispatch(SetLoading(true));
        const createValues = {
          ...values,
          interviewDate: interviewDate,
          client: selectedClient?._id,
          //assignedTo: selectedAssignedTo,
          assignedBy: selectedAssignedBy, 
          selectedExperience: selectedExperience,
         // candidatelocation: selectedCity,
          selectedTotalYearsOfExp: selectedTotalYearsOfExp,
          selectedCurrentCtc: selectedCurrentCtc,
          selectedExpectedCtc: selectedExpectedCtc,
          selectedCurrentOrganisation: selectedCurrentOrganisation,
          sourcedFromOthers: selectedSource ,
          taskStatus: selectedTaskStatus,
          experienceIn: selectedExperience,
          statusOrganisationNeedToSpecify: selectedSpecifyClient,
          organisationNeedToSpecify: selectedSpecifyClient,
          dob:selectedDob,
          statusFollowUpDate:selectedFollowUpDate,
          statusecondFollowUpDate:selectedSecondFollowUpDate,
          statusLastFollowUpDate:selectedThirdFollowUpDate,
          statusInterviewDate:selectedStatusInterviewDate,
          statusInterviewLocation:selectedStatusInterviewLocation,
          statusScheduledForDiffCompany: selectedScheduledForDiffCompany,
          assignedTo: currentUser?._id,
          createdBy: currentUser?._id,
          assignedBy:  currentUser?._id,
          files: fileUrls
    
        };
        console.log(createValues);

        await axios.post("/api/tasks/employee-tasks", createValues)
          .then((response) => {
            setShowEmployeeTaskForm(false);
            message.success(response.data.message);
            reloadData()
          })
      } catch (error) {
        dispatch(SetLoading(false));
        message.error(error.message)
        
      }finally{
        dispatch(SetLoading(false));
      }
    }
  }
  
     
    const ReloadPage = () => {
      window.location.reload();
   
      };

  const handleRemove = (id) => {
    const newFormItems = formItems.filter((item) => item.id !== id);
    setFormItems(newFormItems);
  };



  return (

    <div>
    {loading&&<Loader/>}
      <Row gutter={[32, 48]}>
        <Col span={24}>
          <Modal
            title={ task ? "Update Task Emp": "Add Task Emp"}
            open={showEmployeeTaskForm}
            onCancel={() => {
           
              setShowEmployeeTaskForm(false);
            }}
            width={1200}
           
            footer={null}
          >
          
            <Form 
            onFinish={handleSubmit} 
            layout="vertical"
            initialValues={
             { ...task,
                'interviewDate':task?.interviewDate,
                'client':task?.client,
                'assignedTo':task?.assignedTo,
                'assignedBy':task?.assignedBy,
                'experienceInSales':task?.experienceInSales,
                'totalExperience':task?.totalExperience,
                'currentCtc':task?.currentCtc,
                'expectedCtc':task?.expectedCtc,}
                }
            >
              {" "}
        
              <Row gutter={[32, 48]}>
             
              <Col span={24}>
              <Upload.Dragger
                maxCount={5} // Set the maximum number of files allowed
                label="Upload Your Files Here"
                listType="picture-card"
                showUploadList={{ showPreviewIcon: false, showRemoveIcon: true, showDownloadIcon: false }}
                beforeUpload={() => false} // Remove if you have your own beforeUpload logic
                onChange={(info) => {
                  const { fileList } = info;
                  // Handle file changes here
                  setFiles(fileList.map((file) => file.originFileObj));
                  console.log("These are files", files);
                }}
              >
                Click To Upload or Your Files Here
              </Upload.Dragger>
            </Col>

       
             </Row>

             <Row gutter={[32, 48]}>


           {task?.manualTask && <Col span={24}>
              <Form.Item label="Task " name="manualTask">
                <TextArea placeholder="Enter a description" rows={15} style={{ minHeight: '300px' }}  />
              </Form.Item>
            </Col>}

                <Col span={8}>
                  <Form.Item required
                    name="candidateName"
                    label={
                      <span>
                        Candidate Name&nbsp;
                       
                      </span>
                    }
                    
                   
                    // rules={[
                    //   {
                    //     required: true,
                    //     message: "Please input the candidate's name!",
                    //   },
                    //   {
                    //     pattern: /^[A-Za-z0-9 ]+$/,
                    //     message: "Name can only contain alphanumeric characters and spaces.",
                    //   },
                    // ]}
                                    >
                    <Input />
                  </Form.Item>

                  </Col>


                  <Col span={8}>
                  <Form.Item required
                    name="candidatePhone"
                    label={
                      <span>
                        Candidate Phone&nbsp;
                       
                      </span>
                    }
                                    >
                    <Input required type="number" />
                  </Form.Item>
                </Col>


                <Col span={8}>
                  <Form.Item
                    name="candidateAlternatePhone"
                    label="Candidate Alternative Number"
                        //   rules={[
                        //   {
                        //     required: true,
                        //     message: "Please input the candidate's phone number!",
                        //   },
                        //   {
                        //     pattern: /^[0-9]+$/,
                        //     message: "Phone number can only contain digits.",
                        //   },
                        //   {
                        //     min: 10,
                        //     max: 15,
                        //     message: "Phone number must be between 10 to 15 digits.",
                        //   },
                        // ]}
                   >
                    <Input  type="number"  />
                  </Form.Item>
                </Col>
                 </Row>
           

                <Row gutter={[32, 48]}>

                <Col span={8}>
                  <Form.Item required
                    name="candidateEmail"
                    label={
                      <span>
                        Candidate Email&nbsp;
                       
                      </span>
                    }
                                      >
                    <Input />
                  </Form.Item>
                </Col>

                <Col span={8}>
                  <Form.Item required
                    name="dob"
              
                    
                    label={
                      <span>
                        Candidate DOB&nbsp;
                       
                      </span>
                    }
                                      >
                 <Input required
                      type="date"
                   
                      id="dob"
                 
                     // value={interviewDate}
                      value={task? task?.dob : selectedDob}
                      onChange={handleDobChange}
                  />
                  </Form.Item>
                </Col>

             
             
          
          </Row>
            <Row gutter={[32, 48]}>
                
             
            <Col span={6}>
            

            <Form.Item   name="experienceIn" 
            label={
                      <span>
                       Experience In&nbsp;
                        
                      </span>
                    } 
                >
            <Select placeholder="Select Your Experience"  defaultValue="Nil"  onChange={(e)=>setSelectedExperience(e)} value={selectedExperience} >
            {/* "clients && " is used to mount the component only if the "clients data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
            <Option value="Nil">Nil</Option>
              {Array.isArray(experiences)  && experiences && experiences.map((experience) => (
                <Option key={experience?._id}  value={experience?._id}>
                  {experience?.name}
                  </Option>
                
              ))}

            </Select>
          

            </Form.Item>
            </Col>

            <Col span={6}>
{/* 
            <Form.Item   name="candidateLocation" 

           label={
                      <span>
                        Candidate Location&nbsp;
                        
                      </span>
                    }
            >
            <Select placeholder="Select a City" defaultValue="Nil"  onChange={(e)=>setSelectedCity(e)} value={selectedCity} showSearch  >
            <Option value="Nil">Nil</Option>
            {Array.isArray(cities)  && cities && cities.map((city, index) => (
                <Option key={index} value={city?.name}>
                  {city?.name}
                  </Option>
                
              ))} </Select>
              {selectedCity}
              </Form.Item> */}

              <Form.Item
                name="candidateLocation"
                label={
                  <span>
                    Candidate Location&nbsp;
                    
                  </span>
                }
                initialValue="Nil"
              >
                <Select placeholder="Select a City" showSearch>
                  <Option value="Nil">Nil</Option>
                  {Array.isArray(cities) && cities.map((city, index) => (
                    <Option key={index} value={city?.name}>
                      {city?.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              {/* <Form.Item label="WORK LOCATION" name="workLocation"  >
                        <Select placeholder="Select a Location"  onChange={(e)=>setSelectedLocation(e)} >
                          {Array.isArray(allLocations) && allLocations.map((location, index) => (
                            <Option key={index} value={location?._id}>
                              {location?.name}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item> */}
            </Col>
                            
            

                      <Col span={6}>
                          <Form.Item  name="totalYearsOfExp" showSearch
                          label={
                      <span>
                       Total Years OF Experience&nbsp;
                        
                      </span>
                    }
                          >
                            <Select defaultValue="Nil"  placeholder="Select a Source" onChange={(e)=>setSelectedTotalYearsOfExp(e)}  >
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="1"> 1 Year</Option>
                              <Option value="2">2 Years</Option>
                              <Option value="3">3 Years</Option>
                              <Option value="4">4 Years</Option>
                              <Option value="5">5 Years</Option>
                              <Option value="6">6 Years </Option>
                              <Option value="7">7 Years</Option>
                              <Option value="8">8 Years</Option>
                              <Option value="9">9 Years </Option>
                              <Option value="10">10 Years </Option>
                              <Option value="11">11 Years </Option>
                              <Option value="12">12 Years </Option>
                              <Option value="13">13 Years </Option>
                              <Option value="14">14 Years </Option>
                              <Option value="15">15 Years </Option>
                              <Option value="16">16 Years </Option>
                              <Option value="17">17 Years </Option>
                              <Option value="18">18 Years </Option>
                              <Option value="19">19 Years </Option>
                              <Option value="20">20 Years </Option>
                              <Option value="twentyAbove">20 Years Plus</Option>
                          
                     
                            </Select>
                          </Form.Item>
                         
                        </Col>
                      <Col span={6}>
                          <Form.Item name="sourcedFrom"
                          label={
                            <span>
                              Sourced From&nbsp;
                              
                            </span>
                          }
                          >
                            <Select defaultValue="Nil"  placeholder="Select a Source" onChange={(e)=>setSelectedSource(e)} value={selectedSource} >
                              <Option value="nil"> Nil</Option>
                              <Option value="hirect"> Hirect</Option>
                              <Option value="quiker"> Quiker</Option>
                              <Option value="expertai"> Expertai</Option>
                              <Option value="nakuri"> Nakuri</Option>
                              <Option value="screenshot"> Screeshot</Option>
                              <Option value="direct_resumes"> Direct Resumes </Option>
                              <Option value="referral"> Referral</Option>
                              <Option value="telegram"> Telegram</Option>
                              <Option value="social_media"> Social Media </Option>
                              <Option value="others"> Others (Specify)</Option>
                     
                            </Select>
                          </Form.Item>
                          {( selectedSource === "others" || task?.sourcedFrom === 'others') && <Form.Item
                              name="sourcedFromOthers"
                              label="Other Sources"
                              // rules={[
                              //   {
                              //     required: true,
                              //     message: "Please input the candidate's city!",
                              //   },
                              // ]}
                                    
                            >
                          <Input />
                        </Form.Item>}
                          
                        </Col>



              </Row>
             
              <Row gutter={[32, 48]}>
              
              <Col span={8}>
                          <Form.Item name="currentCtc"
                          label={
                            <span>
                              Current CTC&nbsp;
                              
                            </span>
                          }
                          >
                            <Select defaultValue="Nil"  placeholder="Select a Source" onChange={(e)=>setSelectedCurrentCtc(e)} value={selectedCurrentCtc} >
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="1"> 1 Lakh</Option>
                              <Option value="2">2 Lakhs</Option>
                              <Option value="3">3 Lakhs</Option>
                              <Option value="4">4 Lakhs</Option>
                              <Option value="5">5 Lakhs</Option>
                              <Option value="6">6 Lakhs </Option>
                              <Option value="7">7 Lakhs</Option>
                              <Option value="8">8 Lakhs</Option>
                              <Option value="9">9 Lakhs </Option>
                              <Option value="10">10 Lakhs </Option>
                              <Option value="11">11 Lakhs </Option>
                              <Option value="12">12 Lakhs </Option>
                              <Option value="13">13 Lakhs </Option>
                              <Option value="14">14 Lakhs </Option>
                              <Option value="15">15 Lakhs </Option>
                              <Option value="16">16 Lakhs </Option>
                              <Option value="17">17 Lakhs </Option>
                              <Option value="18">18 Lakhs </Option>
                              <Option value="19">19 Lakhs </Option>
                              <Option value="20">20 Lakhs </Option>
                              <Option value="21">21 Lakhs </Option>
                              <Option value="22">22 Lakhs </Option>
                              <Option value="23">23 Lakhs </Option>
                              <Option value="24">24 Lakhs </Option>
                              <Option value="25">25 Lakhs </Option>
                              <Option value="26">26 Lakhs </Option>
                              <Option value="27">27 Lakhs </Option>
                              <Option value="28">28 Lakhs </Option>
                              <Option value="29">29 Lakhs </Option>
                              <Option value="30">30 Lakhs </Option>
                              <Option value="thirtyLakhsPlus">30 Lakhs Plus</Option>
                          
                     
                            </Select>
                          </Form.Item>
                         
                        </Col>
                        <Col span={8}>
                          <Form.Item name="expectedCtc"
                         label={
                            <span>
                            Expected CTC&nbsp;
                              
                            </span>
                          }
                          >
                            <Select defaultValue="Nil"  placeholder="Select a Source" onChange={(e)=>setSelectedExpectedCtc(e)} value={selectedExpectedCtc} >
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="1"> 1 Lakh</Option>
                              <Option value="2">2 Lakhs</Option>
                              <Option value="3">3 Lakhs</Option>
                              <Option value="4">4 Lakhs</Option>
                              <Option value="5">5 Lakhs</Option>
                              <Option value="6">6 Lakhs </Option>
                              <Option value="7">7 Lakhs</Option>
                              <Option value="8">8 Lakhs</Option>
                              <Option value="9">9 Lakhs </Option>
                              <Option value="10">10 Lakhs </Option>
                              <Option value="11">11 Lakhs </Option>
                              <Option value="12">12 Lakhs </Option>
                              <Option value="13">13 Lakhs </Option>
                              <Option value="14">14 Lakhs </Option>
                              <Option value="15">15 Lakhs </Option>
                              <Option value="16">16 Lakhs </Option>
                              <Option value="17">17 Lakhs </Option>
                              <Option value="18">18 Lakhs </Option>
                              <Option value="19">19 Lakhs </Option>
                              <Option value="20">20 Lakhs </Option>
                              <Option value="21">21 Lakhs </Option>
                              <Option value="22">22 Lakhs </Option>
                              <Option value="23">23 Lakhs </Option>
                              <Option value="24">24 Lakhs </Option>
                              <Option value="25">25 Lakhs </Option>
                              <Option value="26">26 Lakhs </Option>
                              <Option value="27">27 Lakhs </Option>
                              <Option value="28">28 Lakhs </Option>
                              <Option value="29">29 Lakhs </Option>
                              <Option value="30">30 Lakhs </Option>
                              <Option value="thirtyLakhsPlus">30 Lakhs PLUS</Option>
                          
                     
                            </Select>
                          </Form.Item>
                         
                        </Col>
                    <Col span={8}>
                          <Form.Item  name="workingStatus"  
                         label={
                            <span>
                            Working Status&nbsp;
                              
                            </span>
                          }
                          >
                            {/* <Select defaultValue="Nil" onChange={(e)=>setSelectedCurrentOrganisation(e)} value={selectedCurrentOrganisation}  > */}

                            <Select defaultValue="Nil" >
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="working"> Working</Option>
                              <Option value="noticePeriod"> Notice Period </Option>
                              <Option value="relived">Relieved</Option>
                              <Option value="noJob"> No Job</Option>
                              <Option value="pending"> Pending</Option>

                            </Select>


                            </Form.Item>
                       </Col>
                    
                    <Col span={8}>
                    <Form.Item   name="CurrentOrganisation" label='Current Organisation' >
                     <Input />
                    </Form.Item>
                         
                    </Col>

                <Col span={8}>

                  <Form.Item   name="client" 
                  label={
                            <span>
                            Select Client&nbsp;
                              
                            </span>
                          }
                      >
                  <Select placeholder="Select a client name" defaultValue="Nil"  onChange={(e)=>setSelectedClient(e)} value={selectedClient} >
                  <Option value="Nil">Nil</Option>
                    {Array.isArray(clients)  && clients && clients.map((client, index) => (
                      <Option key={index}  value={client?._id}>
                        {client?.clientName}
                        </Option>
                      
                    ))}
                  
                  </Select>
                  <p>Selected option: {selectedClient}</p> 
                 

              </Form.Item>
              
                </Col>


                { isAdmin && (    <Col span={8}>

                  <Form.Item  name="client" 
                  label={
                            <span>
                           Assigned To&nbsp;
                              
                            </span>
                          }
                      >
                  <Select 
                  placeholder="Select a Assigned To"
                  name="assignedTo"
                  defaultValue="Nil" 
                 showSearch >
                  <Option value="Nil">Nil</Option>
                            {Array.isArray(allUsers)  && allUsers && allUsers.map((user, index) => (
                              <Option key={index} id={user?._id} value={user?._id}>
                                {user?.email}
                                </Option>
                              
                            ))}
                          
                          </Select>
                      
                        

              </Form.Item>
              
                </Col>
                )}
          
               </Row>


  {/* Admin Assigned To  Component Starts Here ------------------------------------------------------------------------- */}

     {/* { isAdmin && (  
      
    <Row gutter={[32, 48]}>
   <Col span={8}>
   <Select 
    placeholder="Select a Assigned To"
    name="assignedTo"
    onChange={(e)=>setSelectedAssignedTo((e))} value={selectedAssignedTo} showSearch >
      
      {Array.isArray(allUsers)  && allUsers && allUsers.map((user, index) => (
        <Select.Option key ={user._id}  value={user?._id}>
          {user?.email}
          </Select.Option>
        
      ))}
     
    </Select>
    </Col>
    <p>Selected AssignedTo: {selectedAssignedTo?.email}</p> 
   
 
    </Row>

    )} */}
  {/* Admin Assigned To  Component Ends Here ------------------------------------------------------------------------- */}
            
               
  {/* Status Component Starts Here ------------------------------------------------------------------------- */}

   <Row gutter={[32, 48]}>
   <Col span={24}>
   <Form.Item   name="taskStatus" 
    label={
          <span>
          {isAdmin? 'Admin Status ': 'Status'}&nbsp;
        
          </span>
          }

      >
     { isAdmin && ( <Select 
    placeholder="Select a Task Status"
    name="taskStatus"
    defaultValue="Nil" 
    onChange={(e)=>setSelectedTaskStatus((e))} value={selectedTaskStatus} showSearch  >
        <Option value="Nil">Nil</Option>
        {Array.isArray(allAdminStaus)  && allAdminStaus && allAdminStaus.map((status, index) => (
        <Select.Option key ={index}  value={status}>
          {status}
          </Select.Option>
          
      ))}
    
     
    </Select> )}
  
     { isEmployee && ( <Select 
    placeholder="Select a Task Status"
    name="taskStatus"
    defaultValue="Nil" 
    onChange={(e)=>setSelectedTaskStatus((e))} value={selectedTaskStatus} showSearch  >
        <Option value="Nil">Nil</Option>
        {Array.isArray(allStatus)  && allStatus && allStatus.map((status, index) => (
        <Select.Option key ={index}  value={status}>
          {status}
          </Select.Option>
          
      ))}
    
     
    </Select> )}
  
    
   
    
    
    {(selectedTaskStatus === 'followup' ||selectedTaskStatus === 'FOLLOWUP'|| selectedTaskStatus === 'Followup'|| 
  selectedTaskStatus === '2nd-followup' || selectedTaskStatus === '2NDFOLLOWUP' ||selectedTaskStatus === '2nd Followup'|| 
   selectedTaskStatus === '3rd-and-final-followup'||  selectedTaskStatus === '3RDANDFINALFOLLOWUP'|| selectedTaskStatus === '3rd And Final Followup') && (
    <Row gutter={[32, 48]} style={{ paddingTop: "50px" }}>
      <Col span={8}>
        <Form.Item required name="statusFollowUpDate" label="Followup Date">
          {/* <Input /> */}
          <Input required
                      type="date"
                      className="datetime"
                      id="statusFollowUpDate"
                      name="statusFollowUpDate"
                     // value={interviewDate}
                      value={task? formatDate(task?.statusFollowUpDate) : statusFollowUpDate}
                      onChange={handleFollowUpDate}
                  />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="statusecondFollowUpDate" label="2nd Followup Date">
          {/* <Input />
           */}
           <Input 
                      type="date"
                      className="datetime"
                      id="statusecondFollowUpDate"
                      name="statusecondFollowUpDate"
                     // value={interviewDate}
                      value={task? formatDate(task?.statusecondFollowUpDate) : statusecondFollowUpDate}
                      onChange={handleSecondFollowUpDate}
                  />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="statusLastFollowUpDate" label="Final Followup Date">
          {/* <Input /> */}

          <Input 
                      type="date"
                      className="datetime"
                      id="statusLastFollowUpDate"
                      name="statusLastFollowUpDate"
                     // value={interviewDate}
                      value={task? formatDate(task?.statusLastFollowUpDate) : statusLastFollowUpDate}
                      onChange={handleThirdFollowUpDate}
                  />
        </Form.Item>
      </Col>
    
    </Row>
  )
}

   


{selectedTaskStatus === "expectedhighpackage" || selectedTaskStatus === "Expected High Package" &&    

 ( <Row gutter={[32, 48]}>
              
              <Col span={6}>
                          <Form.Item name="currentCtc"
                label={
                  <span>
                  CURRENT CTC&nbsp;
               
                  </span>
                  }

                          >
                            <Select defaultValue="Nil"  placeholder="Select a Source" onChange={(e)=>setSelectedCurrentCtc(e)} value={selectedCurrentCtc} showSearch >
                              <Select.Option value="Nil">Select One</Select.Option>
                              <Select.Option value="fresher"> Fresher</Select.Option>
                              <Select.Option value="1"> 1 Lakh</Select.Option>
                              <Select.Option value="2">2 Lakhs</Select.Option>
                              <Select.Option value="3">3 Lakhs</Select.Option>
                              <Select.Option value="4">4 Lakhs</Select.Option>
                              <Select.Option value="5">5 Lakhs</Select.Option>
                              <Select.Option value="6">6 Lakhs </Select.Option>
                              <Select.Option value="7">7 Lakhs</Select.Option>
                              <Select.Option value="8">8 Lakhs</Select.Option>
                              <Select.Option value="9">9 Lakhs </Select.Option>
                              <Select.Option value="10">10 Lakhs </Select.Option>
                              <Select.Option value="11">11 Lakhs </Select.Option>
                              <Select.Option value="12">12 Lakhs </Select.Option>
                              <Select.Option value="13">13 Lakhs </Select.Option>
                              <Select.Option value="14">14 Lakhs </Select.Option>
                              <Select.Option value="15">15 Lakhs </Select.Option>
                              <Select.Option value="16">16 Lakhs </Select.Option>
                              <Select.Option value="17">17 Lakhs </Select.Option>
                              <Select.Option value="18">18 Lakhs </Select.Option>
                              <Select.Option value="19">19 Lakhs </Select.Option>
                              <Select.Option value="20">20 Lakhs </Select.Option>
                              <Select.Option value="21">21 Lakhs </Select.Option>
                              <Select.Option value="22">22 Lakhs </Select.Option>
                              <Select.Option value="23">23 Lakhs </Select.Option>
                              <Select.Option value="24">24 Lakhs </Select.Option>
                              <Select.Option value="25">25 Lakhs </Select.Option>
                              <Select.Option value="26">26 Lakhs </Select.Option>
                              <Select.Option value="27">27 Lakhs </Select.Option>
                              <Select.Option value="28">28 Lakhs </Select.Option>
                              <Select.Option value="29">29 Lakhs </Select.Option>
                              <Select.Option value="30">30 Lakhs </Select.Option>
                              <Select.Option value="thirtyLakhsPlus">30 Lakhs PLUS</Select.Option>
                          
                     
                            </Select>
                          </Form.Item>
                         
                        </Col>
                        <Col span={6}>
                          <Form.Item  name="expectedCtc"
                                  label={
                  <span>
                  Expected CTC &nbsp;
               
                  </span>
                  } >
                            <Select defaultValue="Nil"  placeholder="Select a Source" onChange={(e)=>setSelectedExpectedCtc(e)} value={selectedExpectedCtc} showSearch >
                              <Select.Option value="Nil">Select One</Select.Option>
                              <Select.Option value="fresher"> Fresher</Select.Option>
                              <Select.Option value="1"> 1 Lakh</Select.Option>
                              <Select.Option value="2">2 Lakhs</Select.Option>
                              <Select.Option value="3">3 Lakhs</Select.Option>
                              <Select.Option value="4">4 Lakhs</Select.Option>
                              <Select.Option value="5">5 Lakhs</Select.Option>
                              <Select.Option value="6">6 Lakhs </Select.Option>
                              <Select.Option value="7">7 Lakhs</Select.Option>
                              <Select.Option value="8">8 Lakhs</Select.Option>
                              <Select.Option value="9">9 Lakhs </Select.Option>
                              <Select.Option value="10">10 Lakhs </Select.Option>
                              <Select.Option value="11">11 Lakhs </Select.Option>
                              <Select.Option value="12">12 Lakhs </Select.Option>
                              <Select.Option value="13">13 Lakhs </Select.Option>
                              <Select.Option value="14">14 Lakhs </Select.Option>
                              <Select.Option value="15">15 Lakhs </Select.Option>
                              <Select.Option value="16">16 Lakhs </Select.Option>
                              <Select.Option value="17">17 Lakhs </Select.Option>
                              <Select.Option value="18">18 Lakhs </Select.Option>
                              <Select.Option value="19">19 Lakhs </Select.Option>
                              <Select.Option value="20">20 Lakhs </Select.Option>
                              <Select.Option value="21">21 Lakhs </Select.Option>
                              <Select.Option value="22">22 Lakhs </Select.Option>
                              <Select.Option value="23">23 Lakhs </Select.Option>
                              <Select.Option value="24">24 Lakhs </Select.Option>
                              <Select.Option value="25">25 Lakhs </Select.Option>
                              <Select.Option value="26">26 Lakhs </Select.Option>
                              <Select.Option value="27">27 Lakhs </Select.Option>
                              <Select.Option value="28">28 Lakhs </Select.Option>
                              <Select.Option value="29">29 Lakhs </Select.Option>
                              <Select.Option value="30">30 Lakhs </Select.Option>
                              <Select.Option value="thirtyLakhsPlus">30 Lakhs Plus</Select.Option>
                          
                     
                            </Select>
                          </Form.Item>
                         
                        </Col>
                        </Row>)}


       {selectedTaskStatus === "no-openings-in-the-location" || selectedTaskStatus === "No Openings In The Location" &&    <Row gutter={[32, 48]}>
       <Col span={6}>
             <Form.Item  name="statusCity"
                     label={
                  <span>
                  Select City &nbsp;
               
                  </span>
                  }

             >
             <Select placeholder="Select a City" defaultValue="Nil"  onChange={(e)=>setSelectedNoOpeningInCity((e))} value={selectedNoOpeningInCity}  >
             <Option value="Nil">Nil</Option>
              {Array.isArray(cities)  && cities && cities.map((city, index) => (
                <Select.Option key={index}  value={city?._id}>
                  {city?.name} 
                  </Select.Option>
                
              ))}

            </Select>
               
             </Form.Item>
            
           </Col>
       <Col span={6}>
             <Form.Item  name="statusState"
                     label={
                  <span>
                  Select State &nbsp;
               
                  </span>
                  }

             >
             <Select placeholder="Select a State" onChange={(e)=>setSelectedNoOpeningInState((e))} value={selectedNoOpeningInState}  >
              {Array.isArray(states)  && states && states?.map((state, index) => (
                <Select.Option key={index}  value={state?._id}>
                  {state?.name}
                  </Select.Option>
                
              ))}

            </Select>
               
             </Form.Item>
            
           </Col>
           </Row>}


       {selectedTaskStatus === 'age-limit-exceeded' || selectedTaskStatus === 'Age Limit Exceeded'  &&
       
        (<Row gutter={[32, 48]} style={{marginTop:"30px"}}>
            <Col span={8}
            >
            <Form.Item
                name="statusExceededAge" 
                label={
                  <span>
                Enter Age &nbsp;
               
                  </span>
                  }>
           
                

                <Input required type="number" />
            </Form.Item>
            </Col>
          
            
        </Row>)
       }
   
       {selectedTaskStatus === 'interview-needs-to-be-scheduled' || selectedTaskStatus === 'Interview Needs To Be Scheduled'&&
       
        (<Row gutter={[32, 48]} className={{paddingTop:"50px"}}>
            {/* <Col span={8}>
            <Form.Item
                name="statusInterviewLocation"
                label="Interview Location">
                <Input />
            </Form.Item>
            </Col> */}

            <Col span={8}>

            <Form.Item   name="statusInterviewLocation"  
                   label={
                  <span>
                 Interview Location&nbsp;
               
                  </span>
                  }

            >
            <Select placeholder="Select a City" defaultValue="Nil"  onChange={(e)=>setSelectedStatusInterviewLocation(e)} value={selectedStatusInterviewLocation} showSearch  >
            <Option value="Nil">Nil</Option>
              {Array.isArray(cities)  && cities && cities.map((city, index) => (
                <Option key={index} value={city?.name}>
                  {city?.name}
                  </Option>
                
              ))} </Select>
              {selectedCity}
              </Form.Item>

  {/* <Form.Item label="WORK LOCATION" name="workLocation"  >
            <Select placeholder="Select a Location"  onChange={(e)=>setSelectedLocation(e)} >
              {Array.isArray(allLocations) && allLocations.map((location, index) => (
                <Option key={index} value={location?._id}>
                  {location?.name}
                </Option>
              ))}
            </Select>
          </Form.Item> */}
</Col>
       
    
          
            <Col span={8}>
            <Form.Item
                name="statusInterviewDate"
                label={
                  <span>
                  Interview Date&nbsp;
               
                  </span>
                  }

              >
                        

                <Input required
                      type="date"
                      className="datetime"
                      id="statusInterviewDate"
                      name="statusInterviewDate"
                     // value={interviewDate}
                      value={task? formatDate(task?.statusInterviewDate) : formatDate(statusInterviewDate)}
                      onChange={handleStatusInterviewDate}
                  />
            </Form.Item>
            </Col>
          
            <Col span={8}>
            <Form.Item
                name="statusInterviewBranch"
                label={
                  <span>
                  Interview Branch&nbsp;
               
                  </span>
                  }
               >
                        

                <Input />
            </Form.Item>
            </Col>
          
            <Col span={8}>
            <Form.Item
                name="statusCompanyFor"
                label={
                  <span>
                 Company&nbsp;
               
                  </span>
                  }
               >



                <Input />
            </Form.Item>
            </Col>
          
            <Col span={8}>
            <Form.Item
                name="statusCibilScore"
                
                label={
                  <span>
                 Cibil Score&nbsp;
               
                  </span>
                  }>
                
                <Input />
            </Form.Item>
            </Col>
          
            
        </Row>)
       }
         
  {(selectedTaskStatus === 'expecting-higher-package' || selectedTaskStatus === 'Expecting High Package') &&
  
           <Col span={8}>
                          <Form.Item name="statusCurrentCtc"
                          label={
                            <span>
                              Current CTC&nbsp;
                             
                            </span>
                          }
                          >
                            <Select defaultValue="Nil"  placeholder="Select a Source" >
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="1"> 1 Lakh</Option>
                              <Option value="2">2 Lakhs</Option>
                              <Option value="3">3 Lakhs</Option>
                              <Option value="4">4 Lakhs</Option>
                              <Option value="5">5 Lakhs</Option>
                              <Option value="6">6 Lakhs </Option>
                              <Option value="7">7 Lakhs</Option>
                              <Option value="8">8 Lakhs</Option>
                              <Option value="9">9 Lakhs </Option>
                              <Option value="10">10 Lakhs </Option>
                              <Option value="11">11 Lakhs </Option>
                              <Option value="12">12 Lakhs </Option>
                              <Option value="13">13 Lakhs </Option>
                              <Option value="14">14 Lakhs </Option>
                              <Option value="15">15 Lakhs </Option>
                              <Option value="16">16 Lakhs </Option>
                              <Option value="17">17 Lakhs </Option>
                              <Option value="18">18 Lakhs </Option>
                              <Option value="19">19 Lakhs </Option>
                              <Option value="20">20 Lakhs </Option>
                              <Option value="21">21 Lakhs </Option>
                              <Option value="22">22 Lakhs </Option>
                              <Option value="23">23 Lakhs </Option>
                              <Option value="24">24 Lakhs </Option>
                              <Option value="25">25 Lakhs </Option>
                              <Option value="26">26 Lakhs </Option>
                              <Option value="27">27 Lakhs </Option>
                              <Option value="28">28 Lakhs </Option>
                              <Option value="29">29 Lakhs </Option>
                              <Option value="30">30 Lakhs </Option>
                              <Option value="thirtyLakhsPlus">30 Lakhs Plus</Option>
                          
                     
                            </Select>
                          </Form.Item>
                          </Col>}

                          
                      {(selectedTaskStatus === 'scheduled-for-different-company' || selectedTaskStatus === 'Scheduled For Different Company') &&
                      
                      <Col span={8}>
                      <Form.Item  
                    label="Select Company"
                                name="scheduledForDiffCompany" 
                    // rules={[
                    //       {
                    //         required: true,
                    //         message: "Please select a client!",
                    //       },
                    //     ]} 
                        >
                    <Select placeholder="Select a Company Name" onChange={(e)=>setSelectedScheduledForDiffCompany((e))} value={selectedScheduledForDiffCompany} >
                    {/* "clients && " is used to mount the component only if the "clients data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                      {Array.isArray(clients)  && clients && clients.map((client) => (
                        <Select.Option key={client?._id} id={client?._id} value={client?._id}>
                          {client?.clientName}
                          </Select.Option>
                        
                      ))}

                    </Select>

                    </Form.Item>
               
                 </Col>}
                         
                          {(selectedTaskStatus === 'expecting-higher-package' || selectedTaskStatus === 'Expecting High Package') && 
                          
                          <Col span={8}>
                          <Form.Item name="statusExpectedCtc"
                         label={
                            <span>
                            Expected CTC&nbsp;
                             
                            </span>
                          }
                          >
                            <Select defaultValue="Nil"  placeholder="Select a Source"   >
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="1"> 1 Lakh</Option>
                              <Option value="2">2 Lakhs</Option>
                              <Option value="3">3 Lakhs</Option>
                              <Option value="4">4 Lakhs</Option>
                              <Option value="5">5 Lakhs</Option>
                              <Option value="6">6 Lakhs </Option>
                              <Option value="7">7 Lakhs</Option>
                              <Option value="8">8 Lakhs</Option>
                              <Option value="9">9 Lakhs </Option>
                              <Option value="10">10 Lakhs </Option>
                              <Option value="11">11 Lakhs </Option>
                              <Option value="12">12 Lakhs </Option>
                              <Option value="13">13 Lakhs </Option>
                              <Option value="14">14 Lakhs </Option>
                              <Option value="15">15 Lakhs </Option>
                              <Option value="16">16 Lakhs </Option>
                              <Option value="17">17 Lakhs </Option>
                              <Option value="18">18 Lakhs </Option>
                              <Option value="19">19 Lakhs </Option>
                              <Option value="20">20 Lakhs </Option>
                              <Option value="21">21 Lakhs </Option>
                              <Option value="22">22 Lakhs </Option>
                              <Option value="23">23 Lakhs </Option>
                              <Option value="24">24 Lakhs </Option>
                              <Option value="25">25 Lakhs </Option>
                              <Option value="26">26 Lakhs </Option>
                              <Option value="27">27 Lakhs </Option>
                              <Option value="28">28 Lakhs </Option>
                              <Option value="29">29 Lakhs </Option>
                              <Option value="30">30 Lakhs </Option>
                              <Option value="thirtyLakhsPlus">30 Lakhs Plus</Option>
                          
                     
                            </Select>
                          </Form.Item>
                         
                        </Col>}
                      
   
       {selectedTaskStatus === 'joined-organisation' || selectedTaskStatus === 'Joined Organisation' &&
       
        (<Row gutter={[32, 48]} className={{paddingTop:"50px"}}>
            <Col span={8}>
            <Form.Item
                name="statusJoinedOrganisation"
                
                label={
                  <span>
                Employee Code&nbsp;
               
                  </span>
                  }>
                <Input />
            </Form.Item>
            </Col>

            <Col span={6}>

            <Form.Item 
            label={
                  <span>
                 Select Client&nbsp;
               
                  </span>
                  }
                   name="scheduledForDiffCompany" 
            // rules={[
            //       {
            //         required: true,
            //         message: "Please select a client!",
            //       },
            //     ]} 
                >
            <Select placeholder="Select a Company" defaultValue="Nil"  onChange={(e)=>setSelectedSpecifyClient((e))} value={selectedSpecifyClient}  >
            <Option value="Nil">Nil</Option>
            {Array.isArray(clients)  && clients && clients.map((client) => (
                <Select.Option key={client?._id}  value={client?._id}  >
                  {client?.clientName}
                  </Select.Option>
                
              ))}

            </Select>

            </Form.Item>
            </Col>
          
            
        </Row>)
       }
      </Form.Item>
   
                </Col>
              </Row>

      

 
 {/* Status Component Ends Here ------------------------------------------------------------------------- */}

              <Row gutter={[32, 48]}>
                <Col span={24}>
                  <Form.Item name="remarks" label={
                  <span>
                 Remarks&nbsp;
                
                  </span>
                  }>
                    <TextArea
                      rows={3}
                      placeholder="Input your Description Here"
                      maxLength={10000}
                    />
                  </Form.Item>
                </Col>
              </Row>
              
               <Row gutter={[32, 48]} >
                <Col span={24}>
                  <Form.Item>
                    <Button htmlType="submit"  style={{margin: "50px", color :"white", background:"#213555" }}>
                      Submit
                    </Button>
                    <Button type="primary" danger onClick={ReloadPage} style={{backgroundColor:"#ff7875"}} >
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
