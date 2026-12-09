import { FooterRow, InfoLine, LetterInfo, LetterPage } from "./company-letterhead";
import { SHEET_NAVY } from "./letter-sheet";
import { Prose } from "./letter-prose";
import { type EmployeeLetter } from "./lib";
import {
  DEFAULT_TEMPLATES,
  LETTER_KEYS,
  employeeTemplateValues,
  fillBody,
  fillText,
  type LetterTemplate,
} from "./template";

/**
 * Relieving letter, copy verbatim from EmployeeRelievingLetterView.js:157-236.
 * Known copy bugs kept until approved (ledger #39): the hard-coded "Windzard
 * Ecommerce Private Limited", the signer's first name printed twice, the
 * literal "(Designation)" and "mr.John"-style titles.
 *
 * The heading and the paragraphs come from the stored template, so an admin
 * can reword them; the employee block and the signature rows are laid out
 * here because they are structure, not prose.
 */
export function RelievingLetter({
  record,
  design,
  template,
}: {
  record: EmployeeLetter;
  design?: string | null;
  template?: LetterTemplate | null;
}) {
  const user = record.user;
  const signer = record.signedBy;

  const active = template ?? DEFAULT_TEMPLATES[LETTER_KEYS.relieving];
  const values = employeeTemplateValues(record);
  const paragraphs = fillBody(active.body, values);

  return (
    <LetterPage design={design} letterhead={active.letterhead}>
      <LetterInfo>
        <InfoLine label="Employee ID: ">{user?.userCode}</InfoLine>
        <InfoLine label="Employee Name:">{user?.firstName}</InfoLine>
      </LetterInfo>

      <div className="flex flex-1 flex-col text-left">
        <div className="space-y-[14px] pb-[40px]">
          {/* legacy textAlign "centre" is not a CSS value, so the heading sat on the left */}
          <h4 className="text-[18px] font-semibold" style={{ color: SHEET_NAVY }}>
            {fillText(active.title, values)}
          </h4>
          {paragraphs.map((paragraph, index) => (
            <Prose key={index} text={paragraph} />
          ))}
        </div>

        <FooterRow className="mb-[15px] mt-auto border-t border-[#dbdfea] pt-[6px]">
          <div className="pt-[20px]">
            <p className="mb-[2px] text-end" style={{ color: SHEET_NAVY }}>
              <b>For Windzard Technologies Private Limited</b>
            </p>
          </div>
        </FooterRow>
        <FooterRow>
          <div className="text-end" style={{ color: SHEET_NAVY }}>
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

      </div>
    </LetterPage>
  );
}
