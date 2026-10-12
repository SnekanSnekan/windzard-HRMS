"use client";
import React, { useEffect, useState } from "react";
import { Modal, Form, Input, Button, message, Select, Row, Col, Divider} from "antd";
import { getAntdFormInputRules } from "../helpers/dateAndTimeFormatting";
import axios from "axios";
import { useSelector, useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'

export default function InternshipForm({ editInternshipRecord, showEditRecord,setShowEditRecord, reloadData}) {
  const { Option } = Select;
  const [internshipEndDate, setInternshipEndDate] = useState();
  const [internshipRelievedDate, setInternshipRelievedDate] = useState();
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState([]);
  const [user, setUser] = useState();
  const [findUser, setFindUser] = useState();
  const [internSignedBy, setinternSignedBy] = useState([]);
  const [form] = Form.useForm();
  const [allDepartments, setAllDepartments]= useState([])
  const [selectedDepartment, setSelectedDepartment]= useState()
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);
  const [selectedCompletionDate, setSelectedCompletionDate]= useState()
  const [selectedJoinedDate, setSelectedJoinedDate]= useState([])
  const [joinedDate, setJoinedDate] = useState(null);



  const reloadPage = () => {
    window.location.reload();
  };

  const getAllUsers = async () => {
    const response = await axios
      .get("/api/users/allusers")
      .then((response) => {
        setAllUsers(response.data.data);
        message.success(response?.data?.message);
      })
      .catch((err) => {
        message.error(err.message);
      });
  };

  const getAllDepartments  = async () => {
    try {
       dispatch(SetLoading(true));
     await axios.get("/api/departments")
      .then((response) => {
        dispatch(SetLoading(true));
        setAllDepartments(response?.data?.data);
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


  useEffect(() => {

    
    getAllDepartments ()
    getAllUsers();
    if (editInternshipRecord) {
      setSelectedUser(editInternshipRecord.user?._id);
      setSelectedJoinedDate(editInternshipRecord?.joinedDate);
      setInternshipEndDate(editInternshipRecord?.internshipEndDate);
      setInternshipRelievedDate(editInternshipRecord?.internshipRelievedDate);
      setinternSignedBy(editInternshipRecord?.signedBy?._id);
      setSelectedDepartment(editInternshipRecord?.department?._id);
    }
  }, [editInternshipRecord]);

  const handleSubmit = async (values) => {
    console.log(values);
    if (editInternshipRecord._id){
      // Update Record
      values._id = editInternshipRecord._id;
      values.user = selectedUser;
      values.internshipRelievedDate = internshipRelievedDate;
      values.signedBy = internSignedBy;
      values.completionDate= selectedCompletionDate
      values.department= selectedDepartment
    

      //  const userUpdate={
      //   _id: values._id ,
      //   user: values.user ,
      //   internshipLetterType: values.internshipLetterType,
      //   signedBy :internSignedBy,
      //  // registerNumber: values.registerNumber ,
      //   //institutionName: values.institutionName ,
      // //  remarks: values.remarks ,
      //   departments : setSelectedDepartment,
      // }

     await axios.put("api/internships", values)
        .then((response) => {
          message.success(response?.message);
          setShowEditRecord(false);
          reloadData();
        })
        .catch((error) => {
          message.error(error?.message);
        });
    } else {
      // Create Record
      try {
        values.user = selectedUser;
        values.internshipRelievedDate = internshipRelievedDate;
        values.signedBy = internSignedBy;
        values.completionDate= selectedCompletionDate
      values.department= selectedDepartment
  
       await axios.post("api/internships", values)
          .then((response) => {
            message.success(response?.message);
            setShowEditRecord(false);
            reloadData();
          })
          .catch((error) => {
            message.error(error?.message);
          });
      } catch (error) {
        message.error(error?.message);
      }
    }
  };

  const handleInternshipEndDate = (event) => {
    setInternshipEndDate(event.target.value);
  };
  const handleInternshipRelievedDate = (event) => {
    setInternshipRelievedDate(event.target.value);
  };

  const handleUserSelect = (userId) => {
    setSelectedUser(userId);
    const selectedObject = allUsers.find((item) => item._id === userId);
    if (selectedObject) {
      setFindUser(selectedObject);
      form.setFieldsValue(selectedObject);
      setJoinedDate(selectedObject.joinedDate); // Set the joinedDate
    } else {
      //form.setFieldsValue(editInternshipRecord);

      console.log("User not found");
    }
  };

   const handleCompletionDate= (event) => {
   
     setSelectedCompletionDate(event.target.value)
     }

   

    // const formatDate = (dateString) => {
    //   const options = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' };
    //   const date = new Date(dateString);
    //   const formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}T${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    //   return formattedDate;
    // };

    // function formatDmy(dateString) {
    //   const date = new Date(dateString);
    //   return date.toISOString().substring(0, 10);
    // }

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
      <Modal
        title={
          editInternshipRecord._id
            ? "Update Intership Letter"
            : "Create Intership Letter"
        }
        visible={showEditRecord} // The prop name should be "visible", not "open"
        onCancel={() => {
          setShowEditRecord(false);
        }}
        width={1200}
        footer={null}
        destroyOnClose={true}
      >
        <div className="grid grid-cols-1">
          <div className="flex justify-center items-center">
            <div className="w-[1420px]">
              <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit} // This function executes when the “submit button is clicked”
                initialValues={{
                  // Details from Payslip parent collection

                  // ...editInternshipRecord,
                  ...editInternshipRecord,

                  // Details from Payslip nested collection called "user"

                  //Basic Details
                  titles: editInternshipRecord?.user?.titles,
                  firstName: editInternshipRecord?.user?.firstName,
                  lastName: editInternshipRecord?.user?.lastName,
                  email: editInternshipRecord?.user?.email,
                  mobileNumber: editInternshipRecord?.user?.mobileNumber,
                  altMobileNumber: editInternshipRecord?.user?.altMobileNumber,
                  location: editInternshipRecord?.user?.location,
                  role: editInternshipRecord?.user?.role,
                  joinedDate: editInternshipRecord?.user?.joinedDate,
                  internshipEndDate: editInternshipRecord?.internshipEndDate,
                  internshipRelievedDate: editInternshipRecord?.internshipRelievedDate,
                  userCode: editInternshipRecord?.user?.userCode,
                }}
              >
             
                <Form.Item
                  label="User"
                  // rules={[{ required: true, message: `Please select Assigned By`}]}
                >
                  <Select
                    placeholder="Select a User"
                    name="userId"
                    required
                    onChange={handleUserSelect}
                    value={selectedUser}
                  >
                    {/* "allUsers && " is used By mount the component only if the "allUsers data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                    {Array.isArray(allUsers) &&
                      allUsers &&
                      allUsers?.map((alluser) => (
                        <Option key={alluser?._id}>{alluser?.email}</Option>
                      ))}
                  </Select>
                  <p>Selected option: {selectedUser}</p>
                </Form.Item>

                <Row gutter={[32, 48]}>
                  <Col span={6}>
                    <Form.Item label="Title" name="titles">
                      <Select defaultValue="mr" disabled={true}>
                        <Option value="null">Select One</Option>
                        <Option value="mr"> Mr</Option>
                        <Option value="mrs"> Mrs</Option>
                        <Option value="miss"> Miss</Option>
                        <Option value="ms"> Ms</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label="First Name" name="firstName">
                      <Input disabled={true} />
                    </Form.Item>
                  </Col>

                  <Col span={6}>
                    <Form.Item label="Last Name" name="lastName">
                      <Input disabled={true} />
                    </Form.Item>
                  </Col>

                  <Col span={6}>
                    <Form.Item label="Email" name="email">
                      <Input autoComplete="off" disabled={true} />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label="Mobile" name="mobileNumber">
                      <Input disabled={true} />
                    </Form.Item>
                  </Col>
                  {/* <Col span={6}>
                    <Form.Item label="Alternate Mobile" name="altMobileNumber">
                      <Input disabled={true} />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label="Location" name="location">
                      <Input disabled={true} />
                    </Form.Item>
                  </Col>

                  <Col span={6}>
                    <Form.Item label="Role" name="role">
                      <Select defaultValue="employee" disabled={true}>
                        <Option value="null">Select One</Option>
                        <Option value="owner"> Owner</Option>
                        <Option value="manager"> Manager</Option>
                        <Option value="employee"> Employee</Option>
                      </Select>
                    </Form.Item>
                  </Col>

                  <Col span={6}>
                    <Form.Item label="User Code" name="userCode">
                      <Input disabled={true} />
                    </Form.Item>
                  </Col> */}

                  {/* <Col span={6}>
                    <Form.Item label="Start Date" name="joinedDate">
                      <Input disabled={true} />
                    </Form.Item>
                  </Col> */}


                <Col span={6} >
                
                <label htmlFor="joinedDate">Joined Date </label>

                  <input
                      type="date"
                      id="joinedDate"
                      name="joinedDate"
                      value={editInternshipRecord?.joinedDate ? formatDate(editInternshipRecord?.joinedDate): formatDate(findUser?.joinedDate)}
                      disabled={true}
                  />

                </Col>
              
                <Col span={6}>
                <label htmlFor="completionDate">Completion Date</label>
                  <input
                    type="date"
                    id="completionDate"
                    name="completionDate"
                    value={editInternshipRecord ? editInternshipRecord?.completionDate : selectedCompletionDate}
                    onChange={handleCompletionDate}
                  
                  />

                 
                </Col>


                  <Col span={6}>
                    <Form.Item
                      label="Remarks"
                      name="remarks"
                    >
                    <Input/>
                    </Form.Item>
                  </Col>
                </Row>


                <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Other Details:- </h4></Divider>
                <Row gutter={[32, 48]}>

                  <Col span={6}>
                    <Form.Item label="WORKING FOR"  name="workingFor"  >
                        <Select defaultValue="null"  name="workingFor" >
                          <Option value="null">Select One</Option>
                          <Option value="Windzard Technologies Private Limited"> Windzard Technologies Private Limited</Option>
                          <Option value="Windzard Ecommerce Private Limited"> Windzard Ecommerce Private Limited</Option>
                          <Option value="Ternate Souls"> Ternate Souls</Option>
                        </Select>
                      </Form.Item>
                    </Col>

                    {/* <Col span={6}>
                      <Form.Item label="DEPARTMENT"  name="departments"  
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Select a Department"  name="departments"   onChange={(e)=>setSelectedDepartment(e)}  value={selectedDepartment}>
                       { Array.isArray(allDepartments)  && allDepartments && allDepartments?.map((department, index) => (
                          <Option key={index} value={department?.name}>
                            {department?.name}
                          </Option>
                        ))}
                      </Select>
                       <p>Selected option: {selectedDepartment}</p>
                  
                      </Form.Item>
                     </Col> */}
                 <Col span={6}>
                 <Form.Item
                  label="Department"
                  // rules={[{ required: true, message: `Please select Assigned By`}]}
               
                >
                  <Select
                    placeholder="Select Department"
                    name="department"
                    required
                    onChange={(e) => setSelectedDepartment(e) }
                    value={selectedDepartment}
                  >
                      {Array.isArray(allDepartments) &&
                      allDepartments &&
                      allDepartments?.map((department) => (
                        <Option key={department?._id}>{department?.name}</Option>
                      ))}
                  </Select>
                  <p>Selected option: {selectedDepartment}</p>
                </Form.Item>
                  </Col>

                 <Col span={6}>
                    <Form.Item
                      label=" Institution name"
                      name="institutionName"
                    >
                      <Input />
                    </Form.Item>
                  </Col>

                  <Col span={6}>
                    <Form.Item
                      label=" Register Number"
                      name="registerNumber"

                    >
                      <Input type="number" />
                    </Form.Item>
                  </Col>


              </Row>

                <Form.Item
                  label="LETTER TYPE "
                  name="internshipLetterType"
                  //  rules={[
                  //   {
                  //     required: true,
                  //     message: "Please select a task status!",
                  //   },
                  // ]}
                >
                  <Select defaultValue="SELECT">
                    <Option value="nil">SELECT</Option>
                    <Option value="joining"> Joining Letter</Option>
                    <Option value="completion"> Completion  Letter </Option>
                  </Select>
                </Form.Item>

                <Form.Item
                  label="Signed By"
                  // rules={[{ required: true, message: `Please select Assigned By`}]}
                >
                  <Select
                    placeholder="Select a User"
                    name="internSignedBy"
                    required
                    onChange={(e) => setinternSignedBy(e)}
                    value={internSignedBy}
                  >
                    {/* "allUsers && " is used By mount the component only if the "allUsers data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                    {Array.isArray(allUsers) &&
                      allUsers &&
                      allUsers?.map((user) => (
                        <Option key={user?._id}>{user?.email}</Option>
                      ))}
                  </Select>
                  <p>Selected option: {internSignedBy}</p>
                </Form.Item>

                <Form.Item>
                  <Button
                   
                    htmlType="submit"
                    style={{ margin: "50px" }}
                  >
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
  );
}
