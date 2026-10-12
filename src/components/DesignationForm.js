"use client"
import React from 'react'
import {Modal, Form, Input, Button, message,Select,Row, Col  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";

export const DesignationForm = ({showForm, setShowForm, designationRecord, reloadData}) => {
  const router= useRouter()
  const [form] = Form.useForm();

  
  const { Option } = Select
  const reloadPage=()=>{
      window.location.reload()

  }
const onFinish = async (values) => { 
  
  // update Query
      if (designationRecord){
        try {
          const updatedValues = {
            ...values,
            slug : values.name.replace(/\s+/g, '-').toLowerCase().trim(),
            _id: designationRecord._id,
      
          };
          await axios.put("/api/designations", updatedValues)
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
          const createValues = {
            ...values,
            slug : values.name.replace(/\s+/g, '-').toLowerCase().trim(),
         
      
          };
  
         await  axios.post("/api/designations", createValues)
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
        title={designationRecord ? "Update  Designation" : "Create Designation" }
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
            initialValues={designationRecord}
            onFinish={onFinish} // This function executes when the “submit button is clicked”
           
          >
             <Row gutter={[32, 48]}>

          
                <Col span={24}>
                <Form.Item label="Name" name="name" >
                  <Input />
                </Form.Item>
                </Col>
                <Col span={24}>
                <Form.Item label="Description" name="description" >
                  <Input />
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


