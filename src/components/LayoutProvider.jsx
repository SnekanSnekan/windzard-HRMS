"use client";
import React, { useEffect, useState } from "react";
import { ConfigProvider, message } from "antd";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { SetCurrentUser } from "../redux/usersSlice";
import { SetLoading } from "../redux/loadersSlice";
import axios from "axios";
import Link from "next/link";
import Image from "next/image";
import TanstackProvider from '@/components/TanstackProvider';
import { demoUser, isDemoMode } from "../lib/demo";
import { isModernRoute } from "../ui/layout/modern-routes";

import {  Layout } from 'antd';

const { Header, Content, Footer, Sider } = Layout;
import {
  AppstoreOutlined,
  CalendarOutlined,
  LinkOutlined,
  SettingOutlined,
  LogoutOutlined
} from '@ant-design/icons';
import { Divider, Menu, Switch } from 'antd';
function getItem(label, key, icon, children) {
  return {
    key,
    icon,
    children,
    label,
  };
}



function LayoutProvider({ children }) {
  const { currentUser } = useSelector((state) => state.users);
  const { loading } = useSelector((state) => state.loaders);
  const dispatch = useDispatch();
  const router = useRouter();
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
  const [mode, setMode] = useState('inline');
  const [theme, setTheme] = useState('light');
  const changeMode = (value) => {
    setMode(value ? 'vertical' : 'inline');
  };
  const changeTheme = (value) => {
    setTheme(value ? 'dark' : 'light');
  };


  const onLogout = async () => {
    try {
      dispatch(SetLoading(true));
      await axios.post("/api/users/logout");
      message.success("Logged out successfully");
      dispatch(SetCurrentUser(null));
      router.push("/login");
    } catch (error) {
      message.error(error.response.data.message || "Something went wrong");
    } finally {
      dispatch(SetLoading(false));
    }
  };

  const pathname = usePathname();


  const getCurrentUser = async () => {
    try {
      dispatch(SetLoading(true));
      const response = await axios.get("/api/users/currentuser");
      const isEmployer = response.data.data.userType === "employer";

  
      dispatch(SetCurrentUser(response.data.data));
    } catch (error) {
      // router.push("/login");
      // message.error("Please clear your cookies and try again");
      await axios.post("/api/users/logout");
      message.success("Please Login Again");
      dispatch(SetCurrentUser(null));
      router.push("/login");
     
    } finally {
      dispatch(SetLoading(false));
    
    }
  }
  
 
  useEffect(() => {
    // Demo mode (src/lib/demo.js): sign in as the demo user, never show the login page
    if (isDemoMode) {
      if (!currentUser) dispatch(SetCurrentUser(demoUser));
      if (pathname === "/login" || pathname === "/register") router.replace("/dashboard");
      return;
    }
    // "/" is the public marketing page: no session needed
    if (pathname !== "/" && pathname !== "/login" && pathname !== "/register" && !currentUser) {
      getCurrentUser();
    }
  }, [pathname, currentUser]);



  const admin_items = [
   
    getItem('Home', '1', <Link href="/dashboard" ><CalendarOutlined  /></Link> ),
   
    getItem('Users', '2', <Link href="/allusers" ><CalendarOutlined /></Link>),
   
    getItem('Attendance', '16', <Link href="/attendance"><CalendarOutlined /></Link>),


    getItem('Clients', 'sub8', <SettingOutlined />, [
      getItem('Clients', '4', <Link href="/clients"/>),
    
    
    ]),
    getItem('Status', 'sub9', <SettingOutlined />, [
      getItem('Status', '5', <Link href="/status"/>),
    
    
    ]),
  
    getItem('Departments', 'sub11', <SettingOutlined />, [
      getItem('Departments', '8',<Link href="/departments"/>),
    
    ]),

    getItem('Designations', 'sub12', <SettingOutlined />, [
      getItem('Designations', '23',<Link href="/designations"/>),
    
    ]),
    getItem('Sale Tasks', 'sub10', <SettingOutlined />, [
      getItem('Sales Tasks', '21', <Link href="/sales-tasks"/>),
      getItem('Sales Status', '22', <Link href="/sales-tasks/status"/>),
    
    ]),
   
    getItem('Tasks', 'sub1', <AppstoreOutlined />, [
      getItem('All Tasks', '3', <Link href="/tasks"/>),
    
     
    
      getItem('Experiences', '19', <Link href="/experiences"/>),
    ]),
  
  
    getItem('Events', 'sub2', <SettingOutlined />, [
      getItem('All Events ', '7',<Link href="/events"/>),
     
    
    ]),

    getItem('Notices', 'sub6', <SettingOutlined />, [
      getItem('All Notices ', '20',<Link href="/notices"/>),
    
    
    ]),
    getItem('Locations', 'sub5', <SettingOutlined />, [
      getItem('States ', '17',<Link href="/states"/>),
      getItem('Cities', '18',<Link href="/cities"/>),
    
    ]),
   
    getItem('Payslips', 'sub3', <SettingOutlined />, [
      getItem('All payslips ', '9', <Link href="/payslips"/>),
      getItem('Requests', '10', <Link href="/payslip-requests"/>),
     
    ]),
   
    // getItem('Internships', 'sub4', <SettingOutlined />, [
    // //  getItem('Joining ', '11',<Link href="/internships-joining"/>),
    //   getItem('Completion', '12', <Link href="/internships"/>),
     
    // ]),

    getItem('Internships', '12',  <Link href="/internships"><CalendarOutlined /></Link> ),
   
   
    getItem('Holidays', '13',  <Link href="/holidays"><CalendarOutlined /></Link> ),


    getItem('Leave Requests', '14',  <Link href="/leave-requests"><CalendarOutlined /></Link> ),


    getItem('Employee Letters', '15',  <Link href="/employee-letters"><CalendarOutlined /></Link> ),
 
    getItem(
      <a href="#"  onClick={onLogout} >
        Logout
      </a>,
      'link',
      <LogoutOutlined />,
    ),
  ];


  const employee_items = [
    getItem('Home', '1', <Link href="/dashboard"><CalendarOutlined /></Link> ),
    getItem('Tasks', '2',  <Link href="/tasks"><CalendarOutlined /></Link> ),
    getItem('Leave Request', '3',  <Link href="/leave-requests"><CalendarOutlined /></Link> ),
    getItem('Payslip Request', '4',  <Link href="/payslip-requests"><CalendarOutlined /></Link> ),
   
    getItem(
      <a href="#"  onClick={onLogout} >
        Logout
      </a>,
      'link',
      <LinkOutlined />,
    ),
  ];
  
  const isAdmin = currentUser?.userType === "employer";

  return (
    <html lang="en">
      <head>
        <link
          href="https://cdn.jsdelivr.net/npm/remixicon@3.2.0/fonts/remixicon.css"
          rel="stylesheet"
        />
      </head>
      <body>
      <TanstackProvider>
        <ConfigProvider
          theme={{
            token: {
              color: '#e6494c',
              // other properties...
            },
          }}
        >
        

          {/* if route is login or register , dont show layout */}

          {pathname === "/login" || pathname === "/register" ? (
            <div>{children}</div>
          ) : pathname === "/" ? (
            // Public marketing page (src/features/marketing)
            children
          ) : isModernRoute(pathname) ? (
            // Rebuilt screens: shell comes from src/app/(app)/layout.tsx
            currentUser && children
          ) : (
            currentUser && (
           
              <div className="layout-parent">
             
             
              <Layout style={{ minHeight: '100vh', backgroundColor:"white" }}>
              <div style={{ padding: '10px', textAlign: 'center' }}>
                  <Image src="/uploads/windzardtech.png" alt="logo" width={130} height={80} />
                </div>
     
        <div className="demo-logo-vertical" />
        <Menu
              
              style={{
                width: 230,
                height: '100%',
              }}
              defaultSelectedKeys={['1']}
              defaultOpenKeys={['sub1']}
              mode={mode}
              theme={theme}
              items={isAdmin ? admin_items : employee_items}
            />
  
   </Layout>
           
             
                <div className="body">{children}</div>
              </div>

              
            )
          )}
        </ConfigProvider>
        </TanstackProvider>
      </body>
    </html>
  );
}

export default LayoutProvider;
