"use client"
import { Button, Form, Input, Modal, Radio, Select, DatePicker, TimePicker, InputNumber, Upload, message, Col, Row, Space} from "antd";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import moment from 'moment'
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { SetLoading } from "../redux/loadersSlice";
import Loader from './Loaders'
import { uploadImagesAndReturnUrls } from "../helpers/fileUploadHandling"


export default function TaskBulkAssign({ showBulkAssignTaskForm, setShowBulkTaskAssignForm, reloadData, rowBulkSelectedIds, getAllTasks, users}) {
  const { Option } = Select;
  const { TextArea } = Input;
  const [allUsers, setAllUsers]= useState([])
  const [selectedAssignedTo, setSelectedAssignedTo] = useState();
  const [formItems, setFormItems] = useState([]);

  const FormItem = Form.Item;
  const [form] = Form.useForm();

 //get the current loged in users id
  const { currentUser } = useSelector((state) => state.users);
  const { loading } = useSelector((state) => state.loaders);
  const isAdmin= currentUser?.userType ==="employer"



 

     // Function to handle bulk assignment
     const handleBulkAssign = async () => {
      try {
       
        const updateData ={
          taskIds: rowBulkSelectedIds,
          assignedTo: selectedAssignedTo, 
         // assignedBy: currentUser._id,
          taskStatus: 'pending'
           }
        
          // Send selected tasks to the server for assignment
          const response = await axios.put('/api/tasks', updateData);
          message.success('User Reassigned Successfully');
          setShowBulkTaskAssignForm(false)
               // Clear selected row keys after assignment
                     // Refresh tasks list after assignment
           reloadData();
               setSelectedRowKeys([]);
     
      } catch (error) {
          console.error(error);
          // message.error('An error occurred during bulk assignment');
      }
    };



  const ReloadPage = () => {
    window.location.reload();
  }


  return (

   
    <div>
    {loading&&<Loader/>}
      <Row gutter={[32, 48]}>
        <Col span={24}>
          <Modal
            title={ "Bulk Assign Tasks To"}
            open={showBulkAssignTaskForm}
            onCancel={() => {
           
              setShowBulkTaskAssignForm(false);
            }}
            width={800}
           
            footer={null}
            destroyOnClose={true}
          >
          

            <Form 
            onFinish={handleBulkAssign} 
            layout="vertical"

            >
              {" "}
         
            
              {isAdmin &&  <Row gutter={[32, 48]}>
               
                  
 
                <Col span={8}>
                      <Form.Item label="Assign To" 
                       rules={[
                        {
                          required: true,
                          message: "Please select an task assigned to member!",
                        },
                      ]}
                      >
                     
                    <Form.Item 
                      name="assignedTo"
                      rules={[
                        {
                          required: true,
                          message: "Please select an assignee!",
                        },
                      ]}
                    >
                      <Select placeholder="Select a Assign To" onChange={(e)=>setSelectedAssignedTo(e)} value={selectedAssignedTo}>
                        {Array.isArray(users) && users && users.map((alluser) => (
                          <Option key={alluser?._id} value={alluser?._id}>
                            {alluser?.email}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                      </Form.Item>

                        {/* <p>Selected option: {selectedAssignedTo}</p> */}

                    </Col>
                    
                </Row>  }

                
               <Row gutter={[32, 48]} >
                <Col span={24}>
                  <Form.Item>
                    <Button type="primary" htmlType="submit"  style={{margin: "50px", color :"white", background:"#213555" }}>
                      Submit
                    </Button>
                    <Button type="primary" onClick={ReloadPage} style={{backgroundColor:"#ff7875"}} >
                      Cancel
                    </Button>
                  </Form.Item>

                </Col>
              </Row>
            </Form>
          </Modal>
        </Col>
      </Row>
    </div>
  );
}
