"use client"
import React, { useEffect, useState } from 'react'
import { Button , Modal, Form} from 'antd';
import {getDateFormat} from "../helpers/dateAndTimeFormatting";
import { Divider, Col, Row, Table, Popconfirm, message, Select  } from 'antd';
import { useSelector, useRef } from 'react-redux';
import axios from "axios";
import { formatFullDate, formatDateAlphabetic } from '../helpers/dateAndTimeFormatting';




export default function AttendanceForm({showForm, setShowForm, attendanceRecord, reloadData}) {
    const { Option } = Select
    const [allUsers, setAllUsers]= useState()
    const[selectedUser, setSelectedUser]= useState()
    const { currentUser } = useSelector((state) => state.users);
    //const [selectedOfficeIn, setSelectedOfficeIn] = useState();
    const [selectedOfficeIn, setSelectedOfficeIn] = useState();
  //  const [dob, setDOB] = useState(userRecord ? moment(userRecord.officeIn, 'YYYY-MM-DD HH:mm') : null);
    const [selectedOfficeOut, setSelectedOfficeOut] = useState();
    const [selectedLunchIn, setSelectedLunchIn] = useState();
    const [selectedLunchOut, setSelectedLunchOut] = useState();
    const [selectedBreakIn, setSelectedBreakIn] = useState();
    const [selectedBreakOut, setSelectedBreakOut] = useState();
    const [currentDate, setCurrentDate] = useState(new Date());
    const [ipAddress, setIpAddress] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const [formData, setFormData] = useState();
    
    const reloadPage = () => {
      window.location.reload();
    };


    useEffect(() => {
  
      // if (attendanceRecord) {
      //   setCurrentDate(attendanceRecord?.date);
      //   setSelectedUser(attendanceRecord?.user?._id);
      //   setSelectedOfficeIn(attendanceRecord?.officeIn?.slice(0, 16))
      //   setSelectedOfficeOut(attendanceRecord?.officeOut?.slice(0, 16))
      //   setSelectedLunchIn(attendanceRecord?.lunchIn?.slice(0, 16))
      //   setSelectedLunchOut(attendanceRecord?.lunchOut?.slice(0, 16))
      //   setSelectedBreakIn(attendanceRecord?.breakIn?.slice(0, 16))
      //   setSelectedBreakOut(attendanceRecord?.breakOut?.slice(0, 16))
       
      // }
  
      const fetchIpAddress = async () => {
        try {
          const response = await axios.get('https://api.ipify.org/?format=json');
          setIpAddress(response.data.ip);
        } catch (error) {
          console.error('Error fetching IP address:', error);
        }
      };

      fetchIpAddress()
    }, [attendanceRecord, ipAddress]);
  
    const handleSubmit = async (values) => {
      if (attendanceRecord) {

        const updatedValues={
          ...values,
          _id : attendanceRecord._id,
          officeIn : selectedOfficeIn,
          officeOut : selectedOfficeOut,
          lunchIn : selectedLunchIn,
          lunchOut : selectedLunchOut,
          breakIn : selectedBreakIn,
          breakOut : selectedBreakOut,

        }
     
        const response = await axios.put('/api/attendance', updatedValues)
        .then((response) => {
          console.log(response);
          message.success(response.data.message);
          setShowForm(false);
          reloadData();
         
        })
        .catch((error) =>{
          message.error(error.message);
  
        });
      } else {
  
        // Create Record
        try {
          values.user = selectedUser;
          values.date = currentDate;
          values.officeIn = selectedOfficeIn;
          values.buttonDisabledOfficeIn = selectedOfficeIn?'true':'false';
          values.officeOut = selectedOfficeOut;
          values.buttonDisabledOfficeOut = selectedOfficeOut?'true':'false';
          values.lunchIn = selectedLunchIn;
          values.buttonDisabledLunchIn = selectedLunchIn?'true':'false';
          values.lunchOut = selectedLunchOut;
          values.buttonDisabledLunchOut = selectedLunchOut?'true':'false';
          values.breakIn = selectedBreakIn;
          values.buttonDisabledBreakIn = selectedBreakIn?'true':'false';
          values.breakOut = selectedBreakOut;
          values.buttonDisabledBreakOut = selectedBreakOut?'true':'false';
          values.status = 'present';
          values.ipAddress = ipAddress;
          const response = await axios.post('/api/attendance', values)
          .then((response) => {
            console.log(response);
            message.success(response.data.message);
            setShowForm(false);
            reloadData();
            
           
          })
          .catch((error) =>{
            message.error(error.message);
  
          });
     
        } catch (error) {
          message.error(error.message);
        }
      }
    };
  
  

        const handleOfficeIn = (event) => {
          
            setSelectedOfficeIn(event.target.value);
  
        }
        const handleOfficeOut = (event) => {
          
            setSelectedOfficeOut(event.target.value);
  
        }
        const handleLunchIn = (time, timeString) => {
          
          setSelectedLunchIn(event.target.value);
  
        }
        const handleLunchOut = (event) => {
          
          setSelectedLunchOut(event.target.value);
  
        }
        const handleBreakIn = (event) => {
          
          setSelectedBreakIn(event.target.value);
  
        }
        const handleBreakOut = (event) => {
          
          setSelectedBreakOut(event.target.value);
  
        }
        
        const isAdmin= currentUser?.userType==="employer"

        const initialFormData = {
          date: '',
          officeIn: '',
          officeOut: '',
          lunchIn: '',
          lunchOut: '',
          breakIn: '',
          breakOut: '',
          totalWorkingHours: '',
       
        };
      
        const handleClose = () => {
          setIsOpen(false);
          setFormData(initialFormData); // reset form data when closing the modal
        };
  
    return (
      <div>
        <Modal
          title={attendanceRecord ? `Update Attendance (${attendanceRecord?.user?.email}) (${formatDateAlphabetic(attendanceRecord?.date)})` : 'Create Attendance'}
          visible={showForm} // The prop name should be "visible", not "open"
          onCancel={() => {
            setShowForm(false);
          }}
          onClose={handleClose}
          width={1200}
          footer={null}
          destroyOnClose // Destroy Modal state when it is closed
        >
            <div className="grid grid-cols-1">      
        <div className="flex justify-center items-center">
          <div className="w-[1420px]">
            <Form
              layout="vertical"
              onFinish={handleSubmit} // This function executes when the “submit button is clicked”
              initialValues={attendanceRecord}
              >
  
  
                  <Row gutter={[32, 48]}>
                  {/* <Col span={12} >
                    {" "}
                    
                    <label for="officeIn">Office In:</label>
                    <input
  
                        type="time"
                        className="datetime"
                        id="officeIn"
                        name="officeIn"
                        value= {selectedOfficeIn}
                        onChange={handleOfficeIn}
                    />
                       <p>Selected Office In Date : {selectedOfficeIn}</p>
                  </Col> */}
                  <Col span={12} >
                    {" "}
                                    
  
                    <label for="officeOut">Office In:</label>
                    <input
                        type="datetime-local"
                        className="datetime"
                        id="officeIn"
                        name="officeIn"
                        //value={ attendanceRecord?.officeIn }
                        value={attendanceRecord?.officeIn ? formatFullDate(attendanceRecord?.officeIn) : selectedOfficeIn}
                        onChange={handleOfficeIn}
                    />


                  </Col>

                  
                      {/* <Col span={8}>
                    <p>Office In:</p>
                    <input
                      type="datetime-local"
                      className="datetime"
                      id="dob"
                      name="dob"
                      value={userRecord? formatFullDate(userRecord?.dob) : dob}
                      onChange={handleDOB}
                    />
                    </Col>
                    <p>Selected Office Out Date : {selectedOfficeOut}</p> */}


               
                  <Col span={12} >
                    {" "}
                                    
  
                    <label for="officeOut">Office Out:</label>
                    <input
                        type="datetime-local"
                        className="datetime"
                        id="officeOut"
                        name="officeOut"
                       //value={selectedOfficeOut}
                        value={attendanceRecord?.officeOut ? formatFullDate(attendanceRecord?.officeOut) : selectedOfficeOut}
                        onChange={handleOfficeOut}
                    />
                       <p>Selected Office Out Date : {selectedOfficeOut}</p>
                  </Col>
               
               
                </Row>
  
                <Row gutter={[32, 48]}>
                  <Col span={12} >
                    {" "}
                    
              
                    <label for="lunchIn">Lunch In:</label>
                    <input
                     type="datetime-local"
                     className="datetime"
                        id="lunchIn"
                        name="lunchIn"
                       // value={selectedLunchIn}
                        value={attendanceRecord?.lunchIn ? formatFullDate(attendanceRecord?.lunchIn) : selectedLunchIn}
                      onChange={handleLunchIn}
                  
                    />
                       <p>Selected Lunch in Date : {selectedLunchIn}</p>
                  </Col>
                  <Col span={12} >
                    {" "}
                    
                  
  
                    <label for="lunchOut">Lunch Out:</label>
                    <input
                        type="datetime-local"
                        className="datetime"
                        id="lunchOut"
                        name="lunchOut"
                     //   value={selectedLunchOut}
                        value={attendanceRecord?.lunchOut ? formatFullDate(attendanceRecord?.lunchOut) : selectedLunchOut}
                        onChange={handleLunchOut}
                    />
                       <p>Selected Date : {selectedLunchOut}</p>
                  </Col>
               
               
                </Row>
  
                <Row gutter={[32, 48]}>
                  <Col span={12} >
                    {" "}
  
                    <label for="officeIn">Break In:</label>
                     <input
  
                        type="datetime-local"
                        className="datetime"
                        id="breakIn"
                        name="breakIn"
                      //  value={selectedBreakIn}
                        value={attendanceRecord?.breakIn ? formatFullDate(attendanceRecord?.breakIn) : selectedBreakIn}
                        onChange={handleBreakIn}
                    />
                       <p>Selected Date : {selectedBreakIn}</p>
                  </Col>
                  <Col span={12} >
                    {" "}
                    
                    <label for="breakOut">Break Out:</label>
                     <input
                        type="datetime-local"
                        className="datetime"
                        id="breakOut"
                        name="breakOut"
                     //   value={selectedBreakOut}
                        value={attendanceRecord?.breakOut ? formatFullDate(attendanceRecord?.breakOut) : selectedBreakOut}
                        onChange={handleBreakOut}
                    />
                       <p>Selected Date : {selectedBreakOut}</p>
                  </Col>
               
               
                </Row>
           
              <Form.Item>
                  <Button htmlType="submit"  style={{ backgroundColor:"#0b3661" }}>
                    Submit
                  </Button>
                  <Button type="primary" htmlType="button" style={{ backgroundColor:"#FF4D4F" }}
                  onClick={reloadPage}>
                    Cancel
                  </Button>
              </Form.Item>
            </Form>
          </div>
        </div>
      </div>
        </Modal>
      </div>
    );
}


