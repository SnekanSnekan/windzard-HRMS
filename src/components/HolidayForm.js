"use client"
import React, { useEffect, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row , Col  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";



export const HolidayForm = ({addRecordForm, setAddRecordForm, holidayRecord, reloadData}) => {
  const { Option } = Select
  const [date, setDate] = useState();
  const [allUsers, setAllUsers]= useState()
  const[selectedUser, setSelectedUser]= useState()
  const [user, setUser] = useState();
  const [findUser, setFindUser] = useState();
  const[signedBy, setSignedBy]= useState()
  const [form] = Form.useForm();



  const reloadPage = () => {
    window.location.reload();
  };

  useEffect(() => {
    const getUsers = async () => {
      try {
        const response = await axios.get("/api/users//allusers")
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

    if (holidayRecord) {
      setSelectedUser(holidayRecord?.user?._id);
      setDate(holidayRecord?.date)
    }

    getUsers();
  }, [holidayRecord]);

  const handleSubmit = async (values) => {
    console.log(values);
    if (holidayRecord) {
      // Update Record
      values._id = holidayRecord._id;
      values.user = selectedUser;
      values.date = date;

      const response = await axios.put("/api/holidays", values)
      .then((response) => {
        setAddRecordForm(false);
        message.success(response.data.message);
         reloadData()
       
      })
      .catch((err) => {
        console.log(err)
        message.error(err);
      })
    } else {

      // Create Record
      try {
        values.user = selectedUser;
        values.date = date;

        const response = await axios.post("/api/holidays", values)
        .then((response) => {
          setAddRecordForm(false);
           message.success(response.data.message);
           reloadData()
         
        })
        .catch((err) => {
          console.log(err)
          message.error(err);
        })
      } catch (error) {
        message.error(error.message);
      }
    }
  };

  const handleDateInterviewChange = (event) => {
   
    setDate(event.target.value);
  }

  
  return (
    <div>
    <Modal
        title={holidayRecord ? "Update  Holiday" : "Create Holiday" }
        open={addRecordForm}
        onCancel={() => {
        setAddRecordForm(false);}}
        destroyOnClose={true}
        width={800}
        
        footer={null}
    >

    <div className="grid grid-cols-1">      
      <div className="flex justify-center items-center">
        <div className="w-[1420px]">
        <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit} // This function executes when the “submit button is clicked”
            initialValues={holidayRecord}
            destroyOnClose={true}
            >

            <Row gutter={[32, 48]}>

            <Col span={8}>

                    <p>Date</p>
                    <input
                        type="datetime-local"
                        className="datetime"
                        id="date"
                        name="date"
                        value={date}
                        onChange={handleDateInterviewChange}

                    />
                    <p>Selected Date : {date}</p>

               </Col>

               <Col span={8}> 
           
            <Form.Item label="Created By"  name="user" required 
                      // rules={[{ required: true, message: `Please select Assigned By`}]}
                      >
                      <Select placeholder="Created By" onChange={(e)=>setSelectedUser(e)} value={selectedUser}>
                      {/* "allUsers && " is used By mount the component only if the "allUsers data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                        {Array.isArray(allUsers)  && allUsers && (allUsers).map((alluser) => (
                          <Option key={alluser?._id} >
                            {alluser?.email}
                          </Option>
                        ))}
                      </Select>
                      <p>Selected option: {selectedUser}</p>
                  
                      </Form.Item>
                      </Col>

                    

           
                <Col span={8}>
                <Form.Item label="Reason" name="reason" >
              <Input  />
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
