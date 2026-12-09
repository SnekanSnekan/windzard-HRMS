import { FooterRow, InfoLine, LetterInfo, LetterPage } from "./company-letterhead";
import { SHEET_NAVY } from "./letter-sheet";
import { Prose } from "./letter-prose";
import { workingShiftOf } from "@/lib/shift";
import { refName, totalSalary, type EmployeeLetter } from "./lib";
import {
  DEFAULT_TEMPLATES,
  LETTER_KEYS,
  employeeTemplateValues,
  fillBody,
  fillText,
  type LetterTemplate,
} from "./template";

/**
 * Offer letter + Annexure-1, copy verbatim from EmployeeOfferLetterView.js:170-370.
 * Known copy bugs kept until approved (ledger #39): the first name printed
 * twice, "Rs.₹", the repeated point 3 as "4.", amounts printed raw.
 *
 * The subject and the body come from the stored template, so an admin can
 * reword them; the employee block, the compensation table and the signature
 * rows are laid out here because they are structure, not prose.
 *
 * The first paragraph is the greeting and the last is the closing; the ones in
 * between are the numbered terms, which the original sets as a list.
 */
export function OfferLetter({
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
  const total = totalSalary(user);
  const designation = refName(user?.designation);

  const active = template ?? DEFAULT_TEMPLATES[LETTER_KEYS.offer];
  const values = employeeTemplateValues(record);
  const paragraphs = fillBody(active.body, values);
  const [greeting, opening, ...rest] = paragraphs;
  const closing = rest.length > 1 ? rest[rest.length - 1] : undefined;
  const terms = rest.length > 1 ? rest.slice(0, -1) : rest;

  return (
    <>
      <LetterPage design={design} letterhead={active.letterhead}>
        <LetterInfo>
          <InfoLine label="Employee Id: ">{user?.userCode}</InfoLine>
          <InfoLine label="Employee Name:">
            {user?.firstName} {user?.firstName}
          </InfoLine>
          <InfoLine label="Designation:">{designation}</InfoLine>
          <InfoLine label="Shift:">{workingShiftOf(user?.workingShift)}</InfoLine>
        </LetterInfo>

        <div className="text-left">
          <h4 className="mb-[10px] text-[18px] font-semibold" style={{ color: SHEET_NAVY }}>
            {fillText(active.title, values)}
          </h4>
          <div className="space-y-[14px]">
            {greeting && <Prose text={greeting} />}
            {opening && <Prose text={opening} />}
            {terms.length > 0 && (
              <ol className="list-none space-y-[12px]">
                {terms.map((term, index) => (
                  <li key={index}>
                    <Prose text={term} />
                  </li>
                ))}
              </ol>
            )}
            {closing && <Prose text={closing} />}
          </div>
        </div>
      </LetterPage>

      {/* Page 2 (the legacy PDF's second capture; a page break when printing) */}
      <LetterPage design={design} letterhead={active.letterhead} className="break-before-page">
        <h4 className="text-left text-[18px] font-semibold" style={{ color: SHEET_NAVY }}>Annexure - 1</h4>
        <h4 className="mb-[10px] text-left text-[18px] font-semibold" style={{ color: SHEET_NAVY }}>Compensation Details</h4>

        <div className="border-t border-[#dbdfea]">
          <table data-wz className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th className="px-[15px] py-[10px] font-semibold text-[#ffffff]" style={{ backgroundColor: SHEET_NAVY }}>Earnings(Per Month)</th>
                <th className="px-[15px] py-[10px] font-semibold text-[#ffffff]" style={{ backgroundColor: SHEET_NAVY }}>Amount</th>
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
              <tr style={{ backgroundColor: SHEET_NAVY }}>
                <td className="w-1/2 px-[15px] py-[10px] text-[16px] font-bold text-[#ffffff]">{"Total Earnings\t"}</td>
                <td className="w-1/2 px-[15px] py-[10px] text-right text-[16px] font-bold text-[#ffffff]">₹{total}</td>
              </tr>
            </tbody>
          </table>
        </FooterRow>

        <FooterRow className="mb-[15px] border-t border-[#dbdfea]">
          <div className="pt-[20px]">
            <p className="text-right" style={{ color: "#e6494c" }}>
              <b>For Windzard Technologies Private Limited</b>
            </p>
          </div>
        </FooterRow>
        <FooterRow>
          <div className="text-end" style={{ color: SHEET_NAVY }}>
            <p>
              <b>
                {signer?.firstName} {signer?.lastName}
              </b>
            </p>
            <h6 className="font-semibold">({refName(signer?.designation)})</h6>
          </div>
        </FooterRow>

      </LetterPage>
    </>
  );
}
