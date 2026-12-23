import { amount, deductionsOf, earningsOf, payslipEmployee, type Payslip } from '../api/payslips';
import { formatMonth } from '../lib/format';
import { roles } from '../theme/tokens';

// The payslip as printable HTML for expo-print. Mirrors the web template's layout and wording
// (src/features/payslips/payslip-template.tsx): the red letterhead band with the company name,
// CIN / GSTIN and the period, Employee Details and Account Details, the Earnings / Deductions
// table, the totals block and the contact footer. Colours are the HRMS theme's
// (src/theme/tokens.ts) instead of the template's #d82c2c. Two template quirks are NOT carried
// over: the literal "₹2" before ESI and the bare "₹" earnings (the app prints the stored values).

const RED = roles.light.primary;
const INK = roles.light.ink;
const MUTED = roles.light['ink-2'];
const LINE = '#dbdfea';

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** "₹25,000.00", Indian grouping. */
const rupees = (v: string | number | null | undefined) =>
  `₹${amount(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function payslipHtml(p: Payslip): string {
  const e = payslipEmployee(p);
  const earnings = earningsOf(p);
  const deductions = deductionsOf(p);
  const rows = Math.max(earnings.length, deductions.length);
  const body = Array.from({ length: rows }, (_, i) => {
    const a = earnings[i];
    const d = deductions[i];
    return `<tr>
      <td>${a ? esc(a.label) : ''}</td><td>${a ? rupees(a.value) : ''}</td>
      <td>${d ? esc(d.label) : ''}</td><td class="r">${d ? rupees(d.value) : ''}</td>
    </tr>`;
  }).join('');

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { margin: 24px; }
  * { box-sizing: border-box; }
  body { font-family: 'Poppins', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: ${MUTED}; font-size: 13px; line-height: 1.6; margin: 0; }
  .band { position: relative; height: 96px; display: flex; align-items: center; justify-content: space-between; overflow: hidden; }
  .band .shape { position: absolute; right: -80px; top: 0; height: 100%; width: 68%; background: ${RED}; transform: skewX(35deg); }
  .brand { font-size: 26px; font-weight: 800; letter-spacing: -0.5px; color: ${INK}; z-index: 1; }
  .brand span { color: ${RED}; }
  .company { position: relative; z-index: 1; color: #ffffff; font-size: 20px; font-weight: 700; text-transform: uppercase; text-align: right; max-width: 60%; }
  .ids { position: relative; display: flex; justify-content: space-between; align-items: center; margin: 12px 0 24px; height: 44px; overflow: hidden; }
  .ids .shape { position: absolute; right: -60px; top: 0; height: 100%; width: 56%; background: ${RED}; transform: skewX(35deg); }
  .ids b { color: #000000; }
  .period { position: relative; z-index: 1; color: #ffffff; font-weight: 700; }
  .details { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 28px; }
  .details h4 { margin: 0 0 4px; color: ${INK}; font-size: 13px; }
  .details p { margin: 0; }
  .details b { color: ${INK}; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; color: ${INK}; font-weight: 600; padding: 10px 14px; border-top: 1px solid ${LINE}; }
  td { padding: 10px 14px; border-top: 1px solid ${LINE}; vertical-align: top; }
  .r { text-align: right; }
  .totals { width: 46%; margin-left: auto; margin-top: -1px; }
  .totals td { font-weight: 700; color: ${INK}; background: #f5f6fa; }
  .totals tr.net td { background: ${INK}; color: #ffffff; font-size: 15px; }
  footer { margin-top: 64px; border-top: 1px solid ${LINE}; padding-top: 12px; text-align: center; font-size: 12px; }
  footer span { color: ${RED}; }
</style></head>
<body>
  <div class="band">
    <div class="brand">Wind<span>zard</span></div>
    <div class="shape"></div>
    <div class="company">Windzard Technologies Private Limited</div>
  </div>
  <div class="ids">
    <div><b>CIN: U51909TN2019PTC133187</b><br /><b>GSTIN: 33AACCW5651JIZ7</b></div>
    <div class="shape"></div>
    <div class="period">PAYSLIP Period: ${esc(formatMonth(p.payslipDateAndTime))}</div>
  </div>
  <div class="details">
    <div>
      <h4>Employee Details:-</h4>
      <p><b>Name:</b> ${esc(e.name)}<br />
      <b>Employee ID:</b> ${esc(e.employeeId)}<br />
      <b>Designation:</b> ${esc(e.designation)}<br />
      <b>Location:</b> ${esc(e.location)}<br />
      <b>Shift:</b> ${esc(e.shift)}</p>
    </div>
    <div>
      <h4>Account Details:-</h4>
      <p><b>Pan No:</b> ${esc(e.panNumber)}<br />
      <b>PF. No:</b> ${esc(e.pfNumber)}<br />
      <b>Bank Name:</b> ${esc(e.bankName)}<br />
      <b>Account No:</b> ${esc(e.accountNumber)}</p>
    </div>
  </div>
  <table>
    <thead><tr><th>Earnings</th><th>Amount</th><th>Deductions</th><th class="r">Amount</th></tr></thead>
    <tbody>${body}</tbody>
  </table>
  <table class="totals">
    <tr><td>Total Amount Paid</td><td class="r">${rupees(p.totalEarnings)}</td></tr>
    <tr><td>Total Deductions</td><td class="r">${rupees(p.totalDeductions)}</td></tr>
    <tr class="net"><td>Total Earnings</td><td class="r">${rupees(p.netEarnings)}</td></tr>
  </table>
  <footer><span>●</span> windzardtechnologies.com | <span>●</span> +91 9150656757 | <span>●</span> info@windzardtechnologies.com</footer>
</body></html>`;
}
