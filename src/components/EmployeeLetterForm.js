"use client";
import React, { useEffect, useState } from "react";
import { Modal, Form, Input, Button, message, Select, Row, Col} from "antd";
import { getAntdFormInputRules } from "../helpers/dateAndTimeFormatting";
import axios from "axios";
import {getMonthYearFormat, getDateMonthYearFormat, getDateFormat} from "../helpers/dateAndTimeFormatting";


export default function EmployeeLetterForm({
  employeeLetterEditRecord,
  showForm,
  setShowForm,
  reloadData,
}) {
  const { Option } = Select;
  const [internshipEndDate, setInternshipEndDate] = useState();
  const [internshipRelievedDate, setInternshipRelievedDate] = useState();
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState([]);
  const [user, setUser] = useState();
  const [findUser, setFindUser] = useState();
  const [internSignedBy, setinternSignedBy] = useState([]);
  const [selectedRelievedDate, setSelectedRelievedDate] = useState([]);
  const [form] = Form.useForm();


  const reloadPage = () => {
    window.location.reload();
  };



  useEffect(() => {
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
    getAllUsers();
    if (employeeLetterEditRecord) {
      setSelectedUser(employeeLetterEditRecord.user?._id);
      setInternshipEndDate(employeeLetterEditRecord?.internshipEndDate);
      setInternshipRelievedDate(employeeLetterEditRecord?.internshipRelievedDate);
      setinternSignedBy(employeeLetterEditRecord?.signedBy?._id);
      setSelectedRelievedDate(employeeLetterEditRecord?.relievedDate);
    }
  }, [employeeLetterEditRecord]);

  const handleSubmit = async (values) => {
    console.log(values);
    if (employeeLetterEditRecord?._id){
      // Update Record
      values._id = employeeLetterEditRecord?._id;
      values.user = selectedUser;
      values.employeeLetterEditRecord = employeeLetterEditRecord;
      values.relievedDate = selectedRelievedDate;
      values.signedBy = internSignedBy;

      const response = await axios.put("api/employee-letters", values)
        .then((response) => {
          message.success(response?.message);
          setShowForm(false);
          reloadData();
        })
        .catch((error) => {
          message.error(error?.message);
        });
    } else {
      // Create Record
      try {
        values.user = selectedUser;
        values.employeeLetterEditRecord = employeeLetterEditRecord;
        values.relievedDate = selectedRelievedDate;
        values.signedBy = internSignedBy;

        const response = await axios.post("api/employee-letters", values)
          .then((response) => {
            message.success(response?.message);
            setShowForm(false);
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


  const handleRelievedDate = (event) => {
    setSelectedRelievedDate(event.target.value);
  };

  const handleUserSelect = (userId) => {
    setSelectedUser(userId);
    const selectedObject = allUsers.find((item) => item._id === userId);
    if (selectedObject) {
      setFindUser(selectedObject);
      form.setFieldsValue(selectedObject);
    } else {
      //form.setFieldsValue(employeeLetterEditRecord);

      console.log("User not found");
    }
  };


  function formatDate(dateString) {
    const date = new Date(dateString);
    const day = date.getDate();
    const month = date.getMonth() + 1; // getMonth() returns a 0-based month, so add 1
    const year = date.getFullYear();
    return `${day < 10 ? '0' + day : day}-${month < 10 ? '0' + month : month}-${year}`; // Add a leading zero to the day and month if they're less than 10
  }


  return (
    <div>
      <Modal
        title={
          employeeLetterEditRecord?._id
            ? "Update Employee Letter"
            : "Create Employee Letter"
        }
        visible={showForm} // The prop name should be "visible", not "open"
        onCancel={() => {
          setShowForm(false);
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

                  // ...employeeLetterEditRecord,
                  ...employeeLetterEditRecord,

                  // Details from Payslip nested collection called "user"

                  //Basic Details
                  titles: employeeLetterEditRecord?.user?.titles,
                  firstName: employeeLetterEditRecord?.user?.firstName,
                  lastName: employeeLetterEditRecord?.user?.lastName,
                  email: employeeLetterEditRecord?.user?.email,
                  mobileNumber: employeeLetterEditRecord?.user?.mobileNumber,
                  altMobileNumber: employeeLetterEditRecord?.user?.altMobileNumber,
                  workLocation: employeeLetterEditRecord?.user?.workLocation?.name,
                  role: employeeLetterEditRecord?.user?.role,
                  joinedDate:employeeLetterEditRecord?.user?.joinedDate,
                  internshipEndDate: employeeLetterEditRecord?.internshipEndDate,
                  internshipRelievedDate: employeeLetterEditRecord?.internshipRelievedDate,
                  institutionName: employeeLetterEditRecord?.user?.institutionName,
                  userCode: employeeLetterEditRecord?.user?.userCode,
                }}
              >
                <p>Date</p>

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

                <Form.Item
                  label="LETTER TYPE "
                  name="letterType"
                  //  rules={[
                  //   {
                  //     required: true,
                  //     message: "Please select a task status!",
                  //   },
                  // ]}
                >
                  <Select defaultValue="SELECT">
                    <Option value="nil">SELECT</Option>
                    <Option value="Offer"> Offer Letter</Option>
                    <Option value="Relieving"> Relieving Letter </Option>  
                  </Select>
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
                  <Col span={6}>
                    <Form.Item label="Location" name="workLocation">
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
                  </Col>

                  <Col span={6}>
                    <Form.Item label="Start Date" name="joinedDate">
                      <Input disabled={true} />
                    </Form.Item>
                  </Col>
               
                  {/* <Col span={6}>
                    <Form.Item label="Relieved Date" name="relievedDate">
                      <Input  />
                    </Form.Item>
                  </Col> */}

                  <Col span={6} >
                    {" "}
                    <label for="Relieved Date">Relieved Date</label>
                    <input
                        type="date"
                        className="datetime"
                        id="relievedDate"
                        name="relievedDate"
                        required
                        value={employeeLetterEditRecord ?  new Date(employeeLetterEditRecord?.relievedDate).toISOString().split('T')[0] : selectedRelievedDate}
                        onChange={handleRelievedDate}
                    />
                    
                  </Col>
               
                  <Col span={6}>
                    <Form.Item
                      label=" Remarks"
                      name="reason"
                    >
                      <Input />
                    </Form.Item>
                  </Col>
                </Row>

             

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
                      allUsers?.map((alluser) => (
                        <Option key={alluser?._id}>{alluser?.email}</Option>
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
