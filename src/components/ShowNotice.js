import React, { useEffect, useState } from 'react'
import {  message, Button, Collapse, Divider, Avatar } from 'antd';
import axios from 'axios'
import Link from 'next/link';
import Loader from './Loader'
import { useDispatch, useSelector } from 'react-redux';
import { SetLoading } from "../redux/loadersSlice";



function ShowNotice({allNotices}) {
   // const [allNotices, setAllNotices] = useState();
    const { loading } = useSelector((state) => state.loaders);
    const dispatch = useDispatch();
    const { currentUser } = useSelector((state) => state.users);
    const isAdmin= currentUser?.userType==="employer"

      
  
      useEffect( ()=>{
     
  
      }, [])
  
  return (

    <div class="min-h-60 flex flex-col bg-white border shadow-sm rounded-xl mb-3">
    <div class="flex flex-auto flex-row  items-center p-4 md:p-5 mb-3">
      <div class="flex justify-center mb-3">
    <div>
     {loading&&<Loader/>}
  
    
    { allNotices?.length>0 &&<h3> LATEST OPENINGS LIST </h3>}

    {allNotices && allNotices.map((notice)=>(
     

      <Collapse accordion >
      <Collapse.Panel  
       header={notice.name}
        key={notice._id}
        >

       
<Divider orientation="left" orientationMargin="0">  <h5 className="my-2 text-center ">Details :-</h5></Divider> 
              <p>{notice.reason}</p>
        
<Divider orientation="left" orientationMargin="0">  <h5 className="my-2 text-center ">Description :-</h5></Divider> 
              <p>{notice.description}</p>


        { notice.files?.length >0 && (<div>
              
              <Divider orientation="left" orientationMargin="0">  <h5 className="my-2 text-center ">Attachments :-</h5></Divider> 
             
                      {notice.files.map((file)=>(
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
    <br />
 { isAdmin && allNotices?.length >0 &&(<Button><Link  href="/notices">View All Notices</Link> </Button>)}

 
  </div>
  </div>
  </div>
  </div>
  )
}

export default ShowNotice