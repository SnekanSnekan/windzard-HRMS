"use Client"
import React, { useState } from 'react'
import { useQuery, useQueryClient} from '@tanstack/react-query'
import axios from 'axios';
import { useSelector } from 'react-redux';


function TaskCountForEmps() {



  const { currentUser } = useSelector((state) => state.users);
  const taskId = currentUser._id;
     const isAdmin = currentUser?.userType === "employer";

  const {data, isLoading, isError, error} =useQuery({

    queryKey:["tasks"],
    queryFn: ()=>{

      if(isAdmin){
        return axios.get(`/api/tasks/taskStats`)

      }
      else{

         return axios.get(`/api/tasks/taskStats/${taskId}`)

      }
 
  
    },
    //staleTime:30000,                         //feteched after 30SEC until then show the  cached version
   // refetchInterval:  60000 ,                   //pool (refetch) data in regular interval in this example every 60 Sec
    //refetchIntervalInBackground :  60000,       //pool (refetch) data in regular interval in background even the user is switched to another tab in this example every 60 Sec


  })


 
    const allTasks= data?.data?.data


  
  const columns=[
    {
      title: 'S.No',
      dataIndex: 'sno',
      key: 'sno',
      render: (text, record, index) => index + 1,
    },
    {
      title: 'Task Status',
      dataIndex: 'taskStatus',
      key: 'taskStatus',
    },
    {
      title: 'Count',
      dataIndex: 'count',
      key: 'count',
    },
  ]

  
  return (

    <div>
    { !allTasks?.length>0 && 
    
      <div class="min-h-60 flex flex-col bg-white border shadow-sm rounded-xl  mb-[50px]">
  <div class="flex flex-auto flex-col justify-center items-center p-4 md:p-5">
    <div class="flex justify-center">
     <div role="status"  >
    <svg aria-hidden="true" class="inline w-8 h-8 text-gray-200 animate-spin dark:text-gray-600 fill-red-600" viewBox="0 0 100 101" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M100 50.5908C100 78.2051 77.6142 100.591 50 100.591C22.3858 100.591 0 78.2051 0 50.5908C0 22.9766 22.3858 0.59082 50 0.59082C77.6142 0.59082 100 22.9766 100 50.5908ZM9.08144 50.5908C9.08144 73.1895 27.4013 91.5094 50 91.5094C72.5987 91.5094 90.9186 73.1895 90.9186 50.5908C90.9186 27.9921 72.5987 9.67226 50 9.67226C27.4013 9.67226 9.08144 27.9921 9.08144 50.5908Z" fill="currentColor"/>
        <path d="M93.9676 39.0409C96.393 38.4038 97.8624 35.9116 97.0079 33.5539C95.2932 28.8227 92.871 24.3692 89.8167 20.348C85.8452 15.1192 80.8826 10.7238 75.2124 7.41289C69.5422 4.10194 63.2754 1.94025 56.7698 1.05124C51.7666 0.367541 46.6976 0.446843 41.7345 1.27873C39.2613 1.69328 37.813 4.19778 38.4501 6.62326C39.0873 9.04874 41.5694 10.4717 44.0505 10.1071C47.8511 9.54855 51.7191 9.52689 55.5402 10.0491C60.8642 10.7766 65.9928 12.5457 70.6331 15.2552C75.2735 17.9648 79.3347 21.5619 82.5849 25.841C84.9175 28.9121 86.7997 32.2913 88.1811 35.8758C89.083 38.2158 91.5421 39.6781 93.9676 39.0409Z" fill="currentFill"/>
    </svg>
    <span class="sr-only">Loading...</span>
</div>
    </div>
  </div>
</div>
}
   
{allTasks&&

  <div class="min-h-60 flex flex-col bg-white border shadow-sm rounded-xl mb-[50px]">
  <div class="flex flex-auto flex-col ">
    <div >
    <div  className='flex items-center justify-center pb-[10px]'>
    <h3 className='mt-10' >Work Status Report</h3>
    </div>


      <div  className='mb-10' style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-evently'  }}>
         
      <div className="w-48 text-sm font-medium text-gray-900  dark:text-white ml-24">
        <div className="w-48 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white ">
        <a
          href="#"
          aria-current="true"
          className="block w-full px-4 py-2 text-white bg-[#ee1e25] border-b border-gray-200 rounded-t-lg cursor-pointer dark:bg-gray-800 dark:border-gray-600"
        >
           1.
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Total tasks  ({allTasks && allTasks?.length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Pending ({allTasks && allTasks?.filter(task => task.taskStatus === "pending").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Call Unanswered ({allTasks && allTasks?.filter(task => task.taskStatus === "Call Unanswered ").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Call Back Later ({allTasks && allTasks?.filter(task => task.taskStatus === "Call Back Later").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          No Response ({allTasks && allTasks?.filter(task => task.taskStatus === "No Response").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Followup ({allTasks && allTasks?.filter(task => task.taskStatus === "Followup").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       No Openings In The Location ({allTasks && allTasks?.filter(task => task.taskStatus === "No Openings In The Location").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
    Number Incorrect Or Not In Use
 ({allTasks && allTasks?.filter(task => task.taskStatus === "Number Incorrect Or Not In Use").length})
        </a>
     
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
      2nd Followup
({allTasks && allTasks?.filter(task => task.taskStatus === "2nd Followup").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
      3rd And Final Followup
({allTasks && allTasks?.filter(task => task.taskStatus === "3rd And Final Followup").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Joined Organisation ({allTasks && allTasks?.filter(task => task.taskStatus === "Joined Organisation").length})
        </a>
      
      </div>
        </div>
        <div className="w-48 text-sm font-medium text-gray-900  dark:text-white ml-24">
        <div className="w-48 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white">
        <a
          href="#"
          aria-current="true"
          className="block w-full px-4 py-2 text-white bg-red-600 border-b border-gray-200 rounded-t-lg cursor-pointer dark:bg-gray-800 dark:border-gray-600"
        >
          2.
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Switched Off ({allTasks && allTasks?.filter(task => task.taskStatus === "Switched Off").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Not Interested ({allTasks && allTasks?.filter(task => task.taskStatus === "Not Interested ").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Expecting High Package ({allTasks && allTasks?.filter(task => task.taskStatus === "Expecting High Package").length})
        </a>
      
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Age Limit Exceeded ({allTasks && allTasks?.filter(task => task.taskStatus === "Age Limit Exceeded").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Looking For Higher Role ({allTasks && allTasks?.filter(task => task.taskStatus === "Looking For Higher Role").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
    Already Working
 ({allTasks && allTasks?.filter(task => task.taskStatus === "Already Working").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
    Interview Rescheduled
 ({allTasks && allTasks?.filter(task => task.taskStatus === "Interview Rescheduled").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
    Assessment Link Shared
 ({allTasks && allTasks?.filter(task => task.taskStatus === "Assessment Link Shared").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
    Assessment Completed
 ({allTasks && allTasks?.filter(task => task.taskStatus === "Assessment Completed").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Profile Not Suitable for the Job Role ({allTasks && allTasks?.filter(task => task.taskStatus === "Profile Not Suitable for the Job Role").length})
        </a>
      
      </div>
        </div>
        <div className="w-48 text-sm font-medium text-gray-900  dark:text-white ml-24">
        <div className="w-48 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white">
        <a
          href="#"
          aria-current="true"
          className="block w-full px-4 py-2 text-white bg-red-600 border-b border-gray-200 rounded-t-lg cursor-pointer dark:bg-gray-800 dark:border-gray-600"
        >
         3.
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Interview Scheduled ({allTasks && allTasks?.filter(task => task.taskStatus === "Interview Scheduled").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Interview Needs To Be Scheduled ({allTasks && allTasks?.filter(task => task.taskStatus === "Interview Needs To Be Scheduled ").length})
        </a>
       
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Interview Feedback Pending ({allTasks && allTasks?.filter(task => task.taskStatus === "Interview Feedback Pending").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Interview Not Attended ({allTasks && allTasks?.filter(task => task.taskStatus === "Interview Not Attended").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Assessment Not Cleared ({allTasks && allTasks?.filter(task => task.taskStatus === "Assessment Not Cleared").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Assessment Status Pending ({allTasks && allTasks?.filter(task => task.taskStatus === "Assessment Status Pending").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Assessment Not Completed ({allTasks && allTasks?.filter(task => task.taskStatus === "Assessment Not Completed").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Assessment Cleared ({allTasks && allTasks?.filter(task => task.taskStatus === "Assessment Cleared").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Document Requested ({allTasks && allTasks?.filter(task => task.taskStatus === "Document Requested").length})
        </a>

        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Interview Not Scheduleds ({allTasks && allTasks?.filter(task => task.taskStatus === "Interview Not Scheduleds").length})
        </a>
       
      
      </div>
        </div>
        <div className="w-48 text-sm font-medium text-gray-900  dark:text-white ml-24">
        <div className="w-48 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white">
        <a
          href="#"
          aria-current="true"
          className="block w-full px-4 py-2 text-white bg-red-600 border-b border-gray-200 rounded-t-lg cursor-pointer dark:bg-gray-800 dark:border-gray-600"
        >
         4.
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Interested in Office Work	({allTasks && allTasks?.filter(task => task.taskStatus === "Interested in Office Work").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Not Interested in Insurance ({allTasks && allTasks?.filter(task => task.taskStatus === "Not Interested in Insurance ").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          JFM ({allTasks && allTasks?.filter(task => task.taskStatus === "JFM").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Profile Duplication ({allTasks && allTasks?.filter(task => task.taskStatus === "Profile Duplication").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
         Resume Requested ({allTasks && allTasks?.filter(task => task.taskStatus === "Resume Requested").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       No Stability in Job ({allTasks && allTasks?.filter(task => task.taskStatus === "No Stability in Job").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Document Shared ({allTasks && allTasks?.filter(task => task.taskStatus === "Document Shared").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Offer Released ({allTasks && allTasks?.filter(task => task.taskStatus === "Offer Released").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Salary Discussion Pending ({allTasks && allTasks?.filter(task => task.taskStatus === "Salary Discussion Pending").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Offer Pending ({allTasks && allTasks?.filter(task => task.taskStatus === "Offer Pending").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Resume Not Clear / Resume Non Readable ({allTasks && allTasks?.filter(task => task.taskStatus === "Resume Not Clear / Resume Non Readable").length})
        </a>
        
      
      </div>
        </div>
        <div className="w-48 text-sm font-medium text-gray-900  dark:text-white ml-24">
        <div className="w-48 text-sm font-medium text-gray-900 bg-white border border-gray-200 rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white">
        <a
          href="#"
          aria-current="true"
          className="block w-full px-4 py-2 text-white bg-red-600 border-b border-gray-200 rounded-t-lg cursor-pointer dark:bg-gray-800 dark:border-gray-600"
        >
         5.
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Pursuing ({allTasks && allTasks?.filter(task => task.taskStatus === "Pursuing").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Lack of Graduation ({allTasks && allTasks?.filter(task => task.taskStatus === "Lack of Graduation ").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
          Did Not Join the Organization ({allTasks && allTasks?.filter(task => task.taskStatus === "Did Not Join the Organization").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Selected ({allTasks && allTasks?.filter(task => task.taskStatus === "Selected").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Rejected ({allTasks && allTasks?.filter(task => task.taskStatus === "Rejected").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Abscond ({allTasks && allTasks?.filter(task => task.taskStatus === "Abscond").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Employee Code Pending ({allTasks && allTasks?.filter(task => task.taskStatus === "Employee Code Pending").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Onboarding Processing ({allTasks && allTasks?.filter(task => task.taskStatus === "Onboarding Processing").length})
        </a>
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Onboarding Completed ({allTasks && allTasks?.filter(task => task.taskStatus === "Onboarding Completed").length})
        </a>
        
       
        <a
          href="#"
          className="block w-full px-4 py-2 text-black  border-b border-gray-200 cursor-pointer hover:bg-gray-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:text-blue-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:text-white dark:focus:ring-gray-500 dark:focus:text-white"
        >
       Scheduled For Different Company ({allTasks && allTasks?.filter(task => task.taskStatus === "Scheduled For Different Company").length})
        </a>
     
        
       
       
      
      </div>
        </div>
    
      </div>
      </div>
      </div>
      </div>}

    

      
     
    </div>
 

    
  )
}

export default TaskCountForEmps