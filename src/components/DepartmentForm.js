"use client"
import React from 'react'
import {Modal, Form, Input, Button, message,Select,Row, Col  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";


export const DepartmentForm = ({showForm, setShowForm, departmentRecord, reloadData}) => {
  const router= useRouter()
  const [form] = Form.useForm();
  const { Option } = Select
  const reloadPage=()=>{
      window.location.reload()

  }

const onFinish = async (values) => { 
  
  // update Query
      if (departmentRecord){
        try {
          const updatedValues = {
            ...values,
            _id: departmentRecord._id,
      
          };
          await axios.put("/api/departments", updatedValues)
            .then((response) => {
              setShowForm(false);
              message.success(response.data.message);
              reloadData()
      
             
            })
          
        } catch (error) {
          console.log(error);
        }
        
  
      }else{
        try {
  
         await  axios.post("/api/departments", values)
            .then((response) => {       
              setShowForm(false);
             message.success(response.data.message);
              reloadData()
          
  
            });
       
          
        } catch (error) {
          console.log(error);
          
          
        }
      }
          
      }
  return (
    <div>
     <Modal
        title={departmentRecord ? "Update  Department" : "Create Department" }
        open={showForm}
        onCancel={() => setShowForm(false)}
        width={400} 
        footer={null}
        destroyOnClose={true}
    >


    <div className="grid grid-cols-1">      
      <div className="flex justify-center items-center">
        <div className="w-[1420px]">
          <Form
            layout="vertical"
            initialValues={departmentRecord}
            onFinish={onFinish} // This function executes when the “submit button is clicked”
           
          >
             <Row gutter={[32, 16]}>

                <Col span={24}>
                <Form.Item label="Dept Name" name="name" >
                  <Input required/>
                </Form.Item>
                </Col>
                <Col span={24}>
                <Form.Item label="Description" name="description" >
                  <Input />
                </Form.Item>
                </Col>
                <Col span={24}>
                <Form.Item label="Dept Code" name="deptCode" >
                  <Input required />
                </Form.Item>
                </Col>
            
                <Form.Item>
                    <Button  htmlType="submit"  style={{margin: "50px" }}>
                      Submit
                    </Button>
                    <Button type="primary" danger htmlType="button" onClick={reloadPage}>
                      Cancel
                    </Button>
                </Form.Item>
                </Row>
          </Form>
        </div>
      </div>
    </div>
 </Modal>
    </div>
  )
}


