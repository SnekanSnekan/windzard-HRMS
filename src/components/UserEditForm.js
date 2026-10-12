import React from 'react'
import { Modal } from 'antd'
import { Form, Input, Button, message,Select, Row, Col, Divider, Space, Upload, DatePicker  } from "antd";
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { useEffect, useState } from "react";
import axios from 'axios'
import TextArea from 'antd/es/input/TextArea';
import { useSelector, useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'
import moment from 'moment';
import { current } from '@reduxjs/toolkit'
import { uploadImagesAndReturnUrls } from '../helpers/fileUploadHandling';

export const UserEditForm = ({userRecord,setShowUserEditForm,reloadData,showUserEditForm, allUsers}) => {
//  const { buttonLoading } = useSelector((state) => state.loaders);

  const { Option } = Select;
  const [updatePassword, setUpdatePassword]=useState()
  const [isEnabled, setIsEnabled] = useState(false);
  const [joinedDate, setJoinedDate] = useState();
  const [dob, setDob] = useState();
  const [relievedDate, setRelievedDate] = useState();
  const [form] = Form.useForm();
  const[selectedEmpDetails, setSelectedEmpDetails]= useState()
 // const [allUsers, setAllUsers]= useState([])
  const[selectedUser, setSelectedUser]= useState()
  const [files, setFiles] = useState([]); 
  const CLOUD_NAME = 'dwhhx2vhc';
  const UPLOAD_PRESET = 'test-cloudinary-uploads';
  const [allDepartments, setAllDepartments]= useState([])
  const [selectedDepartment, setSelectedDepartment]= useState()
  const [allLocations, setAllLocations]= useState()
  const [selectedLocation, setSelectedLocation]= useState()
  const [allDesignations, setAllDesignations]= useState()
  const [selectedDesignation, setSelectedDesignation]= useState()
  const [selectedSignedBy, setSelectedSignedBy]= useState([])  
  const dispatch = useDispatch();
  const [selectedSource, setSelectedSource]=useState();
  const { loading } = useSelector((state) => state.loaders);
  

  const getAllDepartments  = async () => {
    try {
       dispatch(SetLoading(true));
      dispatch(SetLoading(true));
     await axios.get("/api/departments")
      .then((response) => {
        dispatch(SetLoading(true));
        setAllDepartments(response.data?.data);
        message.info("Got All The departments");
       
      })
      .catch((err) => {
        dispatch(SetLoading(false));
        console.log(err)
        message.error(err);
      })
    } catch (error) {
      dispatch(SetLoading(false));
      message.error(error.message);
    }finally{
      dispatch(SetLoading(false));
    } 
  }

  const getAllLocations  = async () => {
    dispatch(SetLoading(true));
   
      await axios.get("/api/cities")
      .then((response) => {

        setAllLocations(response.data.data);
        dispatch(SetLoading(false))
        message.info("Got All The Locations");
       
      })
      .catch((err) => {
        dispatch(SetLoading(false));
        console.log(err)
        message.error(err);
      })
   
  }
    
 
  const getAllDesignations  = async () => {
    try {
      dispatch(SetLoading(true));
      await axios.get("/api/designations")
      .then((response) => {
        setAllDesignations(response.data?.data);
        message.info("Got All The designations");
       
      })
      .catch((err) => {
        dispatch(SetLoading(false));
        console.log(err)
        message.error(err);
      })
    } catch (error) {
      dispatch(SetLoading(false));
      message.error(error.message);
    }finally{
      dispatch(SetLoading(false));
    } 
  }
  
    // const getAllUsers  = async () => {
    //   try {
    //     dispatch(SetLoading(true));
    //     const response  = await axios.get("/api/users/allusers")
    //     .then((response) => {
    //       setAllUsers(response?.data?.data);
    //       message.info("Got All The Users");
         
    //     })
    //     .catch((err) => {
    //       dispatch(SetLoading(true));
    //       console.log(err)
    //       message.error(err);
    //     })
        
    //   } catch (error) {
    //     dispatch(SetLoading(false));
    //     message.error(error.message);
    //   }
    // }
  
    
  


  // useEffect(()=>{

  //   getAllUsers()
  //   getAllDepartments()
  //   getAllLocations()
  //   getAllDesignations()

  //   if(userRecord){
  //     setDob(userRecord?.dob)
  //     setJoinedDate(userRecord?.joinedDate)
  //     setRelievedDate(userRecord?.relievedDate)
  //     setSelectedLocation(userRecord?.workLocation)
  //     setSelectedDepartment(userRecord?.department)
  //     setSelectedDesignation(userRecord?.designation)
  //    setSelectedSignedBy(userRecord?.signedBy)
  //     setFiles(userRecord?.photo)
  //   }
  // },[])

  useEffect(() => {
    //getAllUsers();
    getAllDepartments();
    getAllLocations();
    getAllDesignations();
  
    // if (userRecord) {
    //   form.setFieldsValue({
  
   
    //     workLocation: userRecord?.workLocation._id,
    //     department: userRecord?.department._id,
    //     designation: userRecord?.designation._id,
    //     signedBy: userRecord?.signedBy._id,
    //     photo: userRecord?.photo,
    //   });
    //  }

    if(userRecord){

     setSelectedSignedBy(userRecord?.signedBy?._id)
     setSelectedDesignation(userRecord?.designation?._id)
    }

    console.log("From userForm Use Effect", userRecord);
  }, [userRecord]);

 
  const reloadPage=()=>{
    window.location.reload()
  }


  // This onFinish function executes when the “submit button is clicked”
  const handleJoinedDate= (event) => {
   
    setJoinedDate(event.target.value);

  }


  const handleRelievedDate= (event) => {
   
    setRelievedDate(event.target.value);

}
  const handleDOB= (event) => {
   
    setDob(event.target.value);

}
// const handleDOB = (date, dateString) => {
//   setDob(dateString);
// };

//Prevent accidental password updates
const handlePasswordChange = (e) => {
  console.log(e.target.value);
  setUpdatePassword(e.target.value);
};

const handleToggle = () => {
  setIsEnabled(true);
};




const handleSubmit = async (values) => {
  console.log("Update values", values);
  if(userRecord){
  // update Record
  // const fileUrls = await handleCloudinaryUpload(files);
  // console.log("These are file URLs from handleSubmit ", fileUrls);

   const fileUrls = await uploadImagesAndReturnUrls(files);

 

  const updatedValues = {
    ...values,
    _id: userRecord._id, // Generate an appropriate ID here
    dob:dob,
    joinedDate:joinedDate,
    relievedDate:relievedDate,
    workLocation:selectedLocation,
    designation:selectedDesignation,
    department:selectedDepartment,
    signedBy:selectedSignedBy || currentUser?._id,
    photo: fileUrls

  };
  if(userRecord?.password === '' || userRecord?.password === null || userRecord?.password === undefined || updatePassword){ 
    values.password = updatePassword
  }else{
    values.password = userRecord?.password
  }


  
  try {
    const response = await axios.put("api/users/register", updatedValues, {
      headers: {
        //  "Content-Type": "multipart/form-data",
          'Content-Type': 'application/json'
      }
  })
    //const response = await axios.put("api/users/register", updatedValues) // this "values" provide the "input" for the payload in the users.js file
    .then((response) => {
      setShowUserEditForm(false)
      message.success(response.data.message);
      setShowUserEditForm(false)
      reloadData()

      
    
    })
    .catch((error) => {
      message.error(error.response.data.message || "Something went wrong");
    })
  } catch (error) {
   
    message.error(error.message || "Something went wrong"); //   message.error comes from the antD
    //reloadPage()
  }
}

else{
  // create Record
  try {
    const fileUrls = await handleCloudinaryUpload(files);
    console.log("These are file URLs from handleSubmit ", fileUrls);

    const createValues = {
      ...values,
      password: updatePassword,
      dob:dob,
      joinedDate:joinedDate,
      relievedDate:relievedDate,
      workLocation:selectedLocation,
      designation:selectedDesignation,
      department:selectedDepartment,
      signedBy:selectedSignedBy || currentUser?._id,
      photo: fileUrls
  
    };

      const response = await axios.post("api/users/register", createValues,{
        headers: {
          //  "Content-Type": "multipart/form-data",
            'Content-Type': 'application/json'
        }
    })
    
   // const response = await axios.post("api/users/register", values) // this "values" provide the "input" for the payload in the users.js file
    .then((response) => {
      message.success(response.data.message);
      setShowUserEditForm(false)
      reloadData()

    
    })
    .catch((error) => {
      message.error(error.response.data.message || "Something went wrong");
    })
  }
  catch (error) {
  
    message.error(error?.message || "Something went wrong"); //   message.error comes from the antD
  // reloadPage()
  }
}
}

function formatDate(dateString, includeTime = false) {
  const date = new Date(dateString);
  let formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;

  if (includeTime) {
    formattedDate += `T${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  }

  return formattedDate;
}



  return (
    <div>
     {loading&&<Loader/>}
     {!loading && (
      <Modal
        title={"Update User"}
        open={showUserEditForm}
        onCancel={() => {setShowUserEditForm(false)}}
        width={1200}
        footer={null}
        destroyOnClose
        >

<div className="grid grid-cols-1">
 
 <div className="flex justify-center items-center">
   <div className="w-[1420px]">
   <Row gutter={[32, 48]}>
              <Col span={24}>
              <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Upload Your Passport Size Photo :-</h4></Divider> 
              {userRecord?.photo && userRecord?.photo.length > 0 && <img src={userRecord?.photo[0]} alt="User" style={{ width: '100%', height: 'auto' }} />}

          
              <Upload.Dragger 
                   
                  listType='picture-card'
                 showUploadList={{ showPreviewIcon: false, showRemoveIcon: true, showDownloadIcon: false }}
                 multiple={false}
                  //showUploadList={false}
                  beforeUpload={(file) => {
                      // Check if the file is an image
                          const isImage = file.type.startsWith('image/');
                          if (!isImage) {
                            message.error('You can only upload image files.');
                            return false; // Prevent further uploading
                          }
                        // Check if the files array already contains a file
                        if (files.length >= 1) {
                          message.error('You can only upload 1 file.');
                          return false; // Prevent further uploading
                        }
                        return true; // Allow uploading the file
                      }}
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
              {/* <input type="file" multiple onChange={(e) => setFiles([...e.target.files])}/> */}


              </Col>
        
              </Row>
   <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Basic Details :-</h4></Divider> 
   

 <Form
       layout="vertical"
       onFinish={handleSubmit} // This function executes when the “submit button is clicked”
       autoComplete="off"
       name={form}


          initialValues={{
            ...userRecord,
              workLocation: userRecord?.workLocation?._id,
              department: userRecord?.department?._id,
              designation: userRecord?.designation?._id,
              empExpDetails: userRecord?.empExpDetails,            
            //  signedBy: userRecord?.signedBy?._id,
              photo: userRecord?.photo,
           }}
           >
     
 <Row gutter={[32, 48]}>

         <Col span={6}>
                 <Form.Item label="Title" name="titles"  >
                     <Select defaultValue="mr">
                       <Option value="null">Select One</Option>
                       <Option value="Mr"> Mr</Option>
                       <Option value="Mrs"> Mrs</Option>
                       <Option value="Miss"> Miss</Option>
                       <Option value="Ms"> Ms</Option>

                     </Select>
                   </Form.Item>
                 </Col>
           <Col span={6}>
           <Form.Item label="First Name" name="firstName" >
         <Input  />
       </Form.Item>
           </Col>

           <Col span={6}>
           <Form.Item label="Last Name" name="lastName" >
         <Input />
       </Form.Item>
           </Col>

           <Col span={6}>
              
       <Form.Item label="Email" name="email" >
         <Input autoComplete="off"  />
       </Form.Item>
           </Col>

           <Col span={6}>
              
       <Form.Item label="Work Email" name="workEmail" >
         <Input autoComplete="off"  />
       </Form.Item>
           </Col>

           <Col span={6}>
              
       <Form.Item label="Mobile" name="mobileNumber" >
         <Input />
       </Form.Item>
           </Col>
           <Col span={6}>
              
       <Form.Item label="Alternate Mobile" name="altMobileNumber">
         <Input />
       </Form.Item>
           </Col>

          <Col span={6}>
          
             {/* <Input.Password
               type="checkbox"
               checked={true}
               onChange={handleToggle}
             /> */}
        

           <Form.Item label="Password"   placeholder="Enter Your Password" name="password"  >
         <Input type="password"  onChange={handlePasswordChange}  />
            </Form.Item>
                </Col>
      

           
       
                <Col span={6} >
                  {" "}
                  <p> Joined Date </p>
                  
                 
                  <input
                
                      type="date"
                      className="datetime"
                      id="joinedDate"
                      name="joinedDate"
                     // value={joinedDate}
                      value={userRecord? formatDate(userRecord?.joinedDate) : joinedDate}
                      onChange={handleJoinedDate}
                  />

         
                </Col>

          
                {/* <Col span={6} >
                  {" "}
                  <p> LAST WORKING DATE </p>

                  <input
                      type="date"
                      className="datetime"
                      id="relievedDate"
                      name="relievedDate"
                      //value={relievedDate}
                      value={userRecord? formatDate(userRecord?.relievedDate) : relievedDate}
                      onChange={handleRelievedDate}
                  />
                </Col>
              */}
              

           {/* <Col span={6}>
           <Form.Item label="Relieved Reason" name="relievedReason">
         <Input  />
       </Form.Item>
           </Col> */}

         
           <Col span={6}>
           <Form.Item label="Employee Code" name="userCode" >
         <Input  />
       </Form.Item>
           </Col>
           <Col span={6}>
           {/* <Form.Item label="WORK LOCATION"  name="workLocation"  
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Select a Location"  name="workLocation"   onChange={(e)=>setSelectedLocation(e)}  value={selectedLocation}>
                       { Array.isArray(allLocations)  && allLocations && allLocations?.map((location, index) => (
                          <Option key={index} value={location?._id}>
                            {location?.name}
                          </Option>
                        ))}
                      </Select>
                       <p>Selected option: {selectedLocation}</p>
                  
                      </Form.Item> */}

                      <Form.Item label="Work Location" name="workLocation" >
                        <Select placeholder="Select a Location"  onChange={(e)=>setSelectedLocation(e)} >
                          {Array.isArray(allLocations) && allLocations.map((location, index) => (
                            <Option key={index} value={location?._id}>
                              {location?.name}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item>
           </Col>
           <Col span={6}>
           <Form.Item label="Status" name="activeStatus" >
               <Select defaultValue="null"  >
                 <Option value="null">Select One</Option>
                 <Option value="active"> Active</Option>
                 <Option value="inactive"> Inactive</Option>
               </Select>
             </Form.Item>
           </Col>
           <Col span={6}>

           <Form.Item label="User Type" name="userType"  >
           <Select defaultValue="null">
                 <Option value="null">Select One</Option>
                 <Option value="employer"> Employer</Option>
                 <Option value="employee"> Employee</Option>
               </Select>
             </Form.Item>
           </Col>
           <Col span={6}>
           {/* <Form.Item label="DEPARTMENT"  name="department"  
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Select a Department"  name="department"    onChange={(e)=>setSelectedDepartment(e)}  >
                       { Array.isArray(allDepartments)  && allDepartments && allDepartments?.map((department, index) => (
                          <Option key={index} value={department?._id}>
                            {department?.name}
                          </Option>
                        ))}
                      </Select>
                       <p>Selected option: {selectedDepartment}</p>
                  
                      </Form.Item> */}

                      <Form.Item label="Department" name="department" >
                        <Select placeholder="Select a Department"  onChange={(e)=>setSelectedDepartment(e)} >
                          {Array.isArray(allDepartments) && allDepartments.map((department, index) => (
                            <Option key={index} value={department?._id}>
                              {department?.name}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item>
                     </Col>
                
                  <Col span={6}>
                  <Form.Item label="Designation"  name="designation"  
                              // rules={[{ required: true, message: `Please select Assigned By`}]}
                              >
                           <Select placeholder="Select a Designation"  onChange={(e)=>setSelectedDesignation(e)}  value={selectedDesignation}>
                          {Array.isArray(allDesignations) && allDesignations.map((designation, index) => (
                            <Option key={index} value={designation?._id}>
                              {designation?.name}
                            </Option>
                          ))}
                        </Select>
                              <p>Selected option: {selectedDesignation}</p>
                          
                              </Form.Item>
                  </Col>
             
                  <Col span={6}>

                    <Form.Item label="Job Type" name="jobType"  >
                        <Select defaultValue="null">
                          <Option value="null">Select One</Option>
                          <Option value="fullTime"> FULL TIME</Option>
                          <Option value="partTime"> PART TIME</Option>
                          <Option value="internship"> INTERNSHIP</Option>
                          <Option value="workFromHome"> WORK FROM HOME</Option>
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                    <Form.Item label="Working Shift" name="workingShift"  >
                        <Select defaultValue="null">
                          <Option value="null">Select One</Option>
                          <Option value="Day Shift"> DAY SHIFT</Option>
                          <Option value="Mid Shift"> MID SHIFT</Option>                    
                          <Option value="Night Shift"> NIGHT SHIFT</Option>                    
                          <Option value="Weekend Shift"> WEEKEND SHIFT</Option>                    
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col span={6}>

                    <Form.Item label="Working For " name="workingFor"  >
                        <Select defaultValue="null">
                          <Option value="null">Select One</Option>
                          <Option value="windzardTech"> WINDZARD TECHNOLOGIES PRIVATE LIMITED</Option>
                          <Option value="windzardEcommerce"> WINDZARD ECOMMERCE PRIVATE LIMITED</Option>
                          <Option value="ternateSouls"> TERNATE SOULS</Option>
                        </Select>
                      </Form.Item>
                    </Col>

             


        
      </Row>
      

        
         <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Personal Details :-</h4></Divider> 
         <Row gutter={[48, 32]}>

         <Col span={12}>
           <Form.Item label="Permanent Location" name="permanenetAddress">
             <TextArea
                placeholder="Permanent Location"
                autoSize={{ minRows: 3, maxRows: 5 }}
             
              />
           </Form.Item>
           </Col>
         <Col span={12}>
           <Form.Item label="Residential Location" name="residentLocation">
             <TextArea
                placeholder="Residential Location"
                autoSize={{ minRows: 3, maxRows: 5 }}

             
              />
           </Form.Item>
           </Col>
       
           <Col span={8}>
            <p>Date Of Birth</p>
            <input
              type="date"
              className="datetime"
              id="dob"
              name="dob"
              value={userRecord? formatDate(userRecord?.dob) : dob}
              onChange={handleDOB}
            />
          </Col>
          {/* <Col span={8}>
            <p>Date Of Birth</p>
            <Form.Item name="dob">
            <DatePicker
                format="YYYY-MM-DD HH:mm"
                showTime={{ format: 'HH:mm' }}
                value={dob ? moment(dob, "YYYY-MM-DD HH:mm") : null}
                onChange={handleDOB}
              />
            </Form.Item>
          </Col>
                       */}
             
         <Col span={8}>
           <Form.Item label="Age" name="age">
             <Input />
           </Form.Item>
           </Col>
      
         <Col span={8}>
           <Form.Item label="Father's Name" name="fatherName">
             <Input />
           </Form.Item>
           </Col>
         <Col span={6}>
           <Form.Item label="Mother's Name" name="motherName">
             <Input />
           </Form.Item>
           </Col>
         <Col span={6}>
           <Form.Item label="Religion" name="religion">
             <Input />
           </Form.Item>
           </Col>
         <Col span={6}>
           <Form.Item label="Gender" name="gender">
             <Input />
           </Form.Item>
           </Col>
         <Col span={6}>
           <Form.Item label="Marital Status" name="maritalStatus">
             <Input />
           </Form.Item>
           </Col>
         <Col span={6}>
           <Form.Item label="Spouse Name" name="spouseName">
             <Input />
           </Form.Item>
           </Col>
         <Col span={6}>
           <Form.Item label="Blood Group" name="bloodGroup">
             <Input />
           </Form.Item>
           </Col>
           <Col span={6}>
           <Form.Item label="AAdhar Number" name="aadhar">
         <Input  />
       </Form.Item>
           </Col>
           <Col span={6}>
           <Form.Item label="PAN Number" name="panNumber">
         <Input  />
       </Form.Item>
           </Col>
       
         
       
           </Row>

      <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Education Details:- </h4></Divider>
       <Form.List name="education">
      {(fields, { add, remove }) => (
        <>
          {fields.map(({ key, name, ...restField }) => (
            <Space
              key={key}
              style={{
                display: 'flex',
                marginBottom: 8,
              }}
              align="baseline"
            >
              
              <Form.Item
                {...restField}
                label="Institution Name"
                name={[name, 'institutionName']}
                rules={[
                  {
                    required: true,
                    message: 'Missing Institution Name',
                  },
                ]}
              >
                <Input placeholder="Institution Name" />
              </Form.Item>
              <Form.Item
                {...restField}
                label="Board"
                name={[name, 'eduBoard']}
                rules={[
                  {
                    required: true,
                    message: 'Missing Board',
                  },
                ]}
              >
                <Input placeholder="" />
              </Form.Item>
              <Form.Item
                {...restField}
                label="Grade"
                name={[name, 'eduGrade']}
                rules={[
                  {
                    required: true,
                    message: 'Missing Grade',
                  },
                ]}
              >
                <Input placeholder="" />
              </Form.Item>
              <Form.Item
                {...restField}
                label="Marks"
                name={[name, 'eduMarks']}
                rules={[
                  {
                    required: true,
                    message: 'Missing Marks',
                  },
                ]}
              >
                <Input placeholder="" />
              </Form.Item>
              <Form.Item
                {...restField}
                label="Passed Year"
                name={[name, 'eduPassYear']}
                rules={[
                  {
                    required: true,
                    message: 'Missing Passed Year',
                  },
                ]}
              >
                <Input placeholder="" />
              </Form.Item>
              <Form.Item
                {...restField}
                label="Stream"
                name={[name, 'eduStream']}
                rules={[
                  {
                    required: true,
                    message: 'Missing Stream',
                  },
                ]}
              >
                <Input />
              </Form.Item>
              <MinusCircleOutlined onClick={() => remove(name)} />
            </Space>
          ))}
          <Form.Item>
            <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
              Add Details
            </Button>
          </Form.Item>
        </>
      )}
    </Form.List>


      <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center "> EMPLOYEMENT  EXPERIENCE DETAILS:-</h4></Divider> 
      <Col span={24}>
                          <Form.Item  name="empExpDetails"  
                          //  rules={[
                          //   {
                          //     required: true,
                          //     message: "Please select a task status!",
                          //   },
                          // ]}
                          >
                            <Select defaultValue="null" onChange={(e)=>setSelectedEmpDetails(e)}  >
                              <Option value="nil">Select One</Option>
                              <Option value="fresher"> FRESHER</Option>
                              <Option value="experienced">  EXPERIENCED</Option>
                            </Select>


                            </Form.Item>
                            { selectedEmpDetails === "experienced" || userRecord?.empExpDetails === "experienced" &&
                      <Form.List name="exEmployement">
                      {(fields, { add, remove }) => (
                        <>
                          {fields.map(({ key, name, ...restField }) => (
                            <Space
                              key={key}
                              style={{
                                display: 'flex',
                                marginBottom: 8,
                              }}
                              align="baseline"
                            >
                              
                              <Form.Item
                                {...restField}
                                label=" Employer Name"
                                name={[name, 'exEmployerName']}
                                rules={[
                                  {
                                    required: true,
                                    message: 'Missing Employer Name',
                                  },
                                ]}
                              >
                                <Input placeholder="Employer Name" />
                              </Form.Item>
                            
                            
                            
                              <Form.Item
                                {...restField}
                                label="From"
                                name={[name, 'empFrom']}
                                rules={[
                                  {
                                    required: true,
                                    message: 'Missing From',
                                  },
                                ]}
                              >
                                <Input placeholder="From" />
                              </Form.Item>
                          
                          
                          
                              <Form.Item
                                {...restField}
                                label="To"
                                name={[name, 'empUntil']}
                                rules={[
                                  {
                                    required: true,
                                    message: 'Missing  To',
                                  },
                                ]}
                              >
                                <Input placeholder="To" />
                              </Form.Item>
                              <Form.Item
                                {...restField}
                                label="Designation"
                                name={[name, 'empDesignation']}
                                rules={[
                                  {
                                    required: true,
                                    message: 'Missing Designation',
                                  },
                                ]}
                              >
                                <Input placeholder="Designation" />
                              </Form.Item>

                              <Form.Item
                                {...restField}
                                label="Total Years Of Experience"
                                name={[name, 'totWorkedYears']}
                                rules={[
                                  {
                                    required: true,
                                    message: 'Missing Total Years Of Experience',
                                  },
                                ]}
                              >
                                <Input placeholder="Total Years Of Experience" />
                              </Form.Item>
                            
                              <MinusCircleOutlined onClick={() => remove(name)} />
                            </Space>
                          ))}
                          <Form.Item>
                            <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                              Add Details
                            </Button>
                          </Form.Item>
                        </>
                      )}
                    </Form.List>    
                                            
                                          
                }
                                        
                </Col>
    
  

         
        <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Salary Details :-</h4></Divider> 
         <Row gutter={[48, 32]}>
        
         <Col span={6}>
          <Form.Item label="Total CTC" name="grossCtc" >
          <Input  />
          </Form.Item>
          </Col>
         
         <Col span={6}>
          <Form.Item label="Gross Salary(Per Month)" name="grossSalaryPerMonth" >
          <Input  />
          </Form.Item>
          </Col>

        

         <Col span={6}>
           <Form.Item label="ESI Number" name="esiNumber">
         <Input  />
       </Form.Item>
           </Col>
              
           <Col span={6}>
           <Form.Item label="ESI Percentage" name="esiPercentage">
         <Input type="number" />
       </Form.Item>
           </Col>
           <Col span={6}>
           <Form.Item label="PF Number" name="pfNumber">
         <Input  />
       </Form.Item>
           </Col>
           <Col span={6}>
           <Form.Item label="PF Percentage" name="pfPercentage">
         <Input type="number" />
       </Form.Item>
           </Col>

           <Col span={6}>
           <Form.Item label="Bank Name" name="bankName">
         <Input type="text" />
       </Form.Item>
           </Col>
           <Col span={6}>
           <Form.Item label="Account Number" name="accountNumber">
         <Input type="number" />
       </Form.Item>
           </Col>
       
          
           <Col span={6}>
           <Form.Item label="TDS Percentage" name="tdsPercentage">
         <Input type="number" />
       </Form.Item>
           </Col>
           <Col span={6}>
           <Form.Item label="LOP Per Day" name="lopPerDay">
         <Input type="number" />
       </Form.Item>
           </Col>
         </Row>

         
         <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Bank Details :-</h4></Divider> 

          <Row gutter={[48, 32]}>

          <Col span={6}>
            <Form.Item label="Bank Name" name="bankName">
          <Input type="text" />
          </Form.Item>
            </Col>
          <Col span={6}>
            <Form.Item label="Account Name" name="accountHolderName">
          <Input type="text" />
          </Form.Item>
            </Col>
            <Col span={6}>
            <Form.Item label="Account Number" name="accountNumber">
          <Input type="number"  />
          </Form.Item>
            </Col>
            <Col span={6}>
           <Form.Item label="IFSC Number" name="ifscCode">
               <Input type="text" />
             </Form.Item>
           </Col>
            <Col span={6}>
            <Form.Item label="Branch Name" name="bankBranch">
          <Input type="text"  />
          </Form.Item>
            </Col>
            <Col span={6}>
            <Form.Item label="UPI Number" name="upiNumber">
          <Input type="text" />
          </Form.Item>
            </Col>
          </Row>



         <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Earning Per Month Details:-</h4></Divider> 
         <Row gutter={[48, 32]}>
        
         <Col span={6}>
          <Form.Item label="Baisc Salary" name="basicSalary" >
          <Input  type="number" />
          </Form.Item>
          </Col>
         <Col span={6}>
          <Form.Item label="HRA" name="hra" >
          <Input  type="number" />
          </Form.Item>
          </Col>
         <Col span={6}>
          <Form.Item label="Conveyance" name="conveyance" >
          <Input  type="number" />
          </Form.Item>
          </Col>
         <Col span={6}>
          <Form.Item label="Telephone Allowance" name="telephoneAllowance" >
          <Input  type="number" />
          </Form.Item>
          </Col>
         <Col span={6}>
          <Form.Item label="Other Allowance" name="otherAllowance" >
          <Input  type="number" />
          </Form.Item>
          </Col>
         <Col span={6}>
          <Form.Item label="Stipend" name="stipend" >
          <Input  type="number" />
          </Form.Item>
          </Col>
        
          </Row>

      <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center "> DOCUMENT CHECKLIST:-</h4></Divider> 
         <Row gutter={[48, 32]}>
         
         <Col span={24}>
         <Form.Item label="Select Checklist" name="documentChecklist"  >
            <Select defaultValue="" mode='multiple'>
              <Option value="null">Select One</Option>
              <Option value="aadharCardXerox"> AADHAR CARD XEROX</Option>
              <Option value="panCardXerox"> PAN CARD XEROX</Option>
              <Option value="drivingLicenceXerox"> DRIVING LICENCE XEROX</Option>
              <Option value="voterIdXerox"> VOTER ID XEROX</Option>
              <Option value="tenthMarkSheet"> 10TH MARKSHEET</Option>
              <Option value="twelthMarkSheet"> 12TH MARKSHEET</Option>
              <Option value="degreCertificate"> DEGREE CERTIFICATE</Option>
              <Option value="passportSizePhoto"> PASSPORT SIZE PHOTO</Option>
            </Select>
          </Form.Item>
           </Col>
           </Row>
  
         <Row gutter={[48, 32]}>
     
         <Col span={24}>
           <Form.Item label="DIGITALLY SIGNED BY"   name="signedBy"
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Select a User"    onChange={(e)=>setSelectedSignedBy(e)}   value={selectedSignedBy} >
                       {allUsers && allUsers?.map((alluser) => (
                          <Option key={alluser?._id} value={alluser?._id}>
                            {alluser?.email}
                          </Option>
                        ))}
                      </Select>
                       <p>Selected option: {selectedSignedBy}</p>
                  
                      </Form.Item>
           </Col>
           </Row>


           
  

      

       <Form.Item>
           <Button htmlType="submit"  style={{margin: "50px" }}>
             Submit
           </Button>
           <Button type="primary" danger htmlType="button" onClick={reloadPage}>
             Cancel
           </Button>
       </Form.Item>
{/* 
       <Button
         type="primary"
         htmlType="submit"
         block
         loading={buttonLoading}
       >
         {buttonLoading ? "Loading" : "Register"}
       </Button> */}
     </Form>
   </div>
 </div>
</div>

       
   </Modal>
   )}
   </div>
   
  )
}




