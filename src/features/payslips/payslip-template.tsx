/* eslint-disable @next/next/no-img-element -- the logo must be a plain <img> so print and PDF capture copy it */
import { forwardRef } from "react";
import { Globe, Mail, Smartphone } from "lucide-react";

import { formatMonth } from "@/lib/dates";
import { workingShiftOf } from "@/lib/shift";
import { BrandMark } from "@/ui/brand-mark";
import type { Payslip, PayslipUser } from "./types";

type PayslipTemplateProps = {
  /** whose details print in the two blocks (payslip.user, or request.requestedBy) */
  employee: PayslipUser | null | undefined;
  /** where the amounts and period come from (the payslip, or request.payslip) */
  payslip: Payslip | null | undefined;
};

const nameOf = (value: unknown) =>
  value && typeof value === "object" && "name" in value ? (value as { name?: string }).name : undefined;

/*
 * The payslip (legacy PayslipViewForm.js:103-251; PayslipRequestViewForm.js is the
 * same template). Every string is carried byte-for-byte (ICPR), including the
 * literal "₹2" before ESI (ledger #13), the "Total Amount Paid" / "Total Earnings"
 * labels (#39), the GSTIN as printed (#39) and the TAB after "Total Earnings".
 * Earnings rows read basics/hra/conveyance/telephone, which the schema does not
 * store, so they print a bare "₹" (#12, kept).
 *
 * Colours are hex only (no oklch) so html2canvas can capture it. Tables carry
 * data-wz to opt out of the global legacy table border rule in globals.css.
 */
export const PayslipTemplate = forwardRef<HTMLDivElement, PayslipTemplateProps>(function PayslipTemplate({ employee, payslip }, ref) {
  const td = "border-t border-[#dbdfea] px-[15px] py-[10px] align-top leading-[1.55em]";
  const th = "w-[16.66666667%] px-[15px] py-[10px] text-left font-semibold leading-[1.55em] text-[#111111]";
  const label = "font-medium text-[#111111]";
  const totals = "w-[25%] px-[15px] py-[10px] font-bold leading-[1.55em] text-[#111111]";

  return (
    <div ref={ref} className="relative mx-auto w-full min-w-[640px] max-w-[880px] bg-[#ffffff] px-[15px] py-[30px] text-[14px] leading-[1.6] text-[#666666]">
      <div className="relative">
        <div className="relative overflow-hidden rounded-[10px] bg-[#ffffff] p-[50px]">
          <div className="relative z-[100]">
            <div className="relative mb-[15px] flex h-[110px] items-center justify-between">
              <div>
                <div ><BrandMark plain variant="letterhead" src="/uploads/windzardtech.png" width={140} alt="Logo" /></div>
              </div>
              <div className="relative z-[2] text-right">
                <div className="text-[25px] font-bold uppercase leading-[40px] text-[#ffffff]"> WINDZARD TECHNOLOGIES PRIVATE LIMITED</div>
              </div>
              <div className="absolute right-[-100px] top-0 h-full w-[70%] skew-x-[35deg] bg-[#d82c2c]">

              </div>
            </div>
            <div className="relative mb-[25px] flex items-center justify-between py-[4px]">
              <div className="relative z-[1] text-[#b5b5b5]"> <span><b className="text-[#000000]"> CIN: U51909TN2019PTC133187</b></span> <br />
              <span> <b className="text-[#000000]"> GSTIN: 33AACCW5651JIZ7</b></span>
              </div>

              <div className="relative z-[1] flex text-[#ffffff]">
                <p className="m-0"><b>PAYSLIP Period: </b>  <b> {formatMonth(payslip?.payslipDateAndTime) }</b></p>

              </div>

              <div className="absolute right-[-60px] top-0 h-full w-[57.5%] skew-x-[35deg] bg-[#d82c2c]">

              </div>
            </div>
            <div className="relative mb-[20px] flex h-[110px] justify-between pt-[30px]">
              <div>
                <p className="mb-[2px]"><b className="text-[#111111]">Employee Details:-</b></p>
                <p className="mb-[15px]">
                  <b className={label}> <b>Employee ID: </b> </b>{ employee?.userCode } <br/>
                  <b className={label}><b>Designation:</b></b> { nameOf(employee?.designation) } <br/>
                  <b className={label}><b>Location: </b></b> { nameOf(employee?.workLocation) } <br/>
                  <b className={label}><b>Shift: </b></b> { workingShiftOf(employee?.workingShift) } </p>
              </div>
              <div className="text-left">
                <div>
                <p className="mb-[2px]"><b className="text-[#111111]">Account Details:-</b></p>
                <p className="mb-[15px]">
                  <b className={label}><b>Pan No:</b></b> { employee?.panNumber } <br/>
                  <b className={label}><b>PF. No:</b></b> { employee?.pfNumber } <br/>
                  <b className={label}><b>Bank Name: </b></b> { employee?.bankName } <br/>
                  <b className={label}><b>Account No: </b></b> { employee?.accountNumber } </p>
                </div>
              </div>
            </div>
            <div className="pt-[50px]">
              <div className="border-t border-[#dbdfea]">
                <div className="overflow-x-auto">
                  <table data-wz="" className="w-full min-w-[600px] border-collapse">
                    <thead>
                      <tr>
                        <th className={th}>Earnings</th>
                        <th className={th}>Amount</th>
                        <th className={th}>Deductions</th>
                        <th className={`${th} text-right`}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className={`${td} w-[33.33333333%]`}> Basic <br /> </td>
                        <td className={`${td} w-[16.66666667%]`}>₹{payslip?.basics}</td>
                        <td className={`${td} w-[16.66666667%]`}>TDS for salaries</td>
                        <td className={`${td} w-[16.66666667%] text-right`}>₹{payslip?.tds}</td>
                      </tr>
                      <tr>
                        <td className={`${td} w-[33.33333333%]`}> HRA <br /> </td>
                        <td className={`${td} w-[16.66666667%]`}>₹{payslip?.hra}</td>
                        <td className={`${td} w-[16.66666667%]`}>Loss of Pay</td>
                        <td className={`${td} w-[16.66666667%] text-right`}>₹{payslip?.lossOfPay}</td>
                      </tr>
                      <tr>
                        <td className={`${td} w-[33.33333333%]`}> Conveyance <br /> </td>
                        <td className={`${td} w-[16.66666667%]`}>₹{payslip?.conveyance}</td>
                        <td className={`${td} w-[16.66666667%]`}>PF </td>
                        <td className={`${td} w-[16.66666667%] text-right`}>₹{payslip?.pf}</td>
                      </tr>
                      <tr>
                        <td className={`${td} w-[33.33333333%]`}> Telephone Bill<br /> </td>
                        <td className={`${td} w-[16.66666667%]`}>₹{payslip?.telephone}</td>
                        <td className={`${td} w-[16.66666667%]`}>ESI </td>
                        <td className={`${td} w-[16.66666667%] text-right`}>₹2{payslip?.esi}</td>
                      </tr>
                      <tr>
                        <td className={`${td} w-[33.33333333%]`}> Other Allowance <br /> </td>
                        <td className={`${td} w-[16.66666667%]`}>₹{payslip?.otherAllowance}</td>

                      </tr>
                      <tr>
                        <td className={`${td} w-[33.33333333%]`}> Other Deductions <br /> </td>
                        <td className={`${td} w-[16.66666667%]`}>₹{payslip?.otherDeductions}</td>

                      </tr>

                    </tbody>
                  </table>
                </div>
              </div>
              <div className="flex border-t border-[#dbdfea]">
                <div className="w-[58%] flex-none px-[15px] py-[10px]">
                  <p className="mb-[2px]"><b className="text-[#111111]"></b></p>
                  <p className="m-0"> <br /> <br /> </p>
                </div>
                <div className="w-[42%]">
                  <table data-wz="" className="mb-[30px] mt-[-1px] w-full border-collapse">
                    <tbody>
                      <tr className="bg-[#f5f6fa]">
                        <td className={`${totals} border-t border-[#dbdfea]`}>Total Amount Paid</td>
                        <td className={`${totals} border-t border-[#dbdfea] text-right`}>₹{payslip?.totalEarnings}</td>
                      </tr>
                      <tr className="bg-[#f5f6fa]">
                        <td className={`${totals} border-t border-[#dbdfea]`}>Total Deductions</td>
                        <td className={`${totals} border-t border-[#dbdfea] text-right`}>₹{payslip?.totalDeductions}</td>
                      </tr>

                      <tr className="bg-[#111111]">
                        <td className="w-[25%] px-[15px] py-[10px] text-[16px] font-bold leading-[1.55em] text-[#ffffff]">{"Total Earnings\t"}</td>
                        <td className="w-[25%] px-[15px] py-[10px] text-right text-[16px] font-bold leading-[1.55em] text-[#ffffff]">₹{payslip?.netEarnings}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="mt-[30px] pt-[250px] text-center not-italic">
            <hr className="mb-[15px] h-px border-0 bg-[#dbdfea]" />
            <p className="mb-[2px]"><b className="text-[#111111]"> </b></p>
            <p className="m-0"> <Icon as={Globe} /> windzardtechnologies.com |<Icon as={Smartphone} /> +91 9150656757 | <Icon as={Mail} /> info@windzardtechnologies.com</p>
          </div>

          </div>
        </div>
      </div>
    </div>
  );
});

/** Stand-in for the remixicon glyphs (ri-global-line, ri-smartphone-line, ri-mail-line) in #d82c2c. */
function Icon({ as: Glyph }: { as: typeof Globe }) {
  return <Glyph size={14} color="#d82c2c" aria-hidden="true" className="inline-block align-[-2px]" />;
}
