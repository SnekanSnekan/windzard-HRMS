"use client"
import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, Button, message, Select, Row, Col, Divider, InputNumber } from 'antd';

export default function SalaryForm({payslipRecord, showForm, setShowForm}) {
  return (
    <div>
    <Modal
      title={payslipRecord ? 'Update Payslip' : 'Create Payslip'}
      visible={showForm} // The prop name should be "visible", not "open"
      onCancel={() => {
        setShowForm(false);
      }}
      width={1200}
      footer={null}
    >
        <div className="grid grid-cols-1">      
    <div className="flex justify-center items-center">
      <div className="w-[1420px]">
       
      </div>
    </div>
  </div>
    </Modal>
  </div>
  )
}
