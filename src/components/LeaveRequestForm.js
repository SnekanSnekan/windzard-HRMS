import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, Button, message, Select, Row, Col, Divider, Switch } from 'antd';
import { getAntdFormInputRules } from '../helpers/dateAndTimeFormatting';
import { useSelector } from 'react-redux';
import axios from 'axios';



export default function LeaveRequestForm({showForm, setShowForm, leaveRequestRecord, reloadData}) {
    const { Option } = Select
    const [date, setDate] = useState();
    const [allUsers, setAllUsers]= useState([])
    const[selectedUser, setSelectedUser]= useState()
    const [form] = Form.useForm();
    const [selectedStartDate, setSelectedStartDate] = useState();
    const [selectedEndDate, setSelectedEndDate] = useState();
    const { TextArea } = Input;
     const { currentUser } = useSelector((state) => state.users);
   
    
  
  
    const reloadPage = () => {
      window.location.reload();
    };


    const getUsers  = async () => {
      try {
        const response  = await axios.get("/api/users/allusers")
        .then((response) => {
          setAllUsers(response.data.data);
          message.info("Got All The Users");
         
        })
        .catch((err) => {
          console.log(err)
          message.error(err);
        })
      } catch (error) {
        message.error(error.message);
      }
    };
  
    useEffect(() => {
  
  
      if (leaveRequestRecord) {
       
        setSelectedUser(leaveRequestRecord?.approvedBy?._id);
        setSelectedUser(leaveRequestRecord?.approvedBy?._id);
        setSelectedStartDate(leaveRequestRecord?.startDate.slice(0, 16))
        setSelectedEndDate(leaveRequestRecord?.endDate.slice(0, 16))
      }
  
      getUsers();
    }, [leaveRequestRecord]);
  
    const handleSubmit = async (values) => {
      if (leaveRequestRecord) {
        // Update Record
        values._id = leaveRequestRecord._id;
        values.approvedBy = currentUser._id;
        values.startDate = selectedStartDate;
        values.endDate = selectedEndDate;
  
        const response = await axios.put('/api/leave-requests', values)
        .then((response) => {
          console.log(response);
          message.success(response.message);
          setShowForm(false);
         reloadData()
        })
        .catch((error) =>{
          message.error(error.message);
  
        });
      } else {
  
        // Create Record
        try {
          values.requestedBy = currentUser._id;
          values.approvedBy = selectedUser;
          values.startDate = selectedStartDate;
          values.endDate = selectedEndDate;
  
          const response = await axios.post('/api/leave-requests', values)
          .then((response) => {
            message.success(response.message);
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
  //       //form.setFieldsValue(leaveRequestRecord);
        
       
  //       console.log('User not found');
  //     }
    
  //   };
  
  const handleStartDate = (event) => {
     
      setSelectedStartDate(event.target.value);
  
  }
  const handleEndDate = (event) => {
     
      setSelectedEndDate(event.target.value);
  
  }
  
  
  const isAdmin= currentUser?.userType==="employer"
  
    return (
      <div>
        <Modal
          title={leaveRequestRecord ? 'Update Leave Request' : 'Create Leave Request'}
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
              initialValues={leaveRequestRecord}
              >
  
                  <Row gutter={[32, 48]}>
                  <Col span={12} >
                    {" "}
                    
              
                    <input
  
                        type="datetime-local"
                        label="Start Date"
                        className="datetime"
                        id="startDate"
                        name="startDate"
                        value={selectedStartDate}
                        onChange={handleStartDate}
                    />
                       <p>Selected Date : {selectedStartDate}</p>
                  </Col>
                  <Col span={12} >
                    {" "}
                    
                  
  
                    <input
                        type="datetime-local"
                        label="End Date"
                        className="datetime"
                        id="endDate"
                        name="endDate"
                        value={selectedEndDate}
                        onChange={handleEndDate}
                    />
                       <p>Selected Date : {selectedEndDate}</p>
                  </Col>
               
               
                </Row>
  
        
                  <Row gutter={[32, 48]}>
               <Col span={12}>
              <Form.Item label="Reason" name="reason" >
                <Input />
            
              </Form.Item>
                  </Col>
                  {isAdmin &&  <Col span={12}>
                    <Form.Item label="Approval Status " name="approvalStatus" value={leaveRequestRecord?.approvalStatus}
                    //  rules={[{ required: true, message: `Please select a Interview Status`}]}
                     >
                      <Select placeholder="Select a Approval Status">
                        <Option value="">Select One</Option>
                        <Option value="yes">Yes</Option>
                        <Option value="no">No</Option>
                      
                      </Select>
                    </Form.Item>
                  </Col>
                }
                  </Row>



  
             {   isAdmin && <Row gutter={[32, 48]}>
                  <Col span={24}>
                    <Form.Item name="approvalRemarks" label="Approval Remarks">
                      <TextArea
                        rows={3}
                        placeholder="Input your Description Here"
                        maxLength={10000}
                      />
                    </Form.Item>
                  </Col>
                </Row>}
                
              <Form.Item>
                  <Button htmlType="submit"  style={{margin: "50px" }}>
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

