"use client"
import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, Button, message, Select, Row, Col, Divider, InputNumber } from 'antd';
import axios from 'axios'

export const PayslipForm = ({payslipRecord, showForm, setShowForm, reloadData}) => {
  const { Option } = Select
  const [payslipDate, setPayslipDate] = useState();
  const [allUsers, setAllUsers]= useState()
  const[selectedUser, setSelectedUser]= useState()
  const [user, setUser] = useState();
  const [findUser, setFindUser] = useState();
  const [form] = Form.useForm();
  const [totalEarnings, setTotalEarnings]= useState()
  const [totalDeductions, setTotalDeductions]= useState()
  const [netEarnings, setNetEarnings]= useState()
  const[lopCalc, setLopCalc]=useState(0)
  const [loading, setLoading] =useState(true)
  const [earnigPerMonth, setEarnigPerMonth] = useState(findUser?.earnigPerMonth)


  const reloadPage = () => {
    window.location.reload();
  };

  useEffect(() => {
    const getUsers = async () => {
      try {
        const response = await axios.get('/api/users/allusers')
        .then((response)=>{
          console.log(response)
          setAllUsers(response.data.data)
        })
        .catch((error)=>{
          console.log(error.message);
        })
        
      } catch (error) {
        message.error(error.message);
      }
    };

    if (payslipRecord) {
      setSelectedUser(payslipRecord?.user?._id);
      setPayslipDate(payslipRecord?.payslipDateAndTime?.slice(0, 16))
      setTotalEarnings(payslipRecord?.totalEarnings)
      setTotalDeductions(payslipRecord?.totalDeductions)
      setNetEarnings(payslipRecord?.netEarnings)
    }

    getUsers();
  }, [payslipRecord]);



  const handleSubmit = async (values) => {
    if (payslipRecord) {
      // Update Record
      values._id = payslipRecord._id;
      values.user = selectedUser;
      values.payslipDateAndTime = payslipDate;
      values.totalEarnings= totalEarnings
      values.totalDeductions= totalDeductions
      values.netEarnings= netEarnings
      try {
        
     await axios.put("/api/payslips", values)
      .then((response)=>{ 
        message.success(response.data.message);
        setShowForm(false);
        reloadData();
        })
        .catch((error)=>{
          message.error(error.message)
          }
          )
        
      } catch (error) {
        console.log(error.message);
        
      }

      
     
    } else {
      // Create Record
      try {
        values.user = selectedUser;
        values.payslipDateAndTime = payslipDate;
        values.totalEarnings= totalEarnings
        values.totalDeductions= totalDeductions
        values.netEarnings= netEarnings

      await axios.post("/api/payslips", values)
      .then((response)=>{ 
        message.success(response.data.message);
        setShowForm(false);
        reloadData();
        })
        .catch((error)=>{
          message.error(error.message)
          }
          )
      } catch (error) {
        message.error(error.message);
      }
    }
  };

  const handleDateInterviewChange = (event) => {
   
    setPayslipDate(event.target.value);
  }

  const handleUserSelect = (userId) => {
    setSelectedUser(userId)
    const selectedObject = allUsers?.find((item) => item._id === userId);
    if (selectedObject) {
      setFindUser(selectedObject);
      form.setFieldsValue(selectedObject);
    } else {
      //form.setFieldsValue(payslipRecord);
      
     
      console.log('User not found');
    }
  
  };



// useEffect(() => {
//   const totalEarningValue = calculateTotalEarningValue(earnigPerMonth); // Replace with your calculation logic
//   setEarningValue(totalEarningValue); // Assuming totalEarningValue is stored in state
// }, [earnigPerMonth]);

// Rest of your component

    // const totalEarnings= payslipRecord?.basics + payslipRecord?.hra + payslipRecord?.conveyance + payslipRecord?.telephone + payslipRecord?.otherAllowance + payslipRecord?.stipend 
  // const totalDeductions = payslipRecord?.lossOfPay +payslipRecord?.Pf +payslipRecord?.esi +payslipRecord?.tdsCalculation 
  // const netEarnings = totalEarnings - totalDeductions

  // const handleFormChange = (changedValues, allValues) => {
  //   const totalEarningValue = Number(allValues.hra) + Number(allValues.basics)+ Number(allValues.conveyance)+ Number(allValues.telephone)+ Number(allValues.otherAllowance)+ Number(allValues.stipend)
  //   setTotalEarnings(totalEarningValue);
  //    const totalDeductionsValue = Number(allValues.lossOfPay) + Number(allValues.esi)+ Number(allValues.pf)+ Number(allValues.tdsCalculation) + Number(allValues.otherDeductions) 
  //    setTotalDeductions(totalDeductionsValue);

  //    const netEarningsValue = totalEarningValue - totalDeductionsValue
  // setNetEarnings(netEarningsValue);
 
    
  // };

  useEffect(()=>{
  
     const totalEarningValue = (Number(findUser?.user?.hra) || 0) + (Number(findUser?.basicSalary) || 0) + (Number(findUser?.conveyance) || 0) + (Number(findUser?.telephone) || 0) + (Number(findUser?.otherAllowance) || 0) + (Number(findUser?.stipend) || 0);
   // const totalEarningValue = 3000
   console.log('totalEarningValue from use effect', totalEarningValue);
   setTotalEarnings(totalEarningValue);
    

  }, [selectedUser])

  const handleFormChange = (changedValues, allValues) => {
    // orginal working code
   //  const totalEarningValue = Number(allValues?.hra) + Number(allValues?.basics)+ Number(allValues?.conveyance)+ Number(allValues?.telephone)+ Number(allValues?.otherAllowance)+ Number(allValues?.stipend)
  
  
  //  const totalEarningValue = Number(selectedUser?.hra) + Number(selectedUser?.basics) + Number(selectedUser?.conveyance)+ Number(selectedUser?.telephone)+ Number(selectedUser?.otherAllowance)+ Number(selectedUser?.stipend)
  //   setTotalEarnings(totalEarningValue);
  //   const totalDeductionsValue = Number(allValues.lossOfPay) + Number(allValues.esi)+ Number(allValues.pf)+ Number(allValues.tdsCalculation) + Number(allValues.otherDeductions) 
    // setTotalDeductions(totalDeductionsValue);
    //console.log('totalEarnings', totalEarningValue);

    // const netEarningsValue = totalEarningValue - totalDeductionsValue
 // setNetEarnings(netEarningsValue);
 
    
  //};
    // const lopCalculation=  selectedUser?.lopPerDay 
    // setLopCalc(payslipRecord?.user?.lopPerDay)
    // console.log('lopCalc', lopCalc);
  
    const totalDeductionsValue = + Number(allValues.lossOfPay)  + Number(allValues.esi) + Number(allValues.pf)+ Number(allValues.tds) + Number(allValues.otherDeductions);
    setTotalDeductions(totalDeductionsValue);
    console.log('totalDeductions', totalDeductionsValue);
  
    const netEarningsValue = totalEarnings - totalDeductionsValue;
    setNetEarnings(netEarningsValue);
    console.log('netEarnings', netEarningsValue);

   
  };


  return (
    <div>
      <Modal
        title={payslipRecord ? 'Update Payslip' : 'Create Payslip'}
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
            onValuesChange={handleFormChange} // to capture the change in form update to calculate the totalEarnings and show the totalEarnings in the totalEarnings fields
            layout="vertical"
            onFinish={handleSubmit} // This function executes when the “submit button is clicked”          
            initialValues={{

              // Details from Payslip parent collection

              ...payslipRecord,

              // Details from Payslip nested collection called "user"

              //Basic Details
              'titles': payslipRecord?.user?.titles,
              'firstName': payslipRecord?.user?.firstName,
              'lastName': payslipRecord?.user?.lastName,
              'email': payslipRecord?.user?.email,
              'mobileNumber': payslipRecord?.user?.mobileNumber,
              'altMobileNumber': payslipRecord?.user?.altMobileNumber,
              'location': payslipRecord?.user?.location,
              'role': payslipRecord?.user?.role,
              'joinedDate': payslipRecord?.user?.joinedDate,
               'relievedDate': payslipRecord?.user?.relievedDate,
                'relievedReason': payslipRecord?.user?.relievedReason,
              
              //Bank and employement Details
              'bankName': payslipRecord?.user?.bankName,
              'accountHolderName': payslipRecord?.user?.accountHolderName,
              'accountNumber': payslipRecord?.user?.accountNumber,
              'ifscCode': payslipRecord?.user?.ifscCode,
              'pfNumber': payslipRecord?.user?.pfNumber,
              'esiNumber': payslipRecord?.user?.esiNumber,
              'aadhar': payslipRecord?.user?.aadhar,
              'panNumber': payslipRecord?.user?.panNumber,
              'esiPercentage': payslipRecord?.user?.esiPercentage,
              'pfPercentage': payslipRecord?.user?.pfPercentage,
              'tdsPercentage': payslipRecord?.user?.tdsPercentage,
              'lopPerDay': payslipRecord?.user?.lopPerDay,
             
              //Salary per Month
              basicSalary: payslipRecord?.user?.basicSalary,
              hra: payslipRecord?.user?.hra,
              conveyance: payslipRecord?.user?.conveyance,
              telephoneAllowance: payslipRecord?.user?.telephoneAllowance,
              otherAllowance: payslipRecord?.user?.otherAllowance,
              stipend: payslipRecord?.user?.stipend,
              
              }}
            >

            <p>Date</p>
            <input
                type="month"
                className="datetime"
                id="payslipDate"
                name="payslipDate"
                value={payslipDate}
                onChange={handleDateInterviewChange}
                required

              />
               <p>Selected Date : {payslipDate}</p>
           
            <Form.Item label="User" 
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Select a User" name="userId" required  onChange={handleUserSelect} value={selectedUser}>
                      {/* "allUsers && " is used By mount the component only if the "allUsers data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                        {allUsers && allUsers.map((alluser) => (
                          <Option key={alluser?._id} >
                            {alluser?.email}
                          </Option>
                        ))}
                      </Select>
                      <p>Selected option: {selectedUser}</p>
                  
                      </Form.Item>

                      <Row gutter={[32, 48]}>

              <Col span={6}>
                      <Form.Item label="Title" name="titles"  >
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
              <Input disabled={true}  />
            </Form.Item>
                </Col>

                <Col span={6}>
                <Form.Item label="Last Name" name="lastName">
              <Input disabled={true} />
            </Form.Item>
                </Col>

                <Col span={6}>
                   
            <Form.Item label="Email" name="email"  value={findUser?.email}>
              <Input disabled={true} autoComplete="off"  />
            </Form.Item>
                </Col>
                <Col span={6}>
                   
            <Form.Item label="Mobile" name="mobileNumber">
              <Input disabled={true} />
            </Form.Item>
                </Col>
                <Col span={6}>
                   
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
                <Form.Item label="Designation" name="role"  >
                    <Select defaultValue="employee" disabled={true}>
                      <Option value="null">Select One</Option>
                      <Option value="owner"> Owner</Option>
                      <Option value="manager"> Manager</Option>
                      <Option value="employee"> Employee</Option>
                    </Select>
                  </Form.Item>
                </Col>

                <Col span={6}>
                <Form.Item label="Joined Date" name="joinedDate" >
              <Input disabled={true}  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Relieved Date " name="relievedDate">
              <Input disabled={true}  />
            </Form.Item>
                </Col>

                <Col span={6}>
                <Form.Item label="Relieved Reason" name="relievedReason">
              <Input disabled={true}  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Shift" name="shift"  >
                    <Select defaultValue="day" disabled={true}>
                      <Option value="null">Select One</Option>
                      <Option value="day"> Day</Option>
                      <Option value="night"> Night</Option>                    
                    </Select>
                  </Form.Item>
                </Col>
           </Row>
           <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Bank And Professional Details :-</h4></Divider> 

          
              <Row gutter={[48, 32]}>
              
              <Col span={6}>
                <Form.Item label="Bank name" name="bankName">
              <Input disabled={true}  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Acount Holder Name" name="accountHolderName">
              <Input disabled={true}  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Account Number" name="accountNumber">
              <Input disabled={true} type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="IFSC Code" name="ifscCode">
              <Input disabled={true}  />
            </Form.Item>
                </Col>
                {/* <Col span={6}>
                <Form.Item label="Branch" name="bankBranch">
              <Input disabled={true}  />
            </Form.Item>
                </Col> */}
                <Col span={6}>
                <Form.Item label="ESI Number" name="esiNumber">
              <Input disabled={true} type="number"  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="PF Number" name="pfNumber">
              <Input disabled={true} type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="AAdhar Number" name="aadhar">
              <Input disabled={true} type="number"  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="PAN Number" name="panNumber">
              <Input disabled={true}  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="ESI Percentage" name="esiPercentage">
              <Input disabled={true} type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="PF Percentage" name="pfPercentage">
              <Input disabled={true} type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="TDS Percentage" name="tdsPercentage">
              <Input disabled={true} type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="LOP Per Day" name="lopPerDay">
              <Input disabled={true} type="number" />
            </Form.Item>
                </Col>
             
              </Row>

              <Divider orientation="left" orientationMargin="0">  <h4 className="my-2 text-center ">Other Details :-</h4></Divider> 
              
              <Row gutter={[48, 32]}>
              
              <Col span={6}>
                <Form.Item label="Loss Of Pay Days" name="lossOfPayDays">
              <Input type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Basics" name="basicSalary" >
              <Input type="number" disabled={true} />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="HRA" name="hra" >
              <Input type="number" disabled={true} />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Conveyance" name="conveyance" >
              <Input type="number" disabled={true}  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Telephone" name="telephoneAllowance">
              <Input type="number" disabled={true} />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Other Allowance" name="otherAllowance">
              <Input type="number" disabled={true} />
            </Form.Item>
                </Col>

                <Col span={6}>
                <Form.Item label="Stipend" name="stipend">
              <Input type="number" disabled={true}  />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Loss Of Pay" name="lossOfPay">
              <Input type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="PF Calculation" name="pf">
              <Input type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="ESI Calculation" name="esi">
              <Input type="number" />
            </Form.Item>
                </Col>
                
                <Col span={6}>
                <Form.Item label="TDS Calculation" name="tds">
              <Input type="number" />
            </Form.Item>
                </Col>
                
                <Col span={6}>
                <Form.Item label="Other Deductions " name="otherDeductions">
              <Input type="number" />
            </Form.Item>
                </Col>
                <Col span={6}>
                
                <Form.Item label="Total Earnings"  >
              <Input type="number"  disabled value={totalEarnings} />
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Total Deductions" >
              <Input type="number"  disabled value={totalDeductions}/>
            </Form.Item>
                </Col>
                <Col span={6}>
                <Form.Item label="Net Earnings" >
              <Input type="number" disabled  value={netEarnings} />
            </Form.Item>
                </Col>
                
               
              </Row>

           <Divider /> 


                      
            <Form.Item>
                <Button  htmlType="submit"  style={{margin: "50px" }}>
                  Submit
                </Button>
                <Button type="primary" danger htmlType="button" onClick={()=>reloadPage()}>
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
};
