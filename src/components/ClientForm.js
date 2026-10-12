
"use client"
import React, { useEffect, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row, Col  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import { set } from 'mongoose';

export default function ClientForm({showForm, setShowForm, clientRecord, reloadData}) {
  const router= useRouter()
  const { Option } = Select
  const [form] = Form.useForm();
  const [cities, setCities] = useState();
  const [selectedCity, setSelectedCity] = useState(null);
  const [states, setStates] = useState();
  const [selectedState, setSelectedState] = useState();

  const reloadPage=()=>{
      window.location.reload()

  }


  const onReset = () => {
    form.resetFields();
  };

  
const onFinish = async (values) => { // update Query
      if (clientRecord){
        try {
          const updatedValues = {
            ...values,
            _id: clientRecord._id,
            city: selectedCity,
            state: selectedState,
      
          };
          await axios.put("/api/clients", updatedValues)
            .then((response) => {
              form.resetFields();
              setShowForm(false);
              message.success(response.data.message);
              reloadData()
             
              
            })
          
        } catch (error) {
          console.log(error);
         
        }
        
  
      }else{
        try {
          values.city =selectedCity,
          values.state =selectedState,
           
           await  axios.post("/api/clients", values)
            .then((response) => { 
              form.resetFields();      
              setShowForm(false);
              message.success(response.data.message);
              reloadData()

            });
       
          
        } catch (error) {
          console.log(error);
          
          
        }
      }
          
      }

   
      const getAllStates = async () => {
        try {
         // dispatch(SetLoading(true))
          const response= await axios.get("/api/states")
          .then((response) => {
            setStates(response.data.data);
            console.log(response.message);
          
           
          })
          .catch((err) => {
            console.log(err)
            message.error(err);
          })
          
        } catch (error) {
         // dispatch(SetLoading(false))
          console.log(error);
          
        }finally{
        //  dispatch(SetLoading(false));
        }
      
      };
      const getAllCities = async () => {
        try {
         // dispatch(SetLoading(true))
          const response= await axios.get("/api/cities")
          .then((response) => {
            setCities(response.data.data);
            console.log(response.message);
          
           
          })
          .catch((err) => {
            console.log(err)
            message.error(err);
          })
          
        } catch (error) {
         // dispatch(SetLoading(false))
          console.log(error);
          
        }finally{
        //  dispatch(SetLoading(false));
        }
      
      };

      useEffect(()=>{
        
        getAllStates()
        getAllCities()
        // if (clientRecord) {
        //   form.setFieldsValue({
        //     ...clientRecord,
        //     city: clientRecord?.city?._id,
        //     state: clientRecord?.state?._id,
        //   });
        // }

        if(clientRecord){
          setSelectedCity(clientRecord?.city?._id)
          setSelectedState(clientRecord?.state?._id)
        }

      

      }, [clientRecord])


  return (
    <div>
     <Modal
        title={clientRecord ? "Update  Client" : "Create Client" }
        open={showForm}
        onCancel={() => setShowForm(false)}
        width={800} 
        footer={null}
        destroyOnClose={true}
      

    >


    <div className="grid grid-cols-1">      
      <div className="flex justify-center items-center">
        <div className="w-[1420px]">
          <Form
            layout="vertical"
          
            onFinish={onFinish} // This function executes when the “submit button is clicked”
            form={form}
            initialValues={{
              ...clientRecord,
            

              
              }}
       
           
          >
              <Row gutter={[32, 48]}>

              <Col span={12}>
            <Form.Item label="Company Name" name="clientName" >
              <Input />
            </Form.Item>
            </Col>
            
            <Col span={12}>
            <Form.Item label="Industry" name="clientIndustry" >
              <Input />
            </Form.Item>
            </Col>
              <Col span={12}>
            <Form.Item label="Email" name="email" >
              <Input />
            </Form.Item>
            </Col>
              <Col span={12}>
            <Form.Item label="Mobile" name="mobile" >
              <Input type='number' />
            </Form.Item>
            </Col>
              <Col span={8}>
            <Form.Item label="Address 1" name="address1" >
              <Input />
            </Form.Item>
            </Col>
              <Col span={8}>
            <Form.Item label="Address 2" name="address2" >
              <Input />
            </Form.Item>
            </Col>
              <Col span={8}>
            <Form.Item label="Pincode" name="pincode" >
              <Input type='number' />
            </Form.Item>
            </Col>
           
            <Col span={12}>

            <Form.Item  label="Select State" name="state" 
            // rules={[
            //       {
            //         required: true,
            //         message: "Please select a client!",
            //       },
            //     ]} 
                >
            <Select placeholder="Select a State" onChange={(e)=>setSelectedState(e)} showSearch value={selectedState}  >
              {Array.isArray(states)  && states && states.map((state) => (
                <Option key={state?._id}  value={state?._id}>
                  {state?.name}
                  </Option>
                
              ))}

            </Select>
            <p>Selected option: {selectedCity}</p> 


            </Form.Item>
            </Col>
            <Col span={12}>

            <Form.Item  label="Select City " name="city" 
            // rules={[
            //       {
            //         required: true,
            //         message: "Please select a client!",
            //       },
            //     ]} 
                >
            <Select placeholder="Select a City" onChange={(e)=>setSelectedCity(e)}  showSearch  value={selectedCity }  >
              {Array.isArray(cities)  && cities && cities.map((city) => (
                <Option key={city?._id} value={city?._id}>
                  {city?.name}
                  </Option>
                
              ))}

            </Select>
            <p>Selected option: {selectedCity}</p> 


            </Form.Item>
            </Col>
         

            <Col span={24}>
            <Form.Item>
                <Button   htmlType="submit"  style={{margin: "50px" }}>
                  Submit
                </Button>
                <Button type="primary" danger htmlType="button" onClick={reloadPage}>
                  Cancel
                </Button>
                
            </Form.Item>
            </Col>
            </Row>
          </Form>
        </div>
      </div>
    </div>
 </Modal>
    </div>
  )
  

}
