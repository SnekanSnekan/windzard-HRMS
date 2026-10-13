import type { Doc } from "@/features/resources/use-resource";

type Named = { _id: string; name?: string };

/** User fields the payslip routes populate (plus the rest of a user from /api/users/allusers). */
export type PayslipUser = Doc & {
  titles?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  userCode?: string;
  designation?: Named | string | null;
  workLocation?: Named | string | null;
  workingShift?: string;
  panNumber?: string;
  pfNumber?: string;
  bankName?: string;
  accountNumber?: string;
};

/**
 * Payslip document (src/models/Payslip.js). `basics`, `hra`, `conveyance`,
 * `telephone` and `otherAllowance` are read by the template but are not in the
 * schema, so they are normally absent (ledger #12, kept).
 */
export type Payslip = Doc & {
  user?: PayslipUser | null;
  payslipDateAndTime?: string | null;
  lossOfPay?: string;
  lossOfPayDays?: string;
  pf?: string;
  esi?: string;
  tds?: string;
  otherDeductions?: string;
  totalEarnings?: string | number | null;
  totalDeductions?: string | number | null;
  netEarnings?: string | number | null;
  status?: string;
  basics?: string;
  hra?: string;
  conveyance?: string;
  telephone?: string;
  otherAllowance?: string;
};

/** Payslip request (src/models/PayslipRequest.js) as the GET routes populate it. */
export type PayslipRequest = Doc & {
  requestedBy?: PayslipUser | null;
  payslipPeriod?: string | null;
  status?: string;
  remarks?: string;
  approvedBy?: PayslipUser | null;
  payslip?: Payslip | null;
};
