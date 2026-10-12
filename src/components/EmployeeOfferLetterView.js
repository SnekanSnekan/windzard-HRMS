import React, { useRef } from "react";
import { Modal, Badge, Descriptions, Button, Divider } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import logo from "../../public/assets/logo.png";

export default function EmployeeOfferLetterView({ showEmployeeOfferLetterViewForm, setShowEmployeeOfferLetterViewForm, showRecord }) {
    const dateStr = showRecord?.user?.joinedDate;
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
    //     pdf.save(`payslip_${month}.pdf`);
    //   });
    // };


    // For Portrait  PDF Printing
    // const downloadPDF = async () => {
    //     const content = pdfContentRef.current;
    //     const canvas = await html2canvas(content);
    //     const imgData = canvas.toDataURL('image/png');
        
    //     const pdf = new jsPDF({
    //       orientation: 'portrait',
    //       unit: 'mm',
    //       format: 'a4'
    //     });
    
    //     const imgProps= pdf.getImageProperties(imgData);
    //     const pdfWidth = pdf.internal.pageSize.getWidth();
    //     const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    //     pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
        
    //     pdf.save(`internship_completion{month}.pdf`);
    //   };


    const downloadPDF = async () => {
      const printpagetopdf1 = document.getElementById('printpagetopdf1'); // The id of the div containing the first page content
      const printpagetopdf2 = document.getElementById('printpagetopdf2'); // The id of the div containing the selected part of the second page content
    
      const canvas1 = await html2canvas(printpagetopdf1);
      const imgData1 = canvas1.toDataURL('image/png');
    
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
    
      const imgProps1 = pdf.getImageProperties(imgData1);
      const pdfWidth = pdf.internal.pageSize.getWidth() - 20; // Subtract the padding from the width
      const pdfHeight1 = (imgProps1.height * pdfWidth) / imgProps1.width;
    
      // Add first page
      pdf.addImage(imgData1, 'PNG', 10, 10, pdfWidth, pdfHeight1); // Add the padding to the x and y coordinates
    
      if (showRecord?.letterType !== 'relieving') {
        const canvas2 = await html2canvas(printpagetopdf2);
        const imgData2 = canvas2.toDataURL('image/png');
    
        const imgProps2 = pdf.getImageProperties(imgData2);
        const pdfHeight2 = (imgProps2.height * pdfWidth) / imgProps2.width;
    
        // Add second page
        pdf.addPage();
        pdf.addImage(imgData2, 'PNG', 10, 10, pdfWidth, pdfHeight2); // Add the padding to the x and y coordinates
      }
    
      pdf.save(`internship_completion{month}.pdf`);
    };
  
    const reloadPage = () => {
      window.location.reload();
    };
  
    function formatDate(dateString, includeTime = false) {
      const date = new Date(dateString);
      let formattedDate = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}-${date.getDate().toString().padStart(2, '0')}`;
    
      if (includeTime) {
        formattedDate += `T${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
      }
    
      return formattedDate;
    }
    
     const totalSalary = Number(showRecord?.user?.basicSalary) + Number(showRecord?.user?.hra) + Number(showRecord?.user?.conveyance) + Number(showRecord?.user?.telephoneAllowance) + Number(showRecord?.user?.otherAllowance) + Number(showRecord?.user?.stipend);


  
    return (
      <div>
        <Modal
          title={""}
          visible={showEmployeeOfferLetterViewForm} // The prop name should be "visible", not "open"
          onCancel={() => {
            setShowEmployeeOfferLetterViewForm(false);
          }}
          width={1200}
          footer={null}
          destroyOnClose={true}
        >
        
          
  
    <div>
    {/* Meta Tags */}
    <meta charSet="utf-8" />
    <meta httpEquiv="x-ua-compatible" content="ie=edge" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="author" content="Laralink" />
    {/* Site Title */}
    <title>Offer Letter</title>
  
    <div className="tm_container" >
      <div className="tm_invoice_wrap">
        <div className="tm_invoice tm_style1 tm_type1" id="tm_download_section" ref={pdfContentRef}  >
          <div className="tm_invoice_in" id="printpagetopdf1" >
           {/* Add the watermark */}
        <div className="watermark">
        <img src="/uploads/windzardtech.png" alt="Logo" />
        </div>

       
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
            <div className="tm_invoice_left">
            <div className="tm_invoice_left" style={{paddingTop:'20px'}}>
                  
                  <p>
                    <b className="tm_primary_color tm_medium"> <b>Employee Id: </b> </b> {showRecord?.user?.userCode} <br />
                    <b className="tm_primary_color tm_medium"><b>Employee Name:</b></b> {showRecord?.user?.firstName} {showRecord?.user?.firstName} <br />
                    <b className="tm_primary_color tm_medium"><b>Designation:</b></b> {showRecord?.user?.designation?.name} <br />
                    <b className="tm_primary_color tm_medium"><b>Shift:</b></b> {showRecord?.user?.workingShift} <br />
                 
                  </p>
                </div>
                  
                
                </div>
               
             
                <div className="tm_invoice_info_list tm_white_color">
                  <p className="tm_invoice_number tm_m0" ><b>CIN: U51909TN2019PTC133187</b>
                  <br />
                  <b>GSTIN:</b>33AACCW5651JIZ7
                  
                  </p>
            
              
                </div>
                <div className="tm_invoice_seperator tm_accent_bg">
                
                </div>
              </div>
          
            <div className="tm_table tm_style1" style={{textAlign: "left"}}>
              <div className style={{paddingBottom:'40px'}}>
              <h4 style={{textAlign:"left" }} >Subject: {showRecord?.letterType} Letter</h4>
              
                      <div className="tm_table tm_style1">
                      <p>Dear <b> {showRecord?.user?.firstName } {showRecord?.user?.lastName },</b></p>
                      <p>
                      We are pleased to offer you the position of <b>{showRecord?.user?.designation?.name}</b> at Windzard 
                      Technologies Private Limited,<b>{showRecord?.user?.workLocation?.name}</b>, we believe your skills and experience are 
                      suitable to work in our organization
                        </p>
                        <br />
                        <ol>
                          <li>1. Your commencement of employment will be effective with windzard technologies 
                          private limited from <b>{formatDate(showRecord?.user?.joinedDate)} </b>
                          </li>
                          <li>Your monthly salary will be <b>Rs.₹{totalSalary}/- per month</b>, you will receive a variable amount 
                              of incentives based on your performance. After the completion of the probationary 
                              period, you will be eligible for the leave as per the companies’ policies
                          </li>
                          <br />
                          <li>
                          2. The working days will be started from <b>Monday to Friday and monthly two Saturday 
                            as a holiday</b>. The working hours would be <b>10 am to 7 pm total of 9 hours including 45 
                            minutes of break.</b> 
                          </li>
                          <br />
                          <li>
                          3. The certificates and the documents produced by you will be <b>subjected to verifications </b>
                          and in case of any discrepancies found during the scrutiny of the documents, the offer 
                          extended by the Company shall stand automatically withdrawn.
                          </li>
                          <br />

                          <p>
                          4. The certificates and the documents produced by you will be subjected to verifications 
                          and in case of any discrepancies found during the scrutiny of the documents, the offer 
                          extended by the Company shall stand automatically withdrawn.
                          </p>
                          <br />
                        </ol>
                        <p>
                        We welcome you and we are confident that you will contribute in building Windzard Technologies Private Limited into a world-class organization.
                        <br />
                       <b> Best Wishes,</b>
                        </p>
                    </div>
                    
              </div>
 
          </div>
        </div>

      
       
             <div className="tm_table tm_style1" style={{paddingTop:'10px', paddingBottom:'30px', pageBreakBefore: 'always'}}  id="printpagetopdf2"  >
                      <div>
                        <h4 style={{textAlign: "left !important"}}>Annexure - 1</h4>
                        <h4 style={{textAlign: "left !important"}}>Compensation Details</h4>
                          
                          <div className="tm_border_top">
                          
                            <div className="tm_table_responsive">
                
                            
                              <table>
                                <thead>
                                  <tr>
                                    <th style={{background:'#111111', color:'white'}}>Earnings(Per Month)</th>
                                    <th style={{background:'#111111', color:'white'}} >Amount</th>
                                 
                                  </tr>
                                </thead>
                                <tbody>
                                  <tr>
                                    <td className="tm_width_4"> Basic <br /> </td>
                                    <td className="tm_width_2">₹<b>{showRecord?.user?.basicSalary} </b></td>
                                 
                                  </tr>
                                  <tr>
                                    <td className="tm_width_4"> HRA <br /> </td>
                                    <td className="tm_width_2">₹<b>{showRecord?.user?.hra}</b></td>
                                    
                                  </tr>
                                  <tr>
                                    <td className="tm_width_4"> Conveyance <br /> </td>
                                    <td className="tm_width_2">₹<b>{showRecord?.user?.conveyance}</b></td>
                                  
                                  </tr>
                                  <tr>
                                    <td className="tm_width_4"> Telephone <br /> </td>
                                    <td className="tm_width_2">₹<b>{showRecord?.user?.telephoneAllowance}</b></td>
                                   
                                  </tr>
                                  <tr>
                                    <td className="tm_width_4"> Other Allowance <br /> </td>
                                
                                    <td className="tm_width_2 ">₹<b>{showRecord?.user?.otherAllowance}</b></td>
                                  </tr>
                                  <tr>
                                    <td className="tm_width_4"> Stipend <br /> </td>
                                
                                    <td className="tm_width_2 ">₹<b>{showRecord?.user?.stipend}</b></td>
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
                                 
                  
                                  <tr className="tm_primary_bg">
                                    <td className="tm_width_3 tm_border_top_0 tm_bold tm_f16 tm_white_color">Total Earnings	</td>
                                    <td className="tm_width_3 tm_border_top_0 tm_bold tm_f16 tm_white_color tm_text_right">₹{totalSalary}</td>
                                  </tr>
                                  
                                </tbody>
                             
                              </table>
                            </div>
                          </div>
                           
                            <div className="tm_invoice_footer tm_border_top tm_mb15 tm_m0_md" >
                              <div className="tm_left_footer">
                              
                              </div>
                              <div className="tm_right_footer" style={{paddingTop:'20px'}} >
                              <p  style={{color:"#d82c2c",  textAlign: 'right'}}><b  >For Windzard Technologies Private Limited</b></p>
                          
                              </div>
                            </div>
                            <div className="tm_invoice_footer tm_type1">
                              <div className="tm_left_footer" />
                              <div className="tm_right_footer">
                                <div className="tm_sign tm_text_center">
                                
                                  <p style={{color:"#111111",  textAlign: 'end'}}><b>{showRecord?.signedBy?.firstName} {showRecord?.signedBy?.lastName}</b></p>
                                  <h6 style={{color:"#111111",  textAlign: 'end'}}>({showRecord?.signedBy?.designation?.name})</h6>
                                </div>
                              </div>
                            </div>
                            <div className="tm_note tm_text_center tm_font_style_normal" style={{paddingTop:'300px', paddingBottom:'100px'}}>
                            <hr className="tm_mb15" />
                            <p className="tm_mb2"><b className="tm_primary_color"> </b></p>
                            <p className="tm_m0"> <i class="ri-global-line" style={{color:"#d82c2c"}}></i> windzardtechnologies.com |<i class="ri-smartphone-line"  style={{color:"#d82c2c"}}></i> +91 9150656757 | <i class="ri-mail-line"  style={{color:"#d82c2c"}}></i> info@windzardtechnologies.com</p>
                          </div>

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
  </div>
   </Modal>
      </div>
    );
}

