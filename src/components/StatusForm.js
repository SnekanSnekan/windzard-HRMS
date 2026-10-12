"use client"
import React, { useEffect, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row, Col  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'



export const StatusForm = ({showForm, setShowForm, statusRecord, reloadData}) => {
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
            department: selectedDepartment
  
          };
          console.log('updatedValues:', updatedValues);
          await axios.put("/api/status", updatedValues)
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
            department: selectedDepartment
          };
          console.log("createValues", createValues);
  
         await  axios.post("/api/status", createValues)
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

    // const  handleDispName = async(e)=>{
    //  await  setSlug(e.value)
    //   console.log('handleDispName', slug);


    //   }

  
    useEffect(()=>{
      
    const getDepartments = async () => {
      try {
        const response = await axios.get("/api/departments")
        .then((response) => {
          setAllDepartments(response?.data?.data);
          message.success(response?.data?.message);
         
         
        })
        .catch((error) => {
          message.error(error.message);
        })
      } catch (error) {
        message.error(error.message);
      }
    };
      
     // getClients()
      getDepartments()
      
      // // To show the values in the dropdown during Edit
      // if (taskRecord) {
      //   setSelectedClients(taskRecord.user?._id);
      //   setSelectedDepartment(taskRecord.department?._id);
      //   setEventDate(taskRecord?.dateAndTime);
      // }
  
    },[])

    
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
                {/* <Col span={24}>
                <Form.Item label="DN" name="slug">
                  <Input />
                </Form.Item>
                <p>{slug}</p>
                </Col>
               */}
                <Col span={24}>
                <Form.Item label="Description" name="description" >
                  <Input />
                </Form.Item>
                </Col>

                
            <Col span={24}>
           
           <Form.Item label="Departments" name="departments" 
                     // rules={[{ required: true, message: `Please select Assigned By`}]}
                     >
                     <Select placeholder="Select a Department"  onChange={(e) => setSelectedDepartment(e)} value={selectedDepartment}>
                     {/* "allDepartments && " is used for mount the component only if the "allDepartments data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                       {Array.isArray(allDepartments)  && allDepartments && (allDepartments).map((department) => (
                         <Option key={department?._id} value={department?.name}>
                           {department?.name}
                         </Option>
                       ))}

                      
                   
                     </Select>
                      <p>Selected option: {selectedDepartment}</p>
                 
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


