import React, { useEffect, useState } from 'react'
import {  message, Button, Collapse, Divider, Avatar } from 'antd';
import axios from 'axios'
import Link from 'next/link';
import Loader from './Loader'
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../redux/loadersSlice";


function ShowEvent({allEvents}) {
   // const [allEvents, setAllEvents] = useState();
    const { loading } = useSelector((state) => state.loaders);
    const dispatch = useDispatch();
    const { currentUser } = useSelector((state) => state.users);
    const isAdmin= currentUser?.userType==="employer"

      
  
  
  return (

<div>
{loading&&<Loader/>}
{ allEvents?.length >0 && <h3>Upcoming  Events </h3>}
  
    {allEvents&& allEvents.map((event)=>(
      
     

    <Collapse accordion >
   
    <Collapse.Panel  
     header={event.name}
      key={event._id}
      >
        <Divider orientation="left" orientationMargin="0">  <h5 className="my-2 text-center ">Details :-</h5></Divider> 
              <p>{event.reason}</p>
        
        <Divider orientation="left" orientationMargin="0">  <h5 className="my-2 text-center ">Description :-</h5></Divider> 
              <p>{event.description}</p>

              { event.files?.length >0 && (<div>
              
                  <Divider orientation="left" orientationMargin="0">  <h5 className="my-2 text-center ">Attachments :-</h5></Divider> 
                 
                          {event.files.map((file)=>(
                            <a  href={file} target="_blank" rel="noopener noreferrer" download >

                            <Avatar.Group>
                    <a href={file} target="_blank" rel="noopener noreferrer" download >
                    <Avatar
                    src="/uploads/005-file.png" />
                      
                    </a>
                  
                    
                  </Avatar.Group>
                          
                            </a>

                          ))}
                          </div>)}
              
    </Collapse.Panel>
  


    </Collapse>
    
     
 
  ))}
  <br />
  
  {isAdmin && allEvents?.length >0  &&(<Button><Link  href="/notices" Style={{fontColor:"white"}}>View All Events</Link> </Button>)}

</div>
  )
}

export default ShowEvent