"use client"
import React from 'react'
import {Modal, Form, Input, Button, message,Select,Row, Col  } from "antd";
import axios from "axios"
import { useRouter, useParams } from "next/navigation";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'



export const StateEditForm = ({showEditForm, setShowEditForm, stateRecord, reloadData}) => {
  const router= useRouter()
  const [form] = Form.useForm();
  const dispatch = useDispatch();
  const { loading } = useSelector((state) => state.loaders);

  
  const { Option } = Select
  const reloadPage=()=>{
      window.location.reload()

  }

  
const onFinish = async (values) => { 
  
  // update Query
      if (stateRecord){
        try {
          dispatch(SetLoading(true));
          const updatedValues = {
            ...values,
            _id: stateRecord._id,
      
          };
          await axios.put("/api/states", updatedValues)
            .then((response) => {
              setShowEditForm(false);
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
  
         await  axios.post("/api/states", values)
            .then((response) => {       
              setShowEditForm(false);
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
        title={stateRecord ? "Update  State" : "Create State" }
        open={showEditForm}
        onCancel={() => setShowEditForm(false)}
        width={400} 
        footer={null}
        destroyOnClose={true}
    >


    <div className="grid grid-cols-1">      
      <div className="flex justify-center items-center">
        <div className="w-[1420px]">
          <Form
            layout="vertical"
            initialValues={stateRecord}
            onFinish={onFinish} // This function executes when the “submit button is clicked”
           
          >
             <Row gutter={[32, 48]}>

            <Col span={24}> 
                </Col>
                <Col span={24}>
                <Form.Item label="Name" name="name" >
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


