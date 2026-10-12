"use client"
import React, { useEffect, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row, Col  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'



export const SalesStatusForm = ({showForm, setShowForm, statusRecord, reloadData}) => {
  const router= useRouter()
  const [form] = Form.useForm();
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);
  const [allDepartments, setAllDepartments]= useState();
  const [selectedDepartment, setSelectedDepartment]= useState();
  
  const { Option } = Select
  const reloadPage=()=>{
      window.location.reload()

  }


  
const onFinish = async (values) => { 
  
  // update Query
      if (statusRecord){
        try {
          dispatch(SetLoading(true));
          const updatedValues = {
            ...values,
            _id: statusRecord._id, 
            name: values.name,
            slug : values.name.replace(/\s+/g, '').trim(),
           
  
          };
          console.log('updatedValues:', updatedValues);
          await axios.put("/api/sales-tasks/status", updatedValues)
            .then((response) => {
              setShowForm(false);
              message.success(response.data.message);
              reloadData()
      
             
            })
          
        } catch (error) {
          dispatch(SetLoading(false));
          console.log(error);
        }finally{
          dispatch(SetLoading(false));
        }
        
  
      }else{
        try {
          dispatch(SetLoading(true));
          
          const createValues = {
            ...values,
            name: values.name,
            slug : values.name.replace(/\s+/g, '').trim(),
           
          };
          console.log("createValues", createValues);
  
         await  axios.post("/api/sales-tasks/status", createValues)
            .then((response) => {       
              setShowForm(false);
             message.success(response.data.message);
               reloadData()
          
  
            });
       
          
        } catch (error) {
          dispatch(SetLoading(false));
          console.log(error);
          
          
        }finally{
          dispatch(SetLoading(false));
        }
      }
          
      }


    
  return (
    <div>
     {loading&&<Loader/>}
     <Modal
        title={statusRecord ? "Update  Status" : "Create Status" }
        open={showForm}
        onCancel={() => setShowForm(false)}
        width={600} 
        footer={null}
        destroyOnClose={true}
    >


    <div className="grid grid-cols-1">      
      <div className="flex justify-center items-center">
        <div className="w-[1420px]">
          <Form
            layout="vertical"
            initialValues={statusRecord}
            onFinish={onFinish} // This function executes when the “submit button is clicked”
           
          >
             <Row gutter={[32, 48]}>

            <Col span={24}> 
                </Col>
                <Col span={24}>
                <Form.Item label="Status" name="name" >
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


