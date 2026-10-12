"use client"
import React, { useEffect, useState } from 'react'
import {Modal, Form, Input, Button, message,Select,Row, Col  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'



export const CityForm = ({showForm, setShowForm, reloadData}) => {
  const router= useRouter()
  const [form] = Form.useForm();
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);
  const [selectedState, setSelectedState] = useState()
  const [states, setStates] = useState()

  
  const { Option } = Select
  const reloadPage=()=>{
      window.location.reload()

  }

  
const onFinish = async (values) => { 
  
  // Create  Query
      
        try {
          dispatch(SetLoading(true));
    
          const createValues = {
            ...values,  
            state: selectedState
      
          };
  
         await  axios.post("/api/cities", createValues)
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
    

      useEffect(()=>{

        const getAllStates = async () => {
          try {
            dispatch(SetLoading(true))
            const response= await axios.get("/api/states")
            .then((response) => {
              setStates(response.data.data);
              message.info("States List Refreshed");
             
            })
            .catch((err) => {
              console.log(err)
              message.error(err);
            })
            
          } catch (error) {
            dispatch(SetLoading(false))
            console.log(error);
            
          }finally{
            dispatch(SetLoading(false));
          }
        
        };

        getAllStates()
      
    
    
      },[])
    


  return (
    <div>
     {loading&&<Loader/>}
     <Modal
        title={ "Create City" }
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
            onFinish={onFinish} // This function executes when the “submit button is clicked”
           
          >
             <Row gutter={[32, 48]}>

            <Col span={24}> 
                </Col>
                <Col span={24}>
                <Form.Item label="City Name" name="name" >
                  <Input />
                </Form.Item>
               
                </Col>

                <Col span={24}>
                <Form.Item  label="Select State " name="state" 
                // rules={[
                //       {
                //         required: true,
                //         message: "Please select a client!",
                //       },
                //     ]} 
                    >
                <Select placeholder="Select a State name" onChange={(e)=>setSelectedState(e)} value={selectedState} >
                {/* "clients && " is used to mount the component only if the "clients data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
                  {Array.isArray(states)  && states && states.map((state) => (
                    <Option key={state?._id} id={state?._id} value={state?._id}>
                      {state?.name}
                      </Option>
                    
                  ))}

                </Select>
                <p>Selected option: {selectedState}</p> 


                </Form.Item>
                </Col>
               
            
                <Form.Item>
                    <Button htmlType="submit"  style={{margin: "50px" }}>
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


