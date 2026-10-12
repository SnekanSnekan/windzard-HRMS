import React, { useEffect, useState } from 'react'
import { Button, Form, Input, Modal, Radio, Select, DatePicker, TimePicker, InputNumber, Upload, message, Col, Row, Space,} from "antd";
import axios from 'axios'
import { useSelector } from 'react-redux';

export default function StatusComponent({ onChange }) {
    const [taskStatus, setTaskStatus] = useState([]);
    const [selectedTaskStatus, setSelectedTaskStatus] = useState();
    const [selectedExpectedCtc, setSelectedExpectedCtc] = useState();
    const [selectedCurrentCtc, setSelectedCurrentCtc] = useState();
    const [selectedNoOpeningInLocation, setSelectedNoOpeningInLocation] = useState();
    const { currentUser } = useSelector((state) => state.users);
    const [selected, setSelected] = useState();
    const [selectedScheduledForDiffCompany, setSelectedScheduledForDiffCompany] = useState();
    const [clients, setClients] = useState();
    const [selectedClient, setSelectedClient] = useState();


    const excludedStatusSlugs = [
      "selected",
      "rejected",
      "abscond",
      "offer-released",
      "joined-organisation",
      "assessment-link-shared",
      "assessment-completed",
      "assessment-not-cleared",
      "assessment-not-completed",
      "assessment-status-pending",
      "assessment-cleared",
      "document-requested",
      "document-shared",
      "offer-pending",
      "salary-discussion-pending",
      "onboarding-processing",
      "onboarding-completed",
      "employee-code-pending"
  ];
  

  

  


    

      useEffect(()=>{
        const gettaskStatus = async () => {
          try {
            const response = await axios.get("/api/status");
            const filteredStatus = response.data.data.filter((status) => {
              if (currentUser.userType === "employee") {
                  return !excludedStatusSlugs.includes(status?.slug);
              }
              // For admin, no filtering is applied
              return true;
          });
    
          //add includeStatusSlugs array items to  filteredStatus
          const addToSlug=filteredStatus.concat(includeStatusSlugs);
          console.log("addToSlug:", addToSlug);
    
            setTaskStatus(addToSlug);
            console.log("taskStatus:", filteredStatus);
          } catch (error) {
            console.log(error);
            message.error(error.message);
          }
        };
    
        const getAllClients = async () => {
          try {
           // dispatch(SetLoading(true))
            const response= await axios.get("/api/clients")
            .then((response) => {
              setClients(response.data.data);
              message.info("Clients List Refreshed");
             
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
  
        
        gettaskStatus()
        getAllClients()
     
        // if(task){
      
        //   setSelectedtaskStatus(task?.taskStatus)
        
         
        
        // }
    
    
      },[])
    
      const handleStatusChange = (e) => {
        onChange(e.target.value);
      };
    
      
  return (
    <div>   
    <Form.Item  label= "Status " name="taskStatus" 
    //  rules={[
    //     {
    //       required: true,
    //       message: "Please select a interview status!",
    //     },
    //   ]} 
      >
    <Select 
    placeholder="Select a Task Status"
    name="taskStatus"
     onChange={(e)=>setSelectedTaskStatus(e)} 
     value={selectedTaskStatus}
      showSearch>
       onChange={handleStatusChange}
      {Array.isArray(taskStatus)  && taskStatus && taskStatus.map((status, index) => (
        <Select.Option key ={index}  value={status?.slug}>
          {status?.name}
          </Select.Option>
        
      ))}
     
    </Select>
    <p>Selected Select.Option: {selectedTaskStatus}</p> 
    {
  (selectedTaskStatus === 'followup' || selectedTaskStatus === '2nd-followup' || selectedTaskStatus === '3rd-and-final-followup') && (
    <Row gutter={[32, 48]} style={{ paddingTop: "50px" }}>
      <Col span={8}>
        <Form.Item name="statusFollowUpDate" label="FOLLOWUP DATE">
          <Input />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="statusecondFollowUpDate" label="2ND FOLLOWUP DATE">
          <Input />
        </Form.Item>
      </Col>
      <Col span={8}>
        <Form.Item name="statusLastFollowUpDate" label="FINAL FOLLOWUP DATE">
          <Input />
        </Form.Item>
      </Col>
    </Row>
  )
}

   


{selectedTaskStatus === "expectedhighpackage" &&    

 ( <Row gutter={[32, 48]}>
              
              <Col span={6}>
                          <Form.Item label="CURRENT CTC" name="currentCtc"
                          //  rules={[
                          //   {
                          //     required: true,
                          //     message: "Please select a task Source!",
                          //   },
                          // ]}
                          >
                            <Select defaultValue="nil"  placeholder="Select a Source" onChange={(e)=>setSelectedCurrentCtc(e)} value={selectedCurrentCtc} showSearch >
                              <Select.Option value="nil">Select One</Select.Option>
                              <Select.Option value="fresher"> FRESHER</Select.Option>
                              <Select.Option value="1"> 1 LAKH</Select.Option>
                              <Select.Option value="2">2 LAKHS</Select.Option>
                              <Select.Option value="3">3 LAKHS</Select.Option>
                              <Select.Option value="4">4 LAKHS</Select.Option>
                              <Select.Option value="5">5 LAKHS</Select.Option>
                              <Select.Option value="6">6 LAKHS </Select.Option>
                              <Select.Option value="7">7 LAKHS</Select.Option>
                              <Select.Option value="8">8 LAKHS</Select.Option>
                              <Select.Option value="9">9 LAKHS </Select.Option>
                              <Select.Option value="10">10 LAKHS </Select.Option>
                              <Select.Option value="11">11 LAKHS </Select.Option>
                              <Select.Option value="12">12 LAKHS </Select.Option>
                              <Select.Option value="13">13 LAKHS </Select.Option>
                              <Select.Option value="14">14 LAKHS </Select.Option>
                              <Select.Option value="15">15 LAKHS </Select.Option>
                              <Select.Option value="16">16 LAKHS </Select.Option>
                              <Select.Option value="17">17 LAKHS </Select.Option>
                              <Select.Option value="18">18 LAKHS </Select.Option>
                              <Select.Option value="19">19 LAKHS </Select.Option>
                              <Select.Option value="20">20 LAKHS </Select.Option>
                              <Select.Option value="21">21 LAKHS </Select.Option>
                              <Select.Option value="22">22 LAKHS </Select.Option>
                              <Select.Option value="23">23 LAKHS </Select.Option>
                              <Select.Option value="24">24 LAKHS </Select.Option>
                              <Select.Option value="25">25 LAKHS </Select.Option>
                              <Select.Option value="26">26 LAKHS </Select.Option>
                              <Select.Option value="27">27 LAKHS </Select.Option>
                              <Select.Option value="28">28 LAKHS </Select.Option>
                              <Select.Option value="29">29 LAKHS </Select.Option>
                              <Select.Option value="30">30 LAKHS </Select.Option>
                              <Select.Option value="thirtyLakhsPlus">30 LAKHS PLUS</Select.Option>
                          
                     
                            </Select>
                          </Form.Item>
                         
                        </Col>
                        <Col span={6}>
                          <Form.Item label="EXPECTED CTC" name="expectedCtc"
                          //  rules={[
                          //   {
                          //     required: true,
                          //     message: "Please select a task Source!",
                          //   },
                          // ]}
                          >
                            <Select defaultValue="nil"  placeholder="Select a Source" onChange={(e)=>setSelectedExpectedCtc(e)} value={selectedExpectedCtc} showSearch >
                              <Select.Option value="nil">Select One</Select.Option>
                              <Select.Option value="fresher"> FRESHER</Select.Option>
                              <Select.Option value="1"> 1 LAKH</Select.Option>
                              <Select.Option value="2">2 LAKHS</Select.Option>
                              <Select.Option value="3">3 LAKHS</Select.Option>
                              <Select.Option value="4">4 LAKHS</Select.Option>
                              <Select.Option value="5">5 LAKHS</Select.Option>
                              <Select.Option value="6">6 LAKHS </Select.Option>
                              <Select.Option value="7">7 LAKHS</Select.Option>
                              <Select.Option value="8">8 LAKHS</Select.Option>
                              <Select.Option value="9">9 LAKHS </Select.Option>
                              <Select.Option value="10">10 LAKHS </Select.Option>
                              <Select.Option value="11">11 LAKHS </Select.Option>
                              <Select.Option value="12">12 LAKHS </Select.Option>
                              <Select.Option value="13">13 LAKHS </Select.Option>
                              <Select.Option value="14">14 LAKHS </Select.Option>
                              <Select.Option value="15">15 LAKHS </Select.Option>
                              <Select.Option value="16">16 LAKHS </Select.Option>
                              <Select.Option value="17">17 LAKHS </Select.Option>
                              <Select.Option value="18">18 LAKHS </Select.Option>
                              <Select.Option value="19">19 LAKHS </Select.Option>
                              <Select.Option value="20">20 LAKHS </Select.Option>
                              <Select.Option value="21">21 LAKHS </Select.Option>
                              <Select.Option value="22">22 LAKHS </Select.Option>
                              <Select.Option value="23">23 LAKHS </Select.Option>
                              <Select.Option value="24">24 LAKHS </Select.Option>
                              <Select.Option value="25">25 LAKHS </Select.Option>
                              <Select.Option value="26">26 LAKHS </Select.Option>
                              <Select.Option value="27">27 LAKHS </Select.Option>
                              <Select.Option value="28">28 LAKHS </Select.Option>
                              <Select.Option value="29">29 LAKHS </Select.Option>
                              <Select.Option value="30">30 LAKHS </Select.Option>
                              <Select.Option value="thirtyLakhsPlus">30 LAKHS PLUS</Select.Option>
                          
                     
                            </Select>
                          </Form.Item>
                         
                        </Col>
                        </Row>)}


       {selectedTaskStatus === "nocurrentopening" &&    <Row gutter={[32, 48]}>
       <Col span={6}>
             <Form.Item label="EXPECTED CTC" name="expectedCtc"
             //  rules={[
             //   {
             //     required: true,
             //     message: "Please select a task Source!",
             //   },
             // ]}
             >
               <Select defaultValue="nil"  placeholder="Select a Source" onChange={(e)=>setSelectedNoOpeningInLocation(e)} value={selectedNoOpeningInLocation} showSearch>
                 <Select.Option value="nil">Select One</Select.Option>
                 <Select.Option value="fresher"> FRESHER</Select.Option>
                 <Select.Option value="1"> 1 LAKH</Select.Option>
                 <Select.Option value="2">2 LAKHS</Select.Option>
                 </Select>
             </Form.Item>
            
           </Col>
           </Row>}


       {selectedTaskStatus === 'agelimitexceeded' &&
       
        (<Row gutter={[32, 48]} className={{paddingTop:"50px"}}>
            <Col span={8}>
            <Form.Item
                name="agelimitexceeded"
                label="Age Limit Excedeed">
                <Input />
            </Form.Item>
            </Col>
          
            
        </Row>)
       }
   
       {selectedTaskStatus === 'joined-organisation' &&
       
        (<Row gutter={[32, 48]} className={{paddingTop:"50px"}}>
            <Col span={8}>
            <Form.Item
                name="joinedOrganisation"
                label="Joined Organisation">
                <Input />
            </Form.Item>
            </Col>

            <Col span={6}>

<Form.Item  label="Select Client " name="scheduledForDiffCompany" 
// rules={[
//       {
//         required: true,
//         message: "Please select a client!",
//       },
//     ]} 
    >
<Select placeholder="Select a Company" onChange={(e)=>setSelectedClient((e))} value={selectedClient} required >
  {Array.isArray(clients)  && clients && clients.map((client) => (
    <Select.Option key={client?._id} id={client?._id} value={client?.clientName}>
      {client?.clientName}
      </Select.Option>
    
  ))}

</Select>
<p>Selected Select.Option: {selectedClient}</p> 


</Form.Item>
</Col>
          
            
        </Row>)
       }



       {selectedTaskStatus === "scheduled-for-different-company" &&    
       
     (  <Row gutter={[32, 48]}>
      <Col span={6}>

        <Form.Item  label="Select Company " name="scheduledForDiffCompany" 
        // rules={[
        //       {
        //         required: true,
        //         message: "Please select a client!",
        //       },
        //     ]} 
            >
        <Select placeholder="Select a client name" onChange={(e)=>setSelectedClient((e))} value={selectedClient} >
        {/* "clients && " is used to mount the component only if the "clients data" is" not empty" other it will through the error "Cannot read properties of undefined (reading 'map')" */}
          {Array.isArray(clients)  && clients && clients.map((client) => (
            <Select.Option key={client?._id} id={client?._id} value={client?.clientName}>
              {client?.clientName}
              </Select.Option>
            
          ))}

        </Select>
        <p>Selected Select.Option: {selectedClient}</p> 


        </Form.Item>
        </Col>
                  </Row>)
           
           }

   

</Form.Item>
</div>
  )
}
