import { FileText, Mail, Phone } from "lucide-react";

import { longDate, totalSalary, type Internship } from "./lib";

/*
 * Internship joining / completion letter, copy verbatim from
 * components/ViewInternshipLetter/page.js (joining 146-173, completion 189-210).
 * Layout from ViewInternshipLetter/style.css, rebuilt in Tailwind with hex
 * colours only (html2canvas, blueprint §9.5). Known copy bugs kept until
 * approved (ledger #39): "for 3 months", "Chennai Branch", "mr.John" titles,
 * "of from", and Rs.NaN/- (the internships API drops `stipend`).
 */

const pink = "#E11D48";
const p = "mt-[20px]";

export function InternshipLetter({ record }: { record: Internship }) {
  const user = record.user;
  const signer = record.signedBy;
  const total = totalSalary(user);
  const name = (
    <>
      {user?.titles}.{user?.firstName} {user?.lastName}
    </>
  );

  return (
    <div data-letter-page className="bg-[#ffffff] px-[15px] py-[30px] font-sans text-[14px] leading-[1.5714] text-[#1f1f1f] [print-color-adjust:exact]">
      <div className="relative bg-[#ffffff]">
        {/* Header */}
        <header className="flex items-center justify-between bg-[#12151C] px-[50px] py-[30px]">
          {/* legacy relative "assets/windzardtech.png" (§9.5: real path), forced 110×110 as before */}
          <img src="/assets/windzardtech.png" height={110} width={110} alt="ecommerce-img" className="h-[110px] w-[110px]" />
          <div className="text-right text-[#ffffff]">
            <h5 className="text-[16px] font-semibold">WINDZARD TECHNOLOGIES PRIVATE LIMITED</h5>
            <p>&quot;The Art of Software Development”</p>
            <p>No 7, 3rd Floor Meddavakkam Tank Road, Kelly’s, Chennai – 600 010</p>
          </div>
        </header>

        <section>
          <div className="mx-auto max-w-[850px] px-[50px]">
            {/* Date block */}
            <div className="flex justify-end pt-[40px]">
              <div className="mt-[50px] text-right">
                <p className="text-[16px] font-bold leading-[24px] text-[#12151C]">Date:</p>
                <h2 className="pt-[10px] text-[20px] font-bold leading-[24px]" style={{ color: pink }}>
                  {longDate(record.createdAt)}
                </h2>
                <p className="pt-[10px] text-[16px] leading-[24px] text-[#12151C]">Chennai, Tamilnadu</p>
              </div>
            </div>

            {record.internshipLetterType === "joining" && (
              <div className="pt-[40px]">
                <u>
                  {" "}
                  <h4 className="my-[50px] text-center text-[20px] font-semibold">SUB: INTERNSHIP OFFER OF APPOINTMENT</h4>{" "}
                </u>
                <p className={p}>
                  Dear {name} <b>[Roll No:  {record.registerNumber} ] </b>,
                </p>
                <p className={p}>
                  We are pleased to offer you the position of <b>{record.department?.name}</b> for 3 months at{" "}
                  <b>{record.workingFor}, Chennai Branch,</b> we believe your skills and experience are suitable to work in
                  our organization.
                </p>
                <p className={p}>
                  1.Your commencement of employment will be effective with  <b>{record.workingFor}</b> from{" "}
                  <b> {longDate(user?.joinedDate)}.</b>
                </p>
                <p className={p}>
                  2.The working days will be started from Monday to Saturday. The working hours would be Full-Time.
                </p>
                <p className={p}>
                  3. Your monthly stipend will be <b>Rs.{total}/- per month,</b> you will receive a variable number of
                  incentives based on your performance. After the completion of your target.
                </p>
                <p className={p}>
                  4. The certificates and the documents produced by you will be subjected to verifications and in case of
                  any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand
                  automatically withdrawn.
                </p>
                <p className={p}>
                  We welcome you and we are confident that you will contribute in building <b>{record.workingFor}</b> into a
                  world-class organization.
                </p>
                <b>
                  {" "}
                  <p className={p}>For {record.workingFor}</p>{" "}
                </b>
              </div>
            )}

            {record.internshipLetterType === "completion" && (
              <div className="pt-[40px]">
                <u>
                  {" "}
                  <h4 className="my-[50px] text-center text-[20px] font-semibold">SUB: INTERNSHIP COMPLETION LETTER</h4>{" "}
                </u>
                <p className={p}>
                  We are glad to inform you that <b>{name}</b> of from <b> {record.institutionName} </b>, with Register
                  Number: <b> {record.registerNumber} </b>, has successfully completed his internship at{" "}
                  <b>{record.workingFor} </b> from{"  "}
                  <b>
                    {longDate(user?.joinedDate)} to {longDate(record.completionDate)}.
                  </b>
                </p>
                <p className={p}>
                  During his internship, he was exposed to the various activities under the <b>{record.department?.name} </b>,
                </p>
                <p className={p}>
                  We found him extremely inquisitive and hard working. He was very much interested to learn the functions of
                  our core division and willing to put his efforts and get into the depth of the subject to understand it
                  better.
                </p>
                <p className={p}>
                  His association with us was very fruitful and we wish him all the best in his future endeavours.
                </p>
                <b>
                  {" "}
                  <p className="mt-[120px]">For {record.workingFor}</p>{" "}
                </b>
              </div>
            )}

            {/* Signature (the signature image is commented out in the legacy letter) */}
            <div>
              <h6 className="pt-[10px] text-[20px] font-bold leading-[24px]" style={{ color: pink }}>
                {" "}
                {signer?.firstName} {signer?.lastName}{" "}
              </h6>
              <h3 className="text-[16px] leading-[24px] text-[#12151C]">Authorised Signatory</h3>
            </div>
          </div>

          {/* Contact bar */}
          <div className="mt-[150px] flex items-center justify-between px-[50px] py-[15px]" style={{ backgroundColor: pink }}>
            <div className="flex items-center">
              <Phone size={24} color="#ffffff" />
              <a href="tel:12345678899" className="pl-[10px] text-[18px] leading-[24px] text-[#ffffff]">
                +91 9150656757
              </a>
            </div>
            <div className="flex items-center">
              <Mail size={24} color="#ffffff" />
              <a href="mailto:admin@windzardtechnologies.com" className="pl-[10px] text-[18px] leading-[24px] text-[#ffffff]">
                admin@windzardtechnologies.com
              </a>
            </div>
          </div>
        </section>

        {/* Note (legacy d-print-none: on screen and in the PDF, not on paper) */}
        <section className="print:hidden">
          <div className="flex items-center justify-center pb-[50px] pt-[20px]">
            <div className="flex items-center">
              <FileText size={24} color="#12151C" />
              <span className="pl-[10px] text-[16px] font-bold leading-[24px] text-[#12151C]">Note:</span>
            </div>
            <h3 className="pl-[10px] text-[16px] leading-[24px] text-[#505050]">
              This is computer generated receipt and does not require physical signature.
            </h3>
          </div>
        </section>
      </div>
    </div>
  );
}
