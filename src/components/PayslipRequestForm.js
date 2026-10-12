"use client"
import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, Button, message, Select, Row, Col, Divider, Switch } from 'antd';
//import { CreateRecord, UpdateRecord } from '../../apicalls/paysliprequests';
//import { GetAllUsers } from '../../apicalls/users';
//import { GetAllPayslips } from '../../apicalls/payslips';
import { getAntdFormInputRules } from '../helpers/dateAndTimeFormatting';
import { useSelector } from 'react-redux';
import {getMonthYearFormat} from '../helpers/dateAndTimeFormatting'
import axios from 'axios';


export default function PayslipRequestForm({editRecord, showForm, setShowForm, reloadData}) {
    const { Option } = Select
    const [date, setDate] = useState();
    const[selectedUser, setSelectedUser]= useState()
    const [form] = Form.useForm();
   // const initialStartDate = new Date();
    const [selectedMonth, setSelectedMonth] = useState();
    const { TextArea } = Input;
     const { currentUser } = useSelector((state) => state.users);
     const [allUsers, setAllUsers]= useState([])
     const [allPayslips, setAllPayslips]= useState([])
     const [seletedUser, setSeletedUser]= useState()
     const [selectedPayslip, setSelectedPayslip]= useState()
    
     const isAdmin= currentUser?.userType==="employer"
  
    const reloadPage = () => {
      window.location.reload();
    };
  

  
    useEffect(() => {

      const getAllUsers = async () => {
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

    const getPayslips = async () => {
        try {
          const response= await axios.get("/api/payslips")
          .then((response) => {
            setAllPayslips(response.data.data);
            message.info(response.data.message);
           
          })
          .catch((err) => {
            console.log(err)
            message.error(err.message);
          })
          
        } catch (error) {
          console.log(error);
          
        }
      
      };
  
      getAllUsers();
      getPayslips();
      if (editRecord) {
       
        setSelectedUser(editRecord?.approvedBy?._id);
        setSelectedPayslip(editRecord?.payslip?._id);
        setSelectedMonth(editRecord?.payslipPeriod?.slice(0, 16))
        
      }
    }, [editRecord]);

  
    const handleSubmit = async (values) => {
      if (editRecord) {
        // Update Record
        if(seletedUser){

         values.approvedBy = seletedUser;
         values.payslipPeriod = selectedMonth;
         values.payslip = selectedPayslip;
         values.status = "yes";
       
         }
        values._id = editRecord._id;
        values.approvedBy = seletedUser;
        values.payslipPeriod = selectedMonth;
        values.payslip = selectedPayslip;
  
        const response = await axios.put("/api/payslip-requests", values)
        .then((response) => {
          console.log(response);
          message.success(response.data.message);
          setShowForm(false);
            reloadData()
        })
        .catch((error) =>{
          message.error(error.message);
  
        });
      } else {
  
        // Create Record
        try {

          if(seletedUser){
           values.requestedBy = currentUser?._id;
          values.approvedBy = seletedUser;
          values.payslipPeriod = selectedMonth;
          values.payslip = selectedPayslip;
         
          }

          values.requestedBy = currentUser?._id;
          values.approvedBy = seletedUser;
          values.payslipPeriod = selectedMonth;
          values.payslip = selectedPayslip;
         
        
  
          const response = await axios.post("/api/payslip-requests", values)
          .then((response) => {
           
            message.success(response.data.message);
            setShowForm(false);
            reloadData()
          })
          .catch((error) =>{
            message.error(error.message);
  
          });
     
        } catch (error) {
          message.error(error.message);
        }
      }
    };
  
    const handleDateInterviewChange = (event) => {
     
      setDate(event.target.value);
    }
  
  //   const handleUserSelect = (userId) => {
  //     setSelectedUser(userId)
  //     const selectedObject = allUsers.find((item) => item._id === userId);
  //     if (selectedObject) {
  //       setFindUser(selectedObject);
  //       form.setFieldsValue(selectedObject);
  //     } else {
  //       //form.setFieldsValue(editRecord);
        
       
  //       console.log('User not found');
  //     }
    
  //   };
  
  const handleStartDate = (event) => {
     
      setSelectedMonth(event.target.value);
  
  }
  
  
    return (
      <div>
        <Modal
          title={editRecord ? 'Update Request' : 'Create Request'}
          visible={showForm} // The prop name should be "visible", not "open"
          onCancel={() => {
            setShowForm(false);
          }}
          width={1200}
          footer={null}
        >
            <div className="grid grid-cols-1">      
        <div className="flex justify-center items-center">
          <div className="w-[1420px]">
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit} // This function executes when the “submit button is clicked”
              initialValues={editRecord}
              >
  
                  <Row gutter={[32, 48]}>
                  <Col span={24} >
                    {" "}
                    
              <h4>Payslip Month</h4>
                    <input
  
                        type="month"
                        label="Payslip Month"
                        className="datetime"
                        id="startDate"
                        name="payslipMonth"
                        value={selectedMonth}
                        onChange={handleStartDate}
                    />
                       <p>Selected Date : {selectedMonth}</p>
                  </Col>
            
               
               
                </Row>
  
  
           {  isAdmin &&<Row gutter={[32, 48]}>
              {/* <Col span={8}>
                    <Form.Item label="Status " name="status" 
                    //  rules={[{ required: true, message: `Please select a Interview Status`}]}
                     >
                      <Select placeholder="Select a  Status">
                        <Option value="">Select One</Option>
                        <Option value="yes">Yes</Option>
                        <Option value="no">No</Option>
                      
                      </Select>
                    </Form.Item>
                  </Col> */}
  
                  <Col span={12}> 
                  <Form.Item label="Approved By" 
                        // rules={[{ required: true, message: `Please select Assigned By`}]}
                        >
                        <Select placeholder="Select a User" name="user" required  onChange={(e)=>setSeletedUser(e)}  value={selectedUser}>
                        {/* "allUsers && " is used By mount the component only if the "allUsers data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                          {Array.isArray(allUsers)  &&   allUsers && allUsers.map((allUser) => (
                            <Option key={allUser?._id} value={allUser?._id}>
                              {allUser?.email}
                            </Option>
                          ))}
                        </Select>
                        <p>Selected option: {selectedUser}</p>
                    
                        </Form.Item>
                        </Col>
                  <Col span={12}> 
                  <Form.Item label="Payslips" 
                        // rules={[{ required: true, message: `Please select Assigned By`}]}
                        >
                        <Select placeholder="Select a Playslip" name="payslip" required  onChange={(e)=>setSelectedPayslip(e)}  value={selectedPayslip}>
                        {/* "allUsers && " is used By mount the component only if the "allUsers data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                          {Array.isArray(allPayslips)  &&  allPayslips && allPayslips.map((allPayslip) => (
                            <Option key={allPayslip?._id} value={allPayslip?._id}  label={`${allPayslip?.payslipDateAndTime} - ${allPayslip?.basics}`} >
                            {` ${allPayslip?.user?.email}-${getMonthYearFormat(allPayslip?.payslipDateAndTime)}`}
                              
                            </Option>
                          ))}
                        </Select>
                        <p>Selected option: {selectedPayslip}</p>
                    
                        </Form.Item>
                        </Col>
  
                        </Row>
                        }
  
                      { isAdmin &&<Row gutter={[32, 48]}>
                  <Col span={24}>
                    <Form.Item name="remarks" label="Remarks">
                      <TextArea
                        rows={3}
                        placeholder="Input your Description Here"
                        maxLength={10000}
                      />
                    </Form.Item>
                  </Col>
                </Row>
                }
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
    );
}
