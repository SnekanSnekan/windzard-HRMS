"use client";
import { antdFieldValidation } from "../../helpers/validationHelpers";
import { Button, Form, message, Input } from "antd";
import axios from "axios";
import Link from "next/link";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { SetLoading } from "../../redux/loadersSlice";
import Loader from '../../components/Loader'
import Image from "next/image";

function Login() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [spinner, setSpinner]= useState()
  const onFinish = async (values) => {
    try {
      setSpinner(true)
     dispatch(SetLoading(true));
      const response = await axios.post("/api/users/login", values);
      message.success(response.data.message);
      router.push("/dashboard");
    } catch (error) {
      message.error(error.response.data.message || error.message);
    } finally {
      setSpinner(false)
      dispatch(SetLoading(false));
    }
  };

  return (
    // <div className="flex justify-center items-center h-screen">
    //   <div className="w-450 card p-5 card">
    //   {
    //     spinner&&<Loader/>}
    //     <Form layout="vertical" onFinish={onFinish}>
    //       <h1 className="text-xl uppercase">Test- Login</h1>

    //       <div className="divider"></div>

    //       <div className="flex flex-col gap-5">
    //         <Form.Item label="Email" name="email" rules={antdFieldValidation}>
    //           <input type="email" />
    //         </Form.Item>

    //         <Form.Item
    //           label="Password"
    //           name="password"
    //           rules={antdFieldValidation}
    //         >
    //           <Input.Password type="password" />
    //         </Form.Item>

    //         <Button type="primary" block htmlType="submit"  style={{ color :"white", background:"#213555" }}>
    //           Login
    //         </Button>

    //         {/* <Link href="/register">Don't have an account? Register</Link> */}
    //       </div>
    //     </Form>
    //   </div>
    // </div>



 <div className="bg-white dark:bg-gray-900">
  <div className="flex justify-center h-screen">
    <div
      className="hidden bg-cover lg:block lg:w-2/3"
    
      style={{ backgroundImage: "url('/assets/images/bg/windz (4).webp')" }}

      
    >
      <div className="flex items-center h-full px-20 bg-gray-900 bg-opacity-40">
        <div>
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
          Welcome to Windzard Technologies Private Limited
          </h2>
          <p className="max-w-xl mt-3 text-gray-300">
          "The Art of Software Development”
          </p>
        </div>
      </div>
    </div>
    <div className="flex items-center w-full max-w-md px-6 mx-auto lg:w-2/6">
      <div className="flex-1">
        <div className="text-center">
       
          <div className="flex justify-center mx-auto">
          <Image src="/assets/windzardtech.png" width={150} height={150} />
         
           
          </div>
        
          <h3 className="mt-3 text-gray-800">
         ERP
          </h3>
        </div>
        <div className="mt-8">
        <Form layout="vertical" onFinish={onFinish}>
            <div>
              <label
                htmlFor="email"
                className="block mb-2 text-sm text-gray-600"
              >
                Email Address
              </label>
              <Form.Item  name="email" rules={antdFieldValidation}>
              <input
                type="email"
             
                id="email"
                placeholder="example@example.com"
                className="block w-full px-4 py-2 mt-2 text-gray-700 placeholder-gray-400 bg-white border border-gray-200 rounded-lg dark:placeholder-gray-600 dark:bg-gray-900 dark:text-gray-300 dark:border-gray-700 focus:border-red-400 dark:focus:border-red-400 focus:ring-red-400 focus:outline-none focus:ring focus:ring-opacity-40"
              />
              </Form.Item>

            </div>
          
            <div className="mt-6">
              <div className="flex justify-between mb-2">
                <label
                  htmlFor="password"
                  className="text-sm text-gray-600 "
                >
                  Password
                </label>
              
              </div>

              <Form.Item  name="password" rules={antdFieldValidation} >
              <input
                type="password"
                name="password"
               
                placeholder="Your Password"
                className="block w-full px-4 py-2 mt-2 text-gray-700 placeholder-gray-400 bg-white border border-gray-200 rounded-lg dark:placeholder-gray-600 dark:bg-gray-900 dark:text-gray-300 dark:border-gray-700 focus:border-red-400 dark:focus:border-red-400 focus:ring-red-400 focus:outline-none focus:ring focus:ring-opacity-40"
              />
              </Form.Item>
            </div>
            <div className="mt-6">
              <button className="w-full px-4 py-2 tracking-wide text-white transition-colors duration-300 transform bg-red-500 rounded-lg hover:bg-red-400 focus:outline-none focus:bg-red-400 focus:ring focus:ring-red-300 focus:ring-opacity-50">
                Sign in
              </button>
            </div>
            </Form>
          {/* <p className="mt-6 text-sm text-center text-gray-400">
            Don't have an account yet?{" "}
            <a
              href="#"
              className="text-rose-600 focus:outline-none focus:underline hover:underline"
            >
              Sign up
            </a>
            .
          </p> */}
        </div>
      </div>
    </div>
  </div>
</div> 

  );
}

export default Login;
