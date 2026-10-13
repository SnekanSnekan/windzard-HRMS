import { ContactFooter, FooterRow, InfoLine, LetterHead, LetterInfo, LetterPage } from "./company-letterhead";
import { refName, ymd, type EmployeeLetter } from "./lib";

/**
 * Relieving letter, copy verbatim from EmployeeRelievingLetterView.js:157-236.
 * Known copy bugs kept until approved (ledger #39): the hard-coded "Windzard
 * Ecommerce Private Limited", the signer's first name printed twice, the
 * literal "(Designation)" and "mr.John"-style titles.
 */
export function RelievingLetter({ record }: { record: EmployeeLetter }) {
  const user = record.user;
  const signer = record.signedBy;

  return (
    <LetterPage>
      <LetterHead />
      <LetterInfo>
        <InfoLine label="Employee ID: ">{user?.userCode}</InfoLine>
        <InfoLine label="Employee Name:">{user?.firstName}</InfoLine>
      </LetterInfo>

      <div className="text-left">
        <div className="space-y-[14px] pb-[40px]">
          {/* legacy textAlign "centre" is not a CSS value, so the heading sat on the left */}
          <h4 className="mt-[90px] text-[20px] font-semibold text-[#111111]">To Whomsoever It May Concern </h4>
          <p>
            This is Certify that{" "}
            <b>
              {user?.titles}.{user?.firstName} {user?.lastName}
            </b>{" "}
            was designated as &quot; <b>{refName(user?.designation)}</b> &quot; with Windzard Ecommerce Private Limited{" "}
            <b>
              {" "}
              {ymd(user?.joinedDate)} Till {ymd(record.relievedDate)}{" "}
            </b>{"   "}
          </p>
          <br />
          <p>We thank you for your services to this company and wish you the best of luck in all your future endeavors</p>
          <p>
            {" "}
            <b>Best Wishes,</b>{" "}
          </p>
        </div>

        <FooterRow className="mb-[15px] mt-[300px] border-t border-[#dbdfea]">
          <div className="pt-[20px]">
            <p className="mb-[2px] text-end text-[#111111]">
              <b>For Windzard Technologies Private Limited</b>
            </p>
          </div>
        </FooterRow>
        <FooterRow>
          <div className="text-end text-[#111111]">
            <p>
              {" "}
              <b>
                {" "}
                {signer?.firstName} {signer?.firstName}
              </b>
            </p>
            <div>
              {" "}
              <h6 className="font-semibold"> (Designation)</h6>
            </div>
          </div>
        </FooterRow>

        <ContactFooter className="pb-[30px] pt-[50px]" />
      </div>
    </LetterPage>
  );
}
