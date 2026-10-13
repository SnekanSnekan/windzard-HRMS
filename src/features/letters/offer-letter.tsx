import { ContactFooter, FooterRow, InfoLine, LetterHead, LetterInfo, LetterPage } from "./company-letterhead";
import { refName, totalSalary, ymd, type EmployeeLetter } from "./lib";

/**
 * Offer letter + Annexure-1, copy verbatim from EmployeeOfferLetterView.js:170-370.
 * Known copy bugs kept until approved (ledger #39): the first name printed
 * twice, "Rs.₹", the repeated point 3 as "4.", amounts printed raw.
 */
export function OfferLetter({ record }: { record: EmployeeLetter }) {
  const user = record.user;
  const signer = record.signedBy;
  const total = totalSalary(user);
  const designation = refName(user?.designation);

  return (
    <>
      <LetterPage>
        <LetterHead />
        <LetterInfo>
          <InfoLine label="Employee Id: ">{user?.userCode}</InfoLine>
          <InfoLine label="Employee Name:">
            {user?.firstName} {user?.firstName}
          </InfoLine>
          <InfoLine label="Designation:">{designation}</InfoLine>
          <InfoLine label="Shift:">{user?.workingShift}</InfoLine>
        </LetterInfo>

        <div className="pb-[40px] text-left">
          <h4 className="mb-[10px] text-[20px] font-semibold text-[#111111]">Subject: {record.letterType} Letter</h4>
          <div className="space-y-[14px]">
            <p>
              Dear <b> {user?.firstName} {user?.lastName},</b>
            </p>
            <p>
              We are pleased to offer you the position of <b>{designation}</b> at Windzard Technologies Private Limited,
              <b>{refName(user?.workLocation)}</b>, we believe your skills and experience are suitable to work in our
              organization
            </p>
            <br />
            <ol className="list-none">
              <li>
                1. Your commencement of employment will be effective with windzard technologies private limited from{" "}
                <b>{ymd(user?.joinedDate)} </b>
              </li>
              <li>
                Your monthly salary will be <b>Rs.₹{total}/- per month</b>, you will receive a variable amount of incentives
                based on your performance. After the completion of the probationary period, you will be eligible for the
                leave as per the companies’ policies
              </li>
              <br />
              <li>
                2. The working days will be started from <b>Monday to Friday and monthly two Saturday as a holiday</b>. The
                working hours would be <b>10 am to 7 pm total of 9 hours including 45 minutes of break.</b>
              </li>
              <br />
              <li>
                3. The certificates and the documents produced by you will be <b>subjected to verifications </b>and in case
                of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall
                stand automatically withdrawn.
              </li>
              <br />
              <li>
                4. The certificates and the documents produced by you will be subjected to verifications and in case of any
                discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand
                automatically withdrawn.
              </li>
              <br />
            </ol>
            <p>
              We welcome you and we are confident that you will contribute in building Windzard Technologies Private
              Limited into a world-class organization.
              <br />
              <b> Best Wishes,</b>
            </p>
          </div>
        </div>
      </LetterPage>

      {/* Page 2 (the legacy PDF's second capture; a page break when printing) */}
      <LetterPage className="break-before-page pb-[30px] pt-[10px]">
        <h4 className="text-left text-[20px] font-semibold text-[#111111]">Annexure - 1</h4>
        <h4 className="mb-[10px] text-left text-[20px] font-semibold text-[#111111]">Compensation Details</h4>

        <div className="border-t border-[#dbdfea]">
          <table data-wz className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className="bg-[#111111] px-[15px] py-[10px] font-semibold text-[#ffffff]">Earnings(Per Month)</th>
                <th className="bg-[#111111] px-[15px] py-[10px] font-semibold text-[#ffffff]">Amount</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  [" Basic ", user?.basicSalary, " "],
                  [" HRA ", user?.hra, ""],
                  [" Conveyance ", user?.conveyance, ""],
                  [" Telephone ", user?.telephoneAllowance, ""],
                  [" Other Allowance ", user?.otherAllowance, ""],
                  [" Stipend ", user?.stipend, ""],
                ] as const
              ).map(([label, amount, trailing]) => (
                <tr key={label} className="border-t border-[#dbdfea]">
                  <td className="w-1/3 px-[15px] py-[10px]">{label}</td>
                  <td className="px-[15px] py-[10px]">
                    ₹
                    <b>
                      {amount}
                      {trailing}
                    </b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <FooterRow className="border-t border-[#dbdfea]">
          <table data-wz className="mb-[30px] w-full">
            <tbody>
              <tr className="bg-[#111111]">
                <td className="w-1/2 px-[15px] py-[10px] text-[16px] font-bold text-[#ffffff]">{"Total Earnings\t"}</td>
                <td className="w-1/2 px-[15px] py-[10px] text-right text-[16px] font-bold text-[#ffffff]">₹{total}</td>
              </tr>
            </tbody>
          </table>
        </FooterRow>

        <FooterRow className="mb-[15px] border-t border-[#dbdfea]">
          <div className="pt-[20px]">
            <p className="text-right text-[#d82c2c]">
              <b>For Windzard Technologies Private Limited</b>
            </p>
          </div>
        </FooterRow>
        <FooterRow>
          <div className="text-end text-[#111111]">
            <p>
              <b>
                {signer?.firstName} {signer?.lastName}
              </b>
            </p>
            <h6 className="font-semibold">({refName(signer?.designation)})</h6>
          </div>
        </FooterRow>

        <ContactFooter className="pb-[100px] pt-[300px]" />
      </LetterPage>
    </>
  );
}
