import React from 'react'
import './style.css'

export default function ViewIntershipLetter() {
  return (
    <div>
      <>
  <meta charSet="utf-8" />
  <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1, shrink-to-fit=no"
  />
  <title>Digital Invoica</title>
  <link href="assets/images/favicon/icon.png" rel="icon" />
  <link
    href="https://fonts.googleapis.com/css2?family=Inter:wght@100;200;300;400;500;600;700;800;900&family=Lato:ital,wght@0,100;0,300;0,400;0,700;0,900;1,100;1,300;1,400;1,700;1,900&display=swap"
    rel="stylesheet"
  />
  <link rel="stylesheet" href="assets/css/custom.css" />
  <link rel="stylesheet" href="assets/css/media-query.css" />
  {/*Invoice wrap start here */}
  <div className="invoice_wrap agency1">
    <div className="invoice-container">
      <div className="invoice-content-wrap" id="download_section">
        {/*Header start Here */}
        <header className="invoice-header " id="invo_header">
          <div className="invoice-logo-content bg-black ">
            <div className="invoice-logo">
              <div className="agency-logo">
                <a href="#">
                  <img src="assets/images/agency/logo.png" alt="logo" />
                </a>
              </div>
            </div>
            <div className="invo-head-content">
              <div>
                <h1 className="invoice-txt">INVOICE</h1>
              </div>
            </div>
          </div>
          <div className="container">
            <div className="invoice-agency-details">
              <div className="invo-head-wrap">
                <div className="color-light-black font-md wid-40">
                  Invoice No:
                </div>
                <div className="font-md-grey color-grey wid-20">#DI56789</div>
              </div>
              <div className="invo-head-wrap invoi-date-wrap invoi-date-wrap-agency">
                <div className="color-light-black font-md wid-40">
                  Invoice Date:
                </div>
                <div className="font-md-grey color-grey wid-20">15/12/2024</div>
              </div>
            </div>
          </div>
        </header>
        {/*Header end Here */}
        {/*Invoice content start here */}
        <section className="agency-service-content" id="agency_service">
          <div className="container">
            {/*Invoice owner name content start */}
            <div className="invoice-owner-conte-wrap pt-40">
              <div className="invo-to-wrap">
                <div className="invoice-to-content">
                  <p className="font-md color-light-black">Invoice To:</p>
                  <h2 className="font-lg color-blue pt-10">Jordon Smith</h2>
                  <p className="font-md-grey color-grey pt-10">
                    121 E Parkview St, IN 45240
                    <br /> Toronto, Ontario
                    <br /> Canada
                  </p>
                </div>
              </div>
              <div className="invo-pay-to-wrap">
                <div className="invoice-pay-content">
                  <p className="font-md color-light-black">Pay To:</p>
                  <h2 className="font-lg color-blue pt-10">Digital Invoica</h2>
                  <p className="font-md-grey color-grey pt-10">
                    4510 E Dolphine St, IN 3526 <br /> Hills Road, New York
                    <br /> United States
                  </p>
                </div>
              </div>
            </div>
            {/*Invoice owner name content End */}
            {/*Invoice table data start here */}
            <div className="table-wrapper agency-service-table pt-32">
              <table className="invoice-table agency-table">
                <thead>
                  <tr className="invo-tb-header bg-black">
                    <th className="serv-wid pl-10 font-md">Service</th>
                    <th className="desc-wid font-md">Description</th>
                    <th className="qty-wid font-md">Qty</th>
                    <th className="pric-wid font-md">Price</th>
                    <th className="tota-wid pr-10 font-md text-right ">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="invo-tb-body">
                  <tr className="invo-tb-row">
                    <td className="font-sm pl-10">Marketing</td>
                    <td className="font-sm">Digital Marketing &amp; SEO</td>
                    <td className="font-sm">2</td>
                    <td className="font-sm">$120</td>
                    <td className="font-sm text-right pr-10">$240.00</td>
                  </tr>
                  <tr className="invo-tb-row">
                    <td className="font-sm pl-10">
                      Web Design &amp; Development
                    </td>
                    <td className="font-sm">
                      Dektop &amp; Mobile Web App Design
                    </td>
                    <td className="font-sm">2</td>
                    <td className="font-sm">$250</td>
                    <td className="font-sm text-right pr-10">$500.00</td>
                  </tr>
                  <tr className="invo-tb-row">
                    <td className="font-sm pl-10">UI/UX Design</td>
                    <td className="font-sm">
                      Mobile Adroid &amp; iOS App Design
                    </td>
                    <td className="font-sm">1</td>
                    <td className="font-sm">$80</td>
                    <td className="font-sm text-right pr-10">$80.00</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {/*Invoice table data end here */}
            {/*Invoice additional info start here */}
            <div className="invo-addition-wrap pt-20">
              <div className="invo-add-info-content">
                <h3 className="font-md color-light-black">
                  Additional Information:
                </h3>
                <p className="font-sm pt-10">
                  A ut vitae nullam risus at. Justo enim nisi elementum ac.
                  Massa molestie metus vitae ornare turpis donec odio
                  sollicitudin. Ac ut tellus eu donec dictum risus blandit. Quam
                  diam dictum amet.
                </p>
              </div>
              <div className="invo-bill-total width-30">
                <table className="invo-total-table">
                  <tbody>
                    <tr>
                      <td className="font-md color-light-black ">Sub Total:</td>
                      <td className="font-md-grey color-grey text-right pr-10 ">
                        $820.00
                      </td>
                    </tr>
                    <tr className="tax-row">
                      <td className="font-md color-light-black ">
                        Tax <span className="color-grey">(18%)</span>
                      </td>
                      <td className="font-md-grey color-grey text-right pr-10 ">
                        $147.60
                      </td>
                    </tr>
                    <tr className="invo-grand-total bg-blue ">
                      <td className="font-18-700 padding">Grand Total:</td>
                      <td className="font-18-500 text-right pr-10 ">$967.60</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            {/*Invoice additional info end here */}
          </div>
          {/*Contact details start here */}
          <div className="agency-contact-sec bg-black">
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
                    +1 234 567 8899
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
                  <a href="mailto:contact@invoice.com" className="font-18">
                    contact@invoice.com
                  </a>
                </div>
              </div>
            </div>
          </div>
          {/*Contact details end here */}
        </section>
        {/*Invoice content end here */}
      </div>
      {/*Bottom content start here */}
      <section
        className="agency-bottom-content d-print-none"
        id="agency_bottom"
      >
        {/*Print-download content start here */}
        <div className="invo-buttons-wrap">
          <div className="invo-print-btn invo-btns">
            <a href="javascript:window.print()" className="print-btn">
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
              <span className="inter-700 medium-font">Download</span>
            </a>
          </div>
        </div>
        {/*Print-download content end here */}
        {/*Note content start */}
        <div className="invo-note-wrap">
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
      {/*Bottom content end here */}
    </div>
  </div>
  {/*Invoice wrap end here */}
</>

    </div>
  )
}
