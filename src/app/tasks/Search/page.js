"use client"
import React, { useState, useEffect } from "react";
import { Button, Divider, Modal, Table, message, Anchor, Popconfirm, Upload, Row, Col, AutoComplete, Input, Space, DatePicker   } from "antd";
import { SearchOutlined } from '@ant-design/icons';
import { getDateFormat, getDateMonthYearFormat, getMonthYearFormat, } from "../../../utils/helpers"
import axios from 'axios'
import moment from 'moment'


function Search({allTasks, users, allStatus,  setSearchEmail,searchEmail,  setSearchName, searchName,  setSearchPhone,searchPhone, setSelectedExperienceIn, setSearchSourcedFrom,searchSourcedFrom, handleReset, setSearchAssignedTo, searchAssignedTo, setSearchAssignedBy, searchAssignedBy, setSearchStatus, searchStatus, setSearchClients, searchClients, setSearchLocation, searchLocation, selectedExperienceIn, selectedCurrentOrganisation, setSelectedCreatedDate, setSelectedUpdatedDate, selectedCreatedDate, selectedUpdatedDate, setSelectedCurrentOrganisation, setSelectedCurrentCtc, selectedCurrentCtc, selectedCreatedDateRange, setSelectedCreatedDateRange, selectedUpdatedDateRange, setSelectedUpdatedDateRange}) {
  

  const [allCities, setAllCities] = useState([])
  const [allStates, setAllStates] = useState([])
  const [allClients, setAllClients] = useState([])
  const [allExperiences, setAllExperiences] = useState([])
  // const [allClients, setAllClients] = useState([])
  // const [allClients, setAllClients] = useState([])
  // const [allClients, setAllClients] = useState([])
  const { RangePicker } = DatePicker;



  const ctc=[
 {"name": "Nil",
 "value": "nil"},
  {"name": "Fresher"  ,
  "value": "fresher"},
  {"name": "1 lakh"   ,
  "value": "1"},
  {"name": "2 Lakhs"  ,
  "value": "2"},
  {"name": "3 Lakhs"  ,
  "value": "3"},
  {"name": "4 Lakhs"  ,
  "value": "4"},
  {"name": "5 Lakhs"  ,
  "value": "5"},
  {"name": "6 Lakhs"  ,
  "value": "6"},
  {"name": "7 Lakhs"  ,
  "value": "7"},
  {"name": "8 Lakhs"  ,
  "value": "8"},
  {"name": "9 Lakhs " ,
  "value": "9"},
  {"name": "10 Lakhs " ,
  "value": "10"},
  {"name": "11 Lakhs " ,
  "value": "11"},
  {"name": "12 Lakhs " ,
  "value": "12"},
  {"name": "13 Lakhs " ,
  "value": "13"},
  {"name": "14 Lakhs " ,
  "value": "14"},
  {"name": "15 Lakhs " ,
  "value": "15"},
  {"name": "16 Lakhs " ,
  "value": "16"},
  {"name": "17 Lakhs " ,
  "value": "17"},
  {"name": "18 Lakhs " ,
  "value": "18"},
  {"name": "19 Lakhs " ,
  "value": "19"},
  {"name": "20 Lakhs " ,
  "value": "20"},
  {"name": "21 Lakhs " ,
  "value": "21"},
  {"name": "22 Lakhs " ,
  "value": "22"},
  {"name": "23 Lakhs " ,
  "value": "23"},
  {"name": "24 Lakhs " ,
  "value": "24"},
  {"name": "25 Lakhs " ,
  "value": "25"},
  {"name": "26 Lakhs " ,
  "value": "26"},
  {"name": "27 Lakhs " ,
  "value": "27"},
  {"name": "28 Lakhs " ,
  "value": "28"},
  {"name": "29 Lakhs " ,
  "value": "29"},
  {"name": "30 Lakhs " ,
  "value": "30"},
  {"name": "30 Lakhs Plus" ,
  "value": "thirtyLakhsPlus"},
  ]


  const sourcedFrom =[

    {"name":"Nil"            , "value": "nil",},
    {"name":"Hirect"         , "value": "hirect" },
    {"name":"Quiker"         , "value": "quiker" },
    {"name":"Expertai"       , "value": "expertai" },
    {"name":"Nakuri"         , "value": "nakuri" },
    {"name":"Screenshot"     , "value": "screenshot" },
    {"name":"Direct Resumes" , "value": "direct_resumes" },
    {"name":"Referral"       , "value": "referral" },
    {"name":"Telegram"       , "value": "telegram" },
    {"name":"Social Media"   , "value": "social_media" },
    {"name":"Linkedin"       , "value": "linkedin" },
    {"name":"Phifer Database", "value":" phifer_database" },
    {"name":"Others"         , "value": "others" },

  ]



  
  useEffect(() => {
    // Fetch data for autocomplete options
    const fetchData = async () => {
      try {
        const [cities, states, clients, experiences] = await Promise.all([
          axios.get("/api/cities"),
          axios.get("/api/states"),
          axios.get("/api/clients"),
          axios.get("/api/experiences"),
        ]);

        setAllCities(cities.data.data);
        setAllStates(states.data.data);
        setAllClients(clients.data.data);
        setAllExperiences(experiences.data.data);
      } catch (err) {
        console.log(err);
        message.error(err.message);
      }
    };

    fetchData();
  }, []);

  const handleCreatedDateChange = (dates) => {
    if (dates) {
      const formattedDates = dates.map(date => date.format('DD-MM-YY'));
      setSelectedCreatedDateRange(dates);
      console.log('selectedCreatedDateRange:', formattedDates);
    } else {
      setSelectedCreatedDateRange([null, null]);
    }
  };

  const handleUpdatedDateChange = (dates) => {
    if (dates) {
      const formattedDates = dates.map(date => date.format('DD-MM-YY'));
      setSelectedUpdatedDateRange(dates);
      console.log('selectedUpdatedDateRange:', formattedDates);
    } else {
      setSelectedUpdatedDateRange([null, null]);
    }
  };


  return (
    <div>
     <Row> <h4>Filters:</h4></Row>

     <Row> 
     <Col span={4} className="mx-2">      
      <span> Created Date:</span> 
      <Input 
            type="date"
            value={selectedCreatedDate}
            onChange={(e)=>{{
              setSelectedCreatedDate((e.target.value))
              console.log('selectedCreatedDate:', (selectedCreatedDate))
              }}}
        />
            
      </Col>

    <Col span={4} className="mx-2">      
    <span> Updated Date:</span>  
                    <Input 
                          type="date"
                          value={selectedUpdatedDate}
                          onChange={(e)=>{{
                            setSelectedUpdatedDate((e.target.value))
                            console.log('selectedUpdatedDate:', moment(selectedUpdatedDate).format('YYYY-MM-DDTHH:mm:ss.SSSZ'))

                          
                            }}}
                      />
          
    </Col>
     </Row>

{/* 
     <Row>
      <Col span={8} className="mx-2">
        <span> Created Date:</span>
        <RangePicker
     
          value={selectedCreatedDateRange}
          onChange={handleCreatedDateChange}
          style={{ width: '100%' }}
          format="DD-MM-YY"

        />
      </Col>
      <Col span={8} className="mx-2">
        <span> Updated Date:</span>
        <RangePicker
      
          value={selectedUpdatedDateRange}
          onChange={handleUpdatedDateChange}
          style={{ width: '100%' }}
          format="DD-MM-YY"

        />
      </Col>

    </Row> */}


 <Row>




<Col span={4} className="mx-2">
      <label> Name: </label>

        <AutoComplete
        style={{width:'350px', margin:'0 8px 8px 0',}}
            placeholder='Ente your Month here'
            onSearch={(value)=>{
              setSearchName(value)
            }}

            onChange={(value)=>{
              setSearchName(value)

            }}

            value={searchName}
        
            options={allTasks?.filter((task) => task?.candidateName != "nil" && task?.candidateName != "NIL" && task?.candidateName != "Nil").map((task, index) => ({
              value: task.candidateName,
               width: 80,
               key: index,
            }))
            }

        filterOption={(inputValue, option) =>
            typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
        } />
  
  </Col>

  <Col span={4}className="mx-2">
        <label> Email: </label>
      <AutoComplete
        placeholder="Enter email to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
            setSearchEmail(value)
         
            
            }
            }

        
        onChange={(value) => setSearchEmail(value)}
        value={searchEmail}
        
       
        options={allTasks?.filter((task) => task?.candidateEmail != "nil" && task?.candidateEmail != "NIL" && task?.candidateEmail != "Nil").map((task, index) => ({
          value: task.candidateEmail,
           width: 80,
           key: index,
        }))
        }


       

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />

      
</Col>

  <Col span={4} className="mx-2">
        <label> Phone: </label>
      <AutoComplete
        placeholder="Enter phone to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
          setSearchPhone(value)
         
            
            }
            }

        
        onChange={(value) => setSearchPhone(value)}
        
        options={allTasks?.filter((task) => task?.candidatePhone != "nil" && task?.candidatePhone != "NIL" && task?.candidatePhone != "Nil").map((task, index) => ({
          value: task.candidatePhone,
           width: 80,
           key: index,
        }))
        }

        value={searchPhone}

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />

</Col>

  <Col span={4} className="mx-2">
        <label>Assigned By: </label>
      <AutoComplete
        placeholder="Enter assigned by to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
          setSearchAssignedBy(value)  
          }}

        onChange={(value) => setSearchAssignedBy(value)}
         
        options={users?.filter((user) => user?.userType === "employer" ).map((user, index) => ({
       // options={users?.map((user, index) => ({
          value: user?.email,

           width: 80,
           key: index,
        }))
        }

        value={searchAssignedBy}

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />
      
</Col>

  <Col span={4} className="mx-2">
        <label>Assigned To : </label>
      <AutoComplete
        placeholder="Enter assigned to to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{

          setSearchAssignedTo(value)
          
          }}

        
        onChange={(value) => setSearchAssignedTo(value)}
        value={searchAssignedTo}
        
        options={users?.filter((user) => user?.userType === "employee" && user?.activeStatus === "active").map((user, index) => ({
        //options={users?.map((user, index) => ({
          value: user?.email,
           width: 80,
           key: index,
        }))
        }

      filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />
</Col>

<Col span={4} className="mx-2">
      <label> Clients: </label>

      <AutoComplete
        style={{width:'350px', margin:'0 8px 8px 0',}}
            placeholder='Enterclient name to filter'
            onSearch={(value)=>{
              setSearchClients(value)
            }}

            onChange={(value)=>{
              setSearchClients(value)

            }}
            value={searchClients}

          options={allClients?.map((task, index) => ({

          value: task.clientName,
           width: 80,
           key: index,
        }))
        }

      
       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />
</Col>


<Col span={4} className="mx-2">
      <label> Location: </label>

      <AutoComplete
        style={{width:'350px', margin:'0 8px 8px 0',}}
            placeholder='Enter the location to filter'
            onSearch={(value)=>{
              setSearchLocation(value)
            }}

            onChange={(value)=>{
              setSearchLocation(value)

            }}
            value={searchLocation}

          options={allStates?.concat(allCities).map((item, index) => ({
            value: item.name,
            width: 80,
            key: index,
          }))}
      

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />
</Col>


<Col span={4} className="mx-2">
      <label> Status: </label>

      <AutoComplete
        style={{width:'350px', margin:'0 8px 8px 0',}}
            placeholder='Enter the status to filter'
            onSearch={(value)=>{
              setSearchStatus(value)
            }}

            onChange={(value)=>{
              setSearchStatus(value)

            }}

          options={allStatus?.map((status, index) => ({

          value: status.name?status.name: status,
           width: 80,
           key: status._id,
        }))
        }

        value={searchStatus}

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />
</Col>

<Col span={4} className="mx-2">
    <label> Sourced From: </label>
    <AutoComplete
        placeholder="Enter Sourced From name to filter"
        style={{ width: '350px', margin: '0 8px 8px 0' }}
        onSearch={(value) => setSearchSourcedFrom(value)}

        // Change to control the value in the input box after selection
        onSelect={(value) => {
            // Assuming `sourcedFrom` is an array of objects with properties `name` and `value`
            const selectedSource = sourcedFrom.find(source => source.name === value);
            if (selectedSource) {
                setSearchSourcedFrom(selectedSource.value); // Capture the 'value' of the selected item
            }
        }}

        options={sourcedFrom && sourcedFrom.map((source, index) => ({
            value: source.name,  // Display the 'name' in the dropdown options
            key: index,
        }))}

        value={searchSourcedFrom}

        filterOption={(inputValue, option) =>
            typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
        }
    />
</Col>

{/* <Col span={4} className="mx-2">
        <label> Experience In: </label>
      <AutoComplete
        placeholder="Enter Sourced Fron name to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
          setSelectedExperienceIn(value)
         
            
            }
            }

        
        onChange={(value) => {
          setSelectedExperienceIn(value)
          console.log("selectedExperienceIn:" , selectedExperienceIn)
          }}
        
        options={allExperiences.map((task, index) => ({
          value: task?.name,
           width: 80,
           key: index,
        }))
        }

        value={selectedExperienceIn}

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />

      

</Col> */}
{/* <Col span={4} className="mx-2">
  <label> Experience In: </label>
  <AutoComplete
    placeholder="Enter Experience name to filter"
    style={{ width: '350px', margin: '0 8px 8px 0' }}
    onSearch={(value) => setSelectedExperienceIn(value)}

    onSelect={(value, option) => {
      // Assuming the ID is stored in a custom attribute 'data-id' or the 'key' is used for the ID
      setSelectedExperienceIn(option.key);  // Capture the '_id' of the selected item
      console.log("Selected Experience ID:", option.key); // Logging the ID for verification
    }}

    options={allExperiences.map((experience, index) => ({
      value: experience.name, // What is shown in the dropdown
      key: experience._id,   // Unique key for React's list rendering, also used to capture the ID
    }))}

    value={selectedExperienceIn}

    filterOption={(inputValue, option) =>
      option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
    }
  />
</Col> */}
<Col span={4} className="mx-2">
  <label> Experience In: </label>
  <AutoComplete
    placeholder="Enter Experience name to filter"
    style={{ width: '350px', margin: '0 8px 8px 0' }}
    onSearch={(value) => setSelectedExperienceIn({ id: '', name: value })}

    onSelect={(value, option) => {
      // Capture both the ID and the name of the selected item
      setSelectedExperienceIn({ id: option.key, name: value });
      console.log("Selected Experience ID:", option.key); // Logging the ID for verification
    }}

    options={allExperiences.map((experience, index) => ({
      value: experience.name, // What is shown in the dropdown
      key: experience._id,   // Unique key for React's list rendering, also used to capture the ID
    }))}

    value={selectedExperienceIn?.name} // Show the name in the input

    filterOption={(inputValue, option) =>
      option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
    }
  />
</Col>


<Col span={4} className="mx-2">
        <label>Current Organisation: </label>
      <AutoComplete
        placeholder="Enter Sourced Fron name to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
          setSelectedCurrentOrganisation(value)
         
            
            }
            }

        
        onChange={(value) => setSelectedCurrentOrganisation(value)}
        
        options={allTasks?.filter((task) => task?.CurrentOrganisation != "nil" && task?.CurrentOrganisation != "NIL" && task?.CurrentOrganisation != "Nil").map((task, index) => ({
          value: task.CurrentOrganisation,
           width: 80,
           key: index,
        }))
        }

        value={selectedCurrentOrganisation}

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />

      
</Col>

<Col span={4} className="mx-2">
        <label> Current CTC: </label>
      <AutoComplete
        placeholder="Enter CTC to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
          setSelectedCurrentCtc(value)
           }}

        
        onChange={(value) => setSelectedCurrentCtc(value)}
        
        options={ctc.map((task, index) => ({
          value: task.value,
           width: 80,
           key: index,
        }))
        }

        value={selectedCurrentCtc}

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.name?.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
      
    } />

      
</Col>

{/* <Col span={4} className="mx-2">
        <label>Created Date: </label>
      <AutoComplete
        placeholder="Enter Sourced Fron name to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
          setSelectedCreatedDate(value)
         
            
            }
            }

        
        onChange={(value) => setSelectedCreatedDate(value)}
        
        options={allTasks?.filter((task) => task?.createdAt != "nil" && task?.createdAt != "NIL" && task?.createdAt != "Nil").map((task, index) => ({
          value: getDateMonthYearFormat(task.createdAt),
           width: 80,
           key: index,
        }))
        }

        value={selectedCreatedDate}

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />

      
</Col>




<Col span={4} className="mx-2">
        <label>Updated Date: </label>
      <AutoComplete
        placeholder="Enter Sourced Fron name to filter"
        style={{width:'350px', margin:'0 8px 8px 0',}}
        onSearch={(value) =>{
          setSelectedUpdatedDate(value)
         
            
            }
            }

        
        onChange={(value) => setSelectedUpdatedDate(value)}
        
        options={allTasks?.filter((task) => task?.updatedAt != "nil" && task?.updatedAt != "NIL" && task?.updatedAt != "Nil").map((task, index) => ({
          value: getDateMonthYearFormat(task.updatedAt),
           width: 80,
           key: index,
        }))
        }

        value={selectedUpdatedDate}

       filterOption={(inputValue, option) =>
        typeof option.value === 'string' ? option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1 : false
    } />

      
</Col>
 */}








<Col span={4} className="mx-2">

<Button  style={{width:'350px', margin : '15px 8px 20px 0px',}}  onClick={handleReset}>Reset</Button>
</Col>
</Row>
    </div>
  )
}

export default Search