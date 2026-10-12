"use client"
import React, { useEffect, useState } from 'react'
import {Table, Button, Popconfirm, message, Input} from "antd"
import ClientForm from "../../components/ClientForm"
import axios from 'axios';
import { useDispatch, useSelector } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loaders'
import { Cagliostro } from 'next/font/google';
import { useQuery, useQueryClient} from '@tanstack/react-query'


export default function Clients() {
    const [showForm, setShowForm] = useState(false);
    // const [allClients, setAllClients] = useState();
    const [clientRecord, setClientRecord] = useState();
    const [searchText, setSearchText] = useState('');
    const dispatch = useDispatch()
  const { loading } = useSelector((state) => state.loaders);




  const {data, isLoading, isError, error} =useQuery({

    queryKey:["allClients"],
    queryFn: ()=>{
    return axios.get('/api/clients')
   

    }

  })

  console.log("From allClients:", data?.data?.data);


 


    
        // const getAllClients = async () => {
        //   try {
        //     dispatch(SetLoading(true));
        //     const response = await axios.get("/api/clients");
        //     setAllClients(response.data.data);
        //     message.info("Clients List Refreshed");
        //   } catch (error) {
        //     console.log(error);
        //     message.error(error.message);
        //   } finally {
        //     dispatch(SetLoading(false));
        //   }
        // };
  
        // useEffect(() => {
          

        //   getAllClients();

        //   console.log(clientRecord);
        // }, [clientRecord]);  // The empty array means this useEffect will only run once after the initial render
    
    
        const handleDelete= async(recordId)=>{
    
          try {
          
           const response= await axios.delete(`/api/clients/${recordId}`)
              .then((response) => {
                dispatch(SetLoading(true));
                setShowForm(false);
                message.success(response.data.message);
                getAllClients()
    
              })
              .catch((err) => {
                dispatch(SetLoading(false));
                console.log(err)
                message.error(err);
              })
              .finally(()=>{
                dispatch(SetLoading(false));
              })
            
          } catch (error) {
            dispatch(SetLoading(false));
            console.log(error);
          }
          
        
    
      
      }
    
   
    
    const columns = [
          {
            title: 'S.No',
            render: (text, record, index) => index + 1,
           
         },
         {
          title: "Company Name",
          dataIndex: "clientName", 
          key: 'clientName',
          filteredValue: [searchText],
          onFilter: (value, record)=>{
            return String(record.clientName).toLowerCase().includes(value.toLowerCase())  ||
             String(record.clientIndustry).toLowerCase().includes(value.toLowerCase()) 

          },
      
          defaultSortOrder: 'descend',
          // sorter: (a, b) => a.clientName - b.clientName,   // this method is for numbers

          sorter: (a, b) => a.clientName.localeCompare(b.clientName),  // this tis to sort string
  
       
         }, 
         {
          title: "Industry",
          dataIndex: "clientIndustry", 
          key: 'clientIndustry',
          sorter: (a, b) => a.clientIndustry.localeCompare(b.clientIndustry), 
          
         },
         {
          title: "Email",
          dataIndex: "email", 
          key: 'clientName',
          filteredValue: [searchText],
          onFilter: (value, record)=>{
            return String(record.clientName).toLowerCase().includes(value.toLowerCase())  ||
             String(record.clientIndustry).toLowerCase().includes(value.toLowerCase()) 

          },
      
          defaultSortOrder: 'descend',
          // sorter: (a, b) => a.clientName - b.clientName,   // this method is for numbers

          sorter: (a, b) => a.clientName.localeCompare(b.clientName),  // this tis to sort string
  
       
         },
         {
          title: "Mobile",
          dataIndex: "mobile", 
          key: 'clientName',
          filteredValue: [searchText],
          onFilter: (value, record)=>{
            return String(record.clientName).toLowerCase().includes(value.toLowerCase())  ||
             String(record.clientIndustry).toLowerCase().includes(value.toLowerCase()) 

          },
      
          defaultSortOrder: 'descend',
          // sorter: (a, b) => a.clientName - b.clientName,   // this method is for numbers

          sorter: (a, b) => a.clientName.localeCompare(b.clientName),  // this tis to sort string
  
       
         },
         {
          title: "Address",
          dataIndex: "address1", 
          key: 'address1',
          filteredValue: [searchText],
          onFilter: (value, record)=>{
            return String(record.clientName).toLowerCase().includes(value.toLowerCase())  ||
             String(record.clientIndustry).toLowerCase().includes(value.toLowerCase()) 

          },
      
          defaultSortOrder: 'descend',
          // sorter: (a, b) => a.clientName - b.clientName,   // this method is for numbers

          sorter: (a, b) => a.clientName.localeCompare(b.clientName),  // this tis to sort string
  
       
         },
         {
          title: "Location",
          dataIndex: ['city', 'name'], 
          key: 'name',
          filteredValue: [searchText],
          onFilter: (value, record)=>{
            return String(record.clientName).toLowerCase().includes(value.toLowerCase())  ||
             String(record.clientIndustry).toLowerCase().includes(value.toLowerCase()) 

          },
      
          defaultSortOrder: 'descend',
          // sorter: (a, b) => a.clientName - b.clientName,   // this method is for numbers

          sorter: (a, b) => a.clientName.localeCompare(b.clientName),  // this tis to sort string
  
       
         },

       
         {
          title: 'Action', 
          key: 'operation',
          fixed: 'right',
          width: 150,
          //q: what is wrong with this code
    
          render: (text, record) =>{
            return (
              <div className="flex gap-4">
    
                <Button 
                className="ri-pencil-line" 
                 onClick={()=>{
                  setClientRecord(record)
                  setShowForm(true)
                  console.log("userRecord", clientRecord);
                  }} 

                
                   ></Button>
    
          <Popconfirm
              title="Are you sure you want to delete this record?"
              onConfirm={() => handleDelete(record._id)}
              okText="Yes"
              cancelText="No"
            >
              <Button type='primary' danger className="ri-delete-bin-line" >
                  
              </Button>
            </Popconfirm>
              </div>
            );
          },
        },
        ]
    
      return (
    
        <div>
         {loading&&<Loader/>}
            <div className="flex justify-end mb-5">
              <Button
                type="default"
                onClick={() => setShowForm(true)}
            
              >
                Add Client
              </Button>
            </div>
            <Input.Search
             placeholder='Ente your text here'
             onSearch={(value)=>{
              setSearchText(value)
             }}

             onChange={(e)=>{
              setSearchText(e.target.value)

             }}

            />

          
    
            
            <div className="table-container" >
          
                {data &&<Table 
                columns={columns}
               // loading={loading}
                dataSource={data?.data?.data}
                pagination={{
                  pageSize:25
                }}
                scroll={{
                y: 1200,
                }}/> 
             }
    
            </div>
      
          
        <ClientForm
           showForm={showForm}
           setShowForm = {setShowForm}
           reloadData={()=>getAllClients()}
           clientRecord= {clientRecord}
        />
        </div>
      )
}
