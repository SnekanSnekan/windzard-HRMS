import type { Payslip, PayslipUser } from '../api/payslips';
import type { User } from '../api/types';
import { ALL_USERS, currentUserId, isAdmin } from './db';
import { fail, ok, on } from './router';

// Demo engine for GET /api/payslips and GET /api/payslips/[payslipId]
// (src/server/crud/hr-records.ts `payslips`): `{ data, message }`, the employee's own unless the
// caller holds PY-PSL (the admin), `user` populated with the template's fields, amounts as text.
// Six months per person; earnings − deductions = net, exactly.

type Pay = { basic: number; hra: number; conveyance: number; telephone: number; other: number; tds: number; esi: boolean };

const PAY: Record<string, Pay> = {
  '66a1f0c2b7e4a1d2c3f40001': { basic: 25000, hra: 10000, conveyance: 1600, telephone: 1000, other: 4400, tds: 1200, esi: false },
  '66a1f0c2b7e4a1d2c3f40002': { basic: 48000, hra: 19200, conveyance: 1600, telephone: 1500, other: 9700, tds: 6400, esi: false },
  '66a1f0c2b7e4a1d2c3f40003': { basic: 22000, hra: 8800, conveyance: 1600, telephone: 800, other: 2800, tds: 600, esi: false },
  '66a1f0c2b7e4a1d2c3f40004': { basic: 9000, hra: 3600, conveyance: 1600, telephone: 500, other: 2300, tds: 0, esi: true },
  '66a1f0c2b7e4a1d2c3f40005': { basic: 20000, hra: 8000, conveyance: 1600, telephone: 600, other: 1800, tds: 400, esi: false },
};

/** "12,000": the stored form, Indian grouping, no decimals. */
const text = (n: number) => Math.round(n).toLocaleString('en-IN');

const PERSON: Record<string, Partial<PayslipUser>> = {
  '66a1f0c2b7e4a1d2c3f40001': { userCode: 'WZ-0142', panNumber: 'BXKPS4821M', pfNumber: 'TN/MAS/0042118/142', bankName: 'HDFC Bank', accountNumber: 'XXXXXXXX4521' },
  '66a1f0c2b7e4a1d2c3f40002': { userCode: 'WZ-0007', panNumber: 'AJTPK1937Q', pfNumber: 'TN/MAS/0042118/007', bankName: 'ICICI Bank', accountNumber: 'XXXXXXXX0917' },
  '66a1f0c2b7e4a1d2c3f40003': { userCode: 'WZ-0118', panNumber: 'CQRPR5520L', pfNumber: 'TN/MAS/0042118/118', bankName: 'State Bank of India', accountNumber: 'XXXXXXXX7730' },
  '66a1f0c2b7e4a1d2c3f40004': { userCode: 'WZ-0121', panNumber: 'DMNPM6610K', pfNumber: 'TN/MAS/0042118/121', bankName: 'Axis Bank', accountNumber: 'XXXXXXXX2286' },
  '66a1f0c2b7e4a1d2c3f40005': { userCode: 'WZ-0098', panNumber: 'EBSPB3398J', pfNumber: 'TN/MAS/0042118/098', bankName: 'Canara Bank', accountNumber: 'XXXXXXXX6643' },
};

function populated(u: User): PayslipUser {
  const designation = u.designation && typeof u.designation === 'object' ? { _id: u.designation._id, name: u.designation.name } : null;
  return {
    _id: u._id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    ...(u.mobileNumber ? { mobileNumber: u.mobileNumber } : {}),
    designation,
    workLocation: { _id: '66a1f0c2b7e4a1d2c3f4c001', name: 'Chennai' },
    workingShift: '09:30 AM - 06:30 PM',
    ...PERSON[u._id],
  };
}

/** The 1st of the month `back` months before the current one, as an ISO instant (IST midnight). */
function monthStart(back: number): string {
  const now = new Date(Date.now() + 5.5 * 3600_000);
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
  return new Date(`${d.toISOString().slice(0, 10)}T00:00:00+05:30`).toISOString();
}

let seq = 0;
const id = () => `66b2${(0xa00000 + seq++).toString(16)}${'0'.repeat(14)}`.slice(0, 24);

function build(): Payslip[] {
  const rows: Payslip[] = [];
  for (const u of ALL_USERS) {
    const p = PAY[u._id];
    if (!p) continue;
    // payslips for the six months before this one (this month's is not made yet)
    for (let back = 1; back <= 6; back++) {
      const gross = p.basic + p.hra + p.conveyance + p.telephone + p.other;
      const lopDays = back === 3 && u._id.endsWith('0001') ? 1 : back === 5 && u._id.endsWith('0003') ? 2 : 0;
      const lop = Math.round((gross / 30) * lopDays);
      const pf = Math.round(p.basic * 0.12);
      const esi = p.esi ? Math.round(gross * 0.0075) : 0;
      const otherDeductions = 200; // professional tax
      const deductions = p.tds + lop + pf + esi + otherDeductions;
      const at = monthStart(back);
      rows.push({
        _id: id(),
        user: populated(u),
        payslipDateAndTime: at,
        lossOfPay: text(lop),
        lossOfPayDays: String(lopDays),
        pf: text(pf),
        esi: text(esi),
        tds: text(p.tds),
        otherDeductions: text(otherDeductions),
        totalEarnings: text(gross),
        totalDeductions: text(deductions),
        netEarnings: text(gross - deductions),
        status: 'Paid',
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        basicSalary: text(p.basic),
        hra: text(p.hra),
        conveyance: text(p.conveyance),
        telephoneAllowance: text(p.telephone),
        otherAllowance: text(p.other),
        createdAt: at,
        updatedAt: at,
      });
    }
  }
  return rows;
}

const PAYSLIPS: Payslip[] = build();

const ownerOf = (p: Payslip) => (p.user && typeof p.user === 'object' ? p.user._id : p.user);

on('GET', '/api/payslips', () => {
  const me = currentUserId();
  if (!me) return fail(401, 'Please log in');
  const rows = isAdmin() ? PAYSLIPS : PAYSLIPS.filter((p) => ownerOf(p) === me);
  return ok(rows, 'All payslips Fetched Successfully');
});

on('GET', '/api/payslips/:payslipId', ({ params }) => {
  const me = currentUserId();
  if (!me) return fail(401, 'Please log in');
  const row = PAYSLIPS.find((p) => p._id === params.payslipId);
  if (!row || (!isAdmin() && ownerOf(row) !== me)) return fail(404, 'Not found');
  return ok(row, 'Payslip fetched');
});
