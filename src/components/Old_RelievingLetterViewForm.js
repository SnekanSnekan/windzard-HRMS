import React, { useRef } from "react";
import { Modal, Badge, Descriptions, Button, Divider } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import logo from "../../public/assets/logo.png";

export default function RelievingLetterViewForm({ showViewForm, setShowViewForm, record }) {
    const dateStr = record?.payslipDateAndTime;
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
  
    // For Landscapr PDF Printing
  
    const generatePDF = () => {
      const pdf = new jsPDF("landscape"); // Set the orientation to landscape
  
      // Get the element to be converted to PDF using the ref
      const pdfContent = pdfContentRef.current;
  
      // Convert the element to an image using html2canvas
      html2canvas(pdfContent).then((canvas) => {
        const imgData = canvas.toDataURL("image/jpeg", 1.0);
  
        // Add the image to the PDF
        pdf.addImage(imgData, "JPEG", 10, 10, 280, 200); // Adjust the width and height as needed
  
        // Save the PDF
        pdf.save(`payslip_${month}.pdf`);
      });
    };
  
    const totalEarnings= record?.totalPaid- record?.netEarnings
    const totalDeductions=""
  
  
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
        >
          {/* Add the Bootstrap CDN link here to apply bootstrapon only this page */}
          <link
            href="https://cdn.jsdelivr.net/npm/bootstrap@5.0.1/dist/css/bootstrap.min.css"
            rel="stylesheet"
          />
  
          <div className="container mt-5 mb-5 pb-5 " ref={pdfContentRef}>
            <div className="row">
              <div className="col-md-12">
                <div className="text-center lh-1 mb-2">
                  <h6 className="fw-bold">Payslip</h6>{" "}
                  <span className="fw-normal">
                    Payment slip for the month of {month} 
                  </span>
                </div>
                <br />{" "}
                <div className="row">
                  <div className="col-md-9  pt-50">
                    <div className="row">
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">EMP Code</span>{" "}
                          <small className="ms-3">{record?.user?.userCode}</small>{" "}
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">EMP Name</span>{" "}
                          <small className="ms-3">{record?.user?.firstName}</small>{" "}
                        </div>
                      </div>
                    </div>
                    <div className="row">
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">Designation</span>{" "}
                          <small className="ms-3">{record?.user?.role}</small>{" "}
                        </div>
                      </div>
  
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">Branch</span>{" "}
                          <small className="ms-3">{record?.user?.location}</small>{" "}
                        </div>
                      </div>
                    </div>
                    <div className="row">
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">Department</span>{" "}
                          <small className="ms-3">{record?.user?.department}</small>{" "}
                        </div>
                      </div>
  
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">Shift</span>{" "}
                          <small className="ms-3">{record?.user?.shift}</small>{" "}
                        </div>
                      </div>
                    </div>
                    <div className="row">
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">ESI No</span>{" "}
                          <small className="ms-3">{record?.user?.esiNumber} </small>{" "}
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">PF No</span>{" "}
                          <small className="ms-3">{record?.user?.pfNumber}</small>{" "}
                        </div>
                      </div>
                    </div>
                    <div className="row">
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">Bank</span>{" "}
                          <small className="ms-3">{record?.user?.bankName} </small>{" "}
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          {" "}
                          <span className="fw-bolder">Ac No.</span>{" "}
                          <small className="ms-3">{record?.user?.accountNumber}</small>{" "}
                        </div>
                      </div>
                    </div>
                    
                  </div>
  
  
                  <div className="col-md-3  mt-4">
                    <div className="row ">
                      <div className="col-md-12 ">
                        <div>
                          {" "}
                          <img
                            src={logo}
                            alt=""
                            style={{
                              width: "150px",
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="row">
                  <table className="mt-4 table table-bordered">
                    <thead className="bg-dark text-white">
                      <tr>
                        <th scope="col">Earnings</th>
                        <th scope="col">Amount</th>
                        <th scope="col">Deductions</th>
                        <th scope="col">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row">Basic</th>
                        <td>{record?.basics}</td>
                        <td>lossOfPayDays</td>
                        <td>{record?.lossOfPayDays}</td>
                      </tr>
                      <tr>
                        <th scope="row">HRA</th>
                        <td>{record?.hra}</td>
                        <td>LOP</td>
                        <td>{record?.lossOfPay}</td>
                      </tr>
                      <tr>
                        <th scope="row">Conveyance</th>
                        <td>{record?.conveyance}</td>
                        <td>lossOfPay</td>
                        <td>{record?.lossOfPay}</td>
                       
                      </tr>
                      <tr>
                        <th scope="row">Telephone</th>
                        <td>{record?.telephone}</td>
                        <td>ESI</td>
                        <td>{record?.esi}</td>
                       
                      </tr>
                      <tr>
                        <th scope="row">otherAllowance</th>
                        <td>{record?.otherAllowance} </td>
                        <td>TDS Percetage</td>
                        <td>{record?.tdsPercentage}</td>
                       
                      </tr>
                      <tr>
                        <th scope="row">Stipend</th>
                        <td>{record?.stipend} </td>
                        <td>TDS Deducted</td>
                        <td>{record?.tdsCalculation}</td>
                        
                      </tr>
                   
                   
           
  
                      <tr className="border-top">
                        <th scope="row">Total Earning</th>
                        <td>{record?.totalEarnings}</td>
                        <td>Total Deductions</td>
                        <td>{record?.totalDeductions}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="row">
                  <div className="col-md-4">
                    {" "}
                    <br /> <span className="fw-bold">
                      Net Earnings : {record?.netEarnings}
                    </span>{" "}
                  </div>
                  <div className="border col-md-8">
                    <div className="d-flex flex-column">
                      {" "}
                      <span></span>{" "}
                     <span className="fw-bold">In Words :  {numWords(record?.netEarnings).toUpperCase()}</span>{" "}
                    </div>
                  </div>
                </div>
                <div className="d-flex justify-content-end">
                  <div className="d-flex flex-column mt-2">
                    {" "}
                    <span className="fw-bolder">For Business Name</span>{" "}
                    <span className="mt-4">Authorised Signatory</span>{" "}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div>
            <Button className="ri-file-download-line " onClick={generatePDF}>
              {" "}
              <span>Download</span>
            </Button>
            {" "}
            <Button className="ri-file-download-line " onClick={reloadPage} style={{color:"bg-red-600 !important"}}>
              {" "}
              <span>Cancel</span>
            </Button>
          </div>
        </Modal>
      </div>
    );
}

