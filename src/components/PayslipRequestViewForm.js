"use client"
import React, { useRef } from "react";
import { Modal, Badge, Descriptions, Button, Divider } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import logo from "../../public/uploads/windzardtech.png"
import {getMonthYearFormat, getDateMonthYearFormat, getDateFormat} from "../helpers/dateAndTimeFormatting";

export default function PayslipRequestViewForm({ showViewForm, setShowViewForm, viewRecord }) {
  const dateStr = viewRecord?.payslipDateAndTime;
  const dateToMonth = new Date(dateStr);
  const month = dateToMonth.toLocaleString("default", {
     month: "long",
     year: "numeric"
     
 });
  const pdfContentRef = useRef(null);
  const numWords = require('num-words')

  // For Portrait PDF Printing
  // const generatePDF = () => {
  //   const pdf = new jsPDF();

  //   // Get the element to be converted to PDF using the ref
  //   const pdfContent = pdfContentRef.current;

  //   // Convert the element to an image using html2canvas
  //   html2canvas(pdfContent).then((canvas) => {
  //     const imgData = canvas.toDataURL("image/jpeg", 1.0);

  //     // Add the image to the PDF
  //     pdf.addImage(imgData, "JPEG", 10, 10, 190, 250);

  //     // Save the PDF
  //     pdf.save("output.pdf");
  //   });
  // };

  // For Landscape PDF Printing

  // const generatePDF = () => {
  //   const pdf = new jsPDF(   
  //    { orientation: 'portrait',
  //   unit: 'mm',
  //   format: 'a4'});
    

  //   // Get the element to be converted to PDF using the ref
  //   const pdfContent = pdfContentRef.current;

  //   // Convert the element to an image using html2canvas
  //   html2canvas(pdfContent).then((canvas) => {
  //     const imgData = canvas.toDataURL("image/jpeg", 1.0);

  //     // Add the image to the PDF
  //     pdf.addImage(imgData, "JPEG", 10, 10, 280, 200); // Adjust the width and height as needed

  //     // Save the PDF
  //     pdf.save(`payslip_₹{month}.pdf`);
  //   });
  // };


  // For Portrait  PDF Printing
  const downloadPDF = async () => {
    const content = pdfContentRef.current;
    const canvas = await html2canvas(content);
    const imgData = canvas.toDataURL('image/png');
    
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const imgProps= pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    
    pdf.save(`${getMonthYearFormat(viewRecord?.payslip?.payslipDateAndTime)}`);
  };

  const reloadPage = () => {
    window.location.reload();
  };


  return (
    <div>
      <Modal
        title={""}
        visible={showViewForm} // The prop name should be "visible", not "open"
        onCancel={() => {
          setShowViewForm(false);
        }}
        width={1200}
        footer={null}
        destroyOnClose={true} 
      >

    <div className="tm_container" ref={pdfContentRef}>
      <div className="tm_invoice_wrap">
        <div className="tm_invoice tm_style1 tm_type1" id="tm_download_section">
          <div className="tm_invoice_in">
            <div className="tm_invoice_head tm_mb15 tm_align_center">
              <div className="tm_invoice_left">
                <div ><img src="/uploads/windzardtech.png"  width={140}  alt="Logo" /></div>
              </div>
              <div className="tm_invoice_right tm_text_right tm_mobile_hide">
                <div className="tm_f50 tm_text_uppercase tm_white_color"  style={{color:'white', fontSize:'25px',lineHeight: '40px', fontWeight:'bold' }}> WINDZARD TECHNOLOGIES PRIVATE LIMITED</div>
              </div>
              <div className="tm_shape_bg tm_accent_bg tm_mobile_hide">
               
              </div>
            </div>
            <div className="tm_invoice_info tm_mb25">
              <div className="tm_card_note tm_ternary_color"> <span><b style={{color:'black'}}> CIN: U51909TN2019PTC133187</b></span> <br /> 
              <span> <b style={{color:'black'}}> GSTIN: 33AACCW5651JIZ7</b></span>
              </div>
           
              <div className="tm_invoice_info_list tm_white_color">
                <p className="tm_invoice_number tm_m0"><b>PAYSLIP Period: </b>  <b> {getMonthYearFormat(viewRecord?.payslip?.payslipDateAndTime) }</b></p>
                
              </div>
              
              <div className="tm_invoice_seperator tm_accent_bg">
              
              </div>
            </div>
            <div className="tm_invoice_head tm_mb20" style={{paddingTop:'30px'}}>
              <div className="tm_invoice_left">
                <p className="tm_mb2"><b className="tm_primary_color">Employee Details:-</b></p>
                <p>
                  <b className="tm_primary_color tm_medium"> <b>Employee ID: </b> </b>{ viewRecord?.requestedBy?.userCode } <br/>
                  <b className="tm_primary_color tm_medium"><b>Designation:</b></b> { viewRecord?.requestedBy?.designation?.name } <br/>
                  <b className="tm_primary_color tm_medium"><b>Location: </b></b> { viewRecord?.requestedBy?.workLocation?.name } <br/>
                  <b className="tm_primary_color tm_medium"><b>Shift: </b></b> { viewRecord?.requestedBy?.workingShift } </p>
              </div>
              <div className="tm_invoice_left tm_text_left">
                <p className="tm_m0_md">
                <p className="tm_mb2"><b className="tm_primary_color">Account Details:-</b></p> 
                <p>
                  <b className="tm_primary_color tm_medium"><b>Pan No:</b></b> { viewRecord?.requestedBy?.panNumber } <br/>
                  <b className="tm_primary_color tm_medium"><b>PF. No:</b></b> { viewRecord?.requestedBy?.pfNumber } <br/>
                  <b className="tm_primary_color tm_medium"><b>Bank Name: </b></b> { viewRecord?.requestedBy?.bankName } <br/>
                  <b className="tm_primary_color tm_medium"><b>Account No: </b></b> { viewRecord?.requestedBy?.accountNumber } </p>
                </p>
              </div>
            </div>
            <div className="tm_table tm_style1" style={{paddingTop:'50px'}}>
              <div className="tm_border_top">
                <div className="tm_table_responsive">
                  <table>
                    <thead>
                      <tr>
                        <th className="tm_width_2 tm_semi_bold tm_primary_color">Earnings</th>
                        <th className="tm_width_2 tm_semi_bold tm_primary_color">Amount</th>
                        <th className="tm_width_2 tm_semi_bold tm_primary_color">Deductions</th>
                        <th className="tm_width_2 tm_semi_bold tm_primary_color tm_text_right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="tm_width_4"> Basic <br /> </td>
                        <td className="tm_width_2">₹{viewRecord?.payslip?.basics}</td>
                        <td className="tm_width_2">TDS for salaries</td>
                        <td className="tm_width_2 tm_text_right">₹{viewRecord?.payslip?.tds}</td>
                      </tr>
                      <tr>
                        <td className="tm_width_4"> HRA <br /> </td>
                        <td className="tm_width_2">₹{viewRecord?.payslip?.hra}</td>
                        <td className="tm_width_2">Loss of Pay</td>
                        <td className="tm_width_2 tm_text_right">₹{viewRecord?.payslip?.lossOfPay}</td>
                      </tr>
                      <tr>
                        <td className="tm_width_4"> Conveyance <br /> </td>
                        <td className="tm_width_2">₹{viewRecord?.payslip?.conveyance}</td>
                        <td className="tm_width_2">PF </td>
                        <td className="tm_width_2 tm_text_right">₹{viewRecord?.payslip?.pf}</td>
                      </tr>
                      <tr>
                        <td className="tm_width_4"> Telephone Bill<br /> </td>
                        <td className="tm_width_2">₹{viewRecord?.payslip?.telephone}</td>
                        <td className="tm_width_2">ESI </td>
                        <td className="tm_width_2 tm_text_right">₹2{viewRecord?.payslip?.esi}</td>
                      </tr>
                      <tr>
                        <td className="tm_width_4"> Other Allowance <br /> </td>
                        <td className="tm_width_2">₹{viewRecord?.payslip?.otherAllowance}</td>
                     
                      </tr>
                      <tr>
                        <td className="tm_width_4"> Other Deductions <br /> </td>
                        <td className="tm_width_2">₹{viewRecord?.payslip?.otherDeductions}</td>
                     
                      </tr>
                    
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="tm_invoice_footer tm_border_top">
                <div className="tm_left_footer tm_padd_left_15_md">
                  <p className="tm_mb2"><b className="tm_primary_color"></b></p>
                  <p className="tm_m0"> <br /> <br /> </p>
                </div>
                <div className="tm_right_footer">
                  <table className="tm_mb30 tm_m0_md">
                    <tbody>
                      <tr className="tm_gray_bg ">
                        <td className="tm_width_3 tm_primary_color tm_bold">Total Amount Paid</td>
                        <td className="tm_width_3 tm_primary_color tm_bold tm_text_right">₹{viewRecord?.payslip?.totalEarnings}</td>
                      </tr>
                      <tr className="tm_gray_bg ">
                        <td className="tm_width_3 tm_primary_color tm_bold">Total Deductions</td>
                        <td className="tm_width_3 tm_primary_color tm_bold tm_text_right">₹{viewRecord?.payslip?.totalDeductions}</td>
                      </tr>
                  
                      <tr className="tm_primary_bg">
                        <td className="tm_width_3 tm_border_top_0 tm_bold tm_f16 tm_white_color">Total Earnings	</td>
                        <td className="tm_width_3 tm_border_top_0 tm_bold tm_f16 tm_white_color tm_text_right">₹{viewRecord?.payslip?.netEarnings}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="tm_note tm_text_center tm_font_style_normal" style={{paddingTop:'250px'}}>
            <hr className="tm_mb15" />
            <p className="tm_mb2"><b className="tm_primary_color"> </b></p>
            <p className="tm_m0"> <i class="ri-global-line" style={{color:"#d82c2c"}}></i> windzardtechnologies.com |<i class="ri-smartphone-line"  style={{color:"#d82c2c"}}></i> +91 9150656757 | <i class="ri-mail-line"  style={{color:"#d82c2c"}}></i> info@windzardtechnologies.com</p>
          </div>
           
          </div>
        </div>
        <div className="tm_invoice_btns tm_hide_print">
          <a href="javascript:window.print()" className="tm_invoice_btn tm_color1">
            <span className="tm_btn_icon">
              <svg xmlns="http://www.w3.org/2000/svg" className="ionicon" viewBox="0 0 512 512"><path d="M384 368h24a40.12 40.12 0 0040-40V168a40.12 40.12 0 00-40-40H104a40.12 40.12 0 00-40 40v160a40.12 40.12 0 0040 40h24" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth={32} /><rect x={128} y={240} width={256} height={208} rx="24.32" ry="24.32" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth={32} /><path d="M384 128v-24a40.12 40.12 0 00-40-40H168a40.12 40.12 0 00-40 40v24" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth={32} /><circle cx={392} cy={184} r={24} fill="currentColor" /></svg>
            </span>
            <span className="tm_btn_text">Print</span>
          </a>
          <button id="tm_download_btn" className="tm_invoice_btn tm_color2" onClick={downloadPDF}>
            <span className="tm_btn_icon">
              <svg xmlns="http://www.w3.org/2000/svg" className="ionicon" viewBox="0 0 512 512"><path d="M320 336h76c55 0 100-21.21 100-75.6s-53-73.47-96-75.6C391.11 99.74 329 48 256 48c-69 0-113.44 45.79-128 91.2-60 5.7-112 35.88-112 98.4S70 336 136 336h56M192 400.1l64 63.9 64-63.9M256 224v224.03" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={32} /></svg>
            </span>
            <span className="tm_btn_text">Download</span>
          </button>
        </div>
      </div>
    </div>
      

        
     
      </Modal>
    </div>
  );
}
