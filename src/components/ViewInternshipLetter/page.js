import React, { useRef } from "react";
import { Modal, Badge, Descriptions, Button, Divider } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import logo from "../../../public/assets/images/agency/logo.png";
import './style.css'
import {formatDate}  from "../../helpers/dateAndTimeFormatting";
import {formatDateAlphabetic}  from "../../helpers/dateAndTimeFormatting";

export default function ViewIntershipLetter({ showViewForm, setShowViewForm, showRecord }) {

    const pdfContentRef = useRef(null);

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
        
        pdf.save(`internship_completion{month}.pdf`);
      };

      const totalSalary = Number(showRecord?.user?.basicSalary) + Number(showRecord?.user?.hra) + Number(showRecord?.user?.conveyance) + Number(showRecord?.user?.telephoneAllowance) + Number(showRecord?.user?.otherAllowance) + Number(showRecord?.user?.stipend);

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
        <>
  {/*Invoice wrap start here */}
  <div className="invoice_wrap ecommerce">
    <div className="invoice-container" ref={pdfContentRef}>
      <div className="invoice-content-wrap" id="download_section" >
        {/*Header start Here */}
        <header className="invoice-header " id="invo_header">
          <div className="ecommerce-header">
            <div className="invoice-logo">
              <div className="ecommerce-img">
                <a href="ecommerce_invoice.html">
                  <img
                    src="assets/windzardtech.png"
                    height={"110px"}
                    width={'110px'}
                    alt="ecommerce-img"
                  />
                </a>
              </div>
            </div>
            <div className="invo-head-content">
              <div className="ecommerce-img">
                <h5 style={{color:"white", textAlign:"right"}} >WINDZARD TECHNOLOGIES PRIVATE LIMITED</h5>
                <p style={{color:"white", textAlign:"right"}}>"The Art of Software Development”</p>
                <p style={{color:"white", textAlign:"right"}}>No 7, 3rd Floor Meddavakkam Tank Road, Kelly’s, Chennai – 600 010</p>
              </div>
            </div>
          </div>
        </header>
        {/*Header end Here */}
        {/*Invoice content start here */}
        <section
          className="agency-service-content ecommerce-invoice-content"
          id="ecommerce_invoice"
        >
          <div className="container">
            <div className="ecommerce-first-sec">
              {/* <div className="bus-invo-no-date-wrap">
                <div className="bus-invo-num">
                  <div className="font-md color-light-black width-30"  style={{textAlign:"center", marginTop:"30px"}}>
                   Date:
                  </div>
                  <div className="font-md-grey color-grey">{formatDate(showRecord?.date)}</div>
                </div>
                <div className="bus-invo-date">
                  <div className="font-md color-light-black pt-10 width-30">
                    Place: 
                  </div>
                  <div className="font-md-grey color-grey pt-10">
                    Chennai, Tamilnadu
                  </div>
                </div>
              </div> */}
              {/* <div className="ecommerce-img-black" /> */}
            </div>
            {/*Invoice owner name start here */}
            <div className="invoice-owner-conte-wrap pt-40">
              <div className="invo-to-wrap">
                {/* <div className="invoice-to-content">
                  <p className="font-md color-light-black">Invoice To:</p>
                  <h6 className="color-pink font-lg pt-10">WINDZARD TECHNOLOGIES <br/> PRIVATE LIMITED</h6>
                  <p className="font-md-grey color-light-black pt-10">
                  No 7, 3rd Floor Meddavakkam Tank Road,
                    <br />  Kelly’s, Chennai – 600 010
                  </p>
                </div> */}
              </div>
              <div className="invo-pay-to-wrap" style={{marginTop:"50px"}}>
                <div className="invoice-pay-content">
                  <p className="font-md color-light-black">Date:</p>
                  <h2 className="color-pink font-lg pt-10">
                  {formatDateAlphabetic(showRecord?.createdAt)}
                  </h2>
                  <p className="font-md-grey color-light-black pt-10">
                  Chennai, Tamilnadu
                  </p>
                </div>
              </div>
            </div>
            {/*Invoice owner name end here */}


            {/* Internship Joining Latterstart here */}

           {showRecord?.internshipLetterType === "joining" &&(<div className="table-wrapper pt-40">
            <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    opacity: 0.3,
                    zIndex: -1
                }}>
                    <img src="assets/windzardtech.png" alt="Watermark" />
                </div>
                            
                 <u> <h4  style={{textAlign:"center", marginTop:"50px", marginBottom:"50px"}}>SUB: INTERNSHIP OFFER OF APPOINTMENT</h4> </u>
                 <p style={{marginTop:"20px"}}>Dear {showRecord?.user?.titles}.{showRecord?.user?.firstName} {showRecord?.user?.lastName} <b>[Roll No:  { showRecord?.registerNumber} ] </b>,</p>

                 <p style={{marginTop:"20px"}} >We are pleased to offer you the position of <b>{showRecord?.department?.name}</b> for 3 months at <b>{showRecord?.workingFor}, Chennai Branch,</b> we believe your skills and 
                    experience are suitable to work in our organization.
                </p>

                <p style={{marginTop:"20px"}} >
                    1.Your commencement of employment will be effective with  <b>{showRecord?.workingFor}</b> from <b> {formatDateAlphabetic(showRecord?.user?.joinedDate)}.</b>
                </p>
                <p style={{marginTop:"20px"}} >
                2.The working days will be started from Monday to Saturday. The working hours would be 
                Full-Time.
                </p>
                <p style={{marginTop:"20px"}} >
                3. Your monthly stipend will be <b>Rs.{totalSalary}/- per month,</b> you will receive a variable 
                number of incentives based on your performance. After the completion of your target.
                </p>
                <p style={{marginTop:"20px"}} >
                4. The certificates and the documents produced by you will be subjected to verifications and 
                in case of any discrepancies found during the scrutiny of the documents, the offer extended 
                by the Company shall stand automatically withdrawn.
                </p>
                <p style={{marginTop:"20px"}} >
                We welcome you and we are confident that you will contribute in building <b>{showRecord?.workingFor}</b> into a world-class organization.
                </p>

              <b>  <p style={{marginTop:"20px"}}>For {showRecord?.workingFor}</p> </b>
              </div>)}

            {/* Internship Completion Latterstart here */}
           {showRecord?.internshipLetterType === "completion" &&(<div className="table-wrapper pt-40">
            <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    opacity: 0.3,
                    zIndex: -1
                }}>
                    <img src="assets/windzardtech.png" alt="Watermark" />
                </div>
                            
                 <u> <h4  style={{textAlign:"center", marginTop:"50px", marginBottom:"50px"}}>SUB: INTERNSHIP COMPLETION LETTER</h4> </u>
               

                 <p style={{marginTop:"20px"}} >We are glad to inform you that <b>{showRecord?.user?.titles}.{showRecord?.user?.firstName} {showRecord?.user?.lastName}</b> of from <b> {showRecord?.institutionName} </b>, with Register Number: 
                 <b> {showRecord?.registerNumber} </b>, has successfully completed his internship at <b>{showRecord?.workingFor} </b> from  <b>{formatDateAlphabetic(showRecord?.user?.joinedDate)} to {formatDateAlphabetic(showRecord?.completionDate)}.</b>
                </p>

                <p style={{marginTop:"20px"}} >
                During his internship, he was exposed to the various activities under the <b>{showRecord?.department?.name} </b>,
                </p>
                <p style={{marginTop:"20px"}} >
                We found him extremely inquisitive and hard working. He was very much 
                interested to learn the functions of our core division and willing to put his 
                efforts and get into the depth of the subject to understand it better.
                </p>
                <p style={{marginTop:"20px"}} >
                His association with us was very fruitful and we wish him all the best in his future 
                endeavours.
                </p>
               

              <b>  <p style={{marginTop:"120px"}}>For {showRecord?.workingFor}</p> </b>
              </div>)}


            
           

            {/*Ecommerce table data end here */}


            {/*Invoice additional info start here */}


            {/* <div className="invo-addition-wrap pt-20">
              <div className="invo-add-info-content">
                <h3 className="font-md color-light-black ">
                  Terms &amp; Conditions:
                </h3>
                <p className="font-sm pt-10">
                  Your use of the Website shall be deemed to constitute your
                  understanding and approval of, and agreementto be bound by,
                  the Privacy Policy and you consent to the collection.
                </p>
              </div>
              <div className="invo-bill-total">
                <table className="invo-total-table">
                  <tbody>
                    <tr>
                      <td className="font-md color-light-black">Sub Total:</td>
                      <td className="font-md-grey color-grey text-right pr-10">
                        $3500.00
                      </td>
                    </tr>
                    <tr className="tax-row">
                      <td className="font-md color-light-black">
                        Tax <span>(18%)</span>
                      </td>
                      <td className="font-md-grey color-grey text-right pr-10">
                        $630.00
                      </td>
                    </tr>
                    <tr className="disc-row bottom-border">
                      <td className="font-md color-light-black">Discount</td>
                      <td className="font-md-grey color-grey discount-price text-right pr-10">
                        - $130.00
                      </td>
                    </tr>
                    <tr className="invo-grand-total">
                      <td className="color-pink font-18-700 pt-20">
                        Grand Total:
                      </td>
                      <td className="font-18-500 color-light-black text-right pr-10 pt-20">
                        $4000.00
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div> */}


            {/*Invoice additional info end here */}
            {/*Ecommerce payment detail table start here */}
            <div className="rest-payment-bill">
              {/* <div className="payment-wrap payment-wrap-car">
                <table className="res-pay-table">
                  <tbody>
                    <tr className="pay-data">
                      <td className="font-md color-light-black pay-type">
                        Payment Details:
                      </td>
                      <td className="font-md-grey color-grey pay-type">
                        Credit Card **928
                      </td>
                    </tr>
                    <tr className="pay-data">
                      <td className="font-md color-light-black pay-type">
                        Date:
                      </td>
                      <td className="font-md-grey color-grey">15/04/2023</td>
                    </tr>
                    <tr className="pay-data">
                      <td className="font-md color-light-black pay-type">
                        Transaction ID:
                      </td>
                      <td className="font-md-grey color-grey">TD23651456</td>
                    </tr>
                    <tr className="pay-data">
                      <td className="font-md color-light-black pay-type">
                        Amount:
                      </td>
                      <td className="font-md-grey color-grey">$4000.00</td>
                    </tr>
                  </tbody>
                </table>
              </div> */}
              <div className="signature-wrap" >
                <div className="sign-img">
                  {/* <img
                    src="assets/images/signature/sign.svg"
                    height={"120px"}
                    width={'120px'}
                    style={{marginLeft: '-16px'}}
                    alt="this is signature image"
                  /> */}
                </div>
                
               <h6  className="color-pink font-lg pt-10">  {showRecord?.signedBy?.firstName} {showRecord?.signedBy?.lastName} </h6>
                <h3 className="font-md-grey color-light-black">
                {/* ({showRecord?.user?.designation?.name}) */}
                Authorised Signatory
                </h3>
              </div>
            </div>
            {/* Ecommerce payment detail table end here */}
          </div>
          <div className="agency-contact-sec bg-pink" style={{marginTop:'150px'}}  >
            <div className="invoice-header-contact">
              <div className="invo-cont-wrap invo-contact-wrap">
                <div className="invo-social-icon">
                  <svg
                    width={24}
                    height={24}
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <g clipPath="url(#clip0_6_94)">
                      <path
                        d="M5 4H9L11 9L8.5 10.5C9.57096 12.6715 11.3285 14.429 13.5 15.5L15 13L20 15V19C20 19.5304 19.7893 20.0391 19.4142 20.4142C19.0391 20.7893 18.5304 21 18 21C14.0993 20.763 10.4202 19.1065 7.65683 16.3432C4.8935 13.5798 3.23705 9.90074 3 6C3 5.46957 3.21071 4.96086 3.58579 4.58579C3.96086 4.21071 4.46957 4 5 4"
                        stroke="white"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M15 7C15.5304 7 16.0391 7.21071 16.4142 7.58579C16.7893 7.96086 17 8.46957 17 9"
                        stroke="white"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M15 3C16.5913 3 18.1174 3.63214 19.2426 4.75736C20.3679 5.88258 21 7.4087 21 9"
                        stroke="white"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                    <defs>
                      <clipPath id="clip0_6_94">
                        <rect width={24} height={24} fill="white" />
                      </clipPath>
                    </defs>
                  </svg>
                </div>
                <div className="invo-social-name">
                  <a href="tel:12345678899" className="font-18">
                  +91 9150656757
                  </a>
                </div>
              </div>
              <div className="invo-cont-wrap">
                <div className="invo-social-icon">
                  <svg
                    width={24}
                    height={24}
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <g clipPath="url(#clip0_6_108)">
                      <path
                        d="M19 5H5C3.89543 5 3 5.89543 3 7V17C3 18.1046 3.89543 19 5 19H19C20.1046 19 21 18.1046 21 17V7C21 5.89543 20.1046 5 19 5Z"
                        stroke="white"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M3 7L12 13L21 7"
                        stroke="white"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                    <defs>
                      <clipPath id="clip0_6_108">
                        <rect width={24} height={24} fill="white" />
                      </clipPath>
                    </defs>
                  </svg>
                </div>
                <div className="invo-social-name">
                  <a href="mailto:admin@windzardtechnologies.com" className="font-18">
                  admin@windzardtechnologies.com
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="agency-bottom-content d-print-none" id="agency_bottom">

         {/*Note content start */}
  <div  className="invo-note-wrap"  style={{paddingBottom:'50px'}}>
    <div className="note-title">
      <svg
        width={24}
        height={24}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g clipPath="url(#clip0_8_240)">
          <path
            d="M14 3V7C14 7.26522 14.1054 7.51957 14.2929 7.70711C14.4804 7.89464 14.7348 8 15 8H19"
            stroke="#12151C"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 21H7C6.46957 21 5.96086 20.7893 5.58579 20.4142C5.21071 20.0391 5 19.5304 5 19V5C5 4.46957 5.21071 3.96086 5.58579 3.58579C5.96086 3.21071 6.46957 3 7 3H14L19 8V19C19 19.5304 18.7893 20.0391 18.4142 20.4142C18.0391 20.7893 17.5304 21 17 21Z"
            stroke="#12151C"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 7H10"
            stroke="#12151C"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 13H15"
            stroke="#12151C"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13 17H15"
            stroke="#12151C"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <defs>
          <clipPath id="clip0_8_240">
            <rect width={24} height={24} fill="white" />
          </clipPath>
        </defs>
      </svg>
      <span className="font-md color-light-black">Note:</span>
    </div>
    <h3 className="font-md-grey color-grey note-desc">
      This is computer generated receipt and does not require physical
      signature.
    </h3>
  </div>
  {/*Note content end */}


 
</section>

        {/*Invoice content end here */}
      </div>
    </div>
  </div>
  
  {/*Print-download content start here */}
  <div style={{marginTop:"20px"}} className="invo-buttons-wrap">
    <div className="invo-print-btn invo-btns">
      <a href="#" className="print-btn">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={24}
          height={24}
          viewBox="0 0 24 24"
          fill="none"
        >
          <g clipPath="url(#clip0_10_61)">
            <path
              d="M17 17H19C19.5304 17 20.0391 16.7893 20.4142 16.4142C20.7893 16.0391 21 15.5304 21 15V11C21 10.4696 20.7893 9.96086 20.4142 9.58579C20.0391 9.21071 19.5304 9 19 9H5C4.46957 9 3.96086 9.21071 3.58579 9.58579C3.21071 9.96086 3 10.4696 3 11V15C3 15.5304 3.21071 16.0391 3.58579 16.4142C3.96086 16.7893 4.46957 17 5 17H7"
              stroke="white"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M17 9V5C17 4.46957 16.7893 3.96086 16.4142 3.58579C16.0391 3.21071 15.5304 3 15 3H9C8.46957 3 7.96086 3.21071 7.58579 3.58579C7.21071 3.96086 7 4.46957 7 5V9"
              stroke="white"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M7 15C7 14.4696 7.21071 13.9609 7.58579 13.5858C7.96086 13.2107 8.46957 13 9 13H15C15.5304 13 16.0391 13.2107 16.4142 13.5858C16.7893 13.9609 17 14.4696 17 15V19C17 19.5304 16.7893 20.0391 16.4142 20.4142C16.0391 20.7893 15.5304 21 15 21H9C8.46957 21 7.96086 20.7893 7.58579 20.4142C7.21071 20.0391 7 19.5304 7 19V15Z"
              stroke="white"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <defs>
            <clipPath id="clip0_10_61">
              <rect width={24} height={24} fill="white" />
            </clipPath>
          </defs>
        </svg>
        <span className="inter-700 medium-font">Print</span>
      </a>
    </div>
    <div className="invo-down-btn invo-btns">
      <a className="download-btn" id="generatePDF">
        <svg
          width={24}
          height={24}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <g clipPath="url(#clip0_5_246)">
            <path
              d="M4 17V19C4 19.5304 4.21071 20.0391 4.58579 20.4142C4.96086 20.7893 5.46957 21 6 21H18C18.5304 21 19.0391 20.7893 19.4142 20.4142C19.7893 20.0391 20 19.5304 20 19V17"
              stroke="white"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M7 11L12 16L17 11"
              stroke="white"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M12 4V16"
              stroke="white"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <defs>
            <clipPath id="clip0_5_246">
              <rect width={24} height={24} fill="white" />
            </clipPath>
          </defs>
        </svg>
        <span className="inter-700 medium-font" onClick={downloadPDF}>Download</span>
      </a>
    </div>
  </div>
  {/*Print-download content end here */}
  {/*Invoice wrap End here */}
</>

        

 
         </Modal>


    </div>
  )
}
