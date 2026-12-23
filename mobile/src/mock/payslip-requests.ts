import { DEMO_ACCOUNTS, DEMO_COLLEAGUES, istAt, istDay } from './db';
import { requestResource } from './leave';
import { mockId } from './router';

// Demo engine for /api/payslip-requests (hr-records.ts payslipRequests): an employee asks for a
// month's payslip; PY-REQ:approve decides it (status, remarks, approver, attached payslip).

const [priya, arun] = DEMO_ACCOUNTS.map((x) => x.user._id);
const [karthik, divya] = DEMO_COLLEAGUES.map((x) => x._id);

/** First day of the month `back` months ago, as the model stores a "yyyy-mm" period. */
function monthStart(back: number): string {
  const today = istDay(0);
  const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString();
}

function req(who: string, back: number, status: 'inprocessing' | 'yes' | 'no', remarks: string, createdOffset: number) {
  const created = istAt(istDay(createdOffset), '11:40');
  return {
    _id: mockId(),
    requestedBy: who,
    payslipPeriod: monthStart(back),
    status,
    remarks,
    approvedBy: status === 'inprocessing' ? null : arun,
    payslip: null,
    createdAt: created,
    updatedAt: created,
  };
}

requestResource({
  base: '/api/payslip-requests',
  module: 'PY-REQ',
  self: 'SS-PSL',
  statusField: 'status',
  approvalFields: ['status', 'approvedBy', 'payslip'],
  required: [['payslipPeriod', 'Payslip month is required']],
  fields: ['requestedBy', 'payslipPeriod', 'status', 'remarks', 'approvedBy', 'payslip'],
  defaults: { status: 'inprocessing', remarks: 'nil', approvedBy: null, payslip: null },
  messages: {
    list: 'All Payslips Requests Fetched Successfully',
    owner: 'All Payslips Requests Fetched Successfully',
    create: 'Payslip Requests Created Successfully',
    update: 'Payslip Requests Updated Successfully',
    delete: 'Payslip Request deleted successfully',
  },
  seed: () =>
    [
      req(priya!, 1, 'inprocessing', 'nil', -2),
      req(priya!, 3, 'yes', 'Shared on email as well', -70),
      req(priya!, 5, 'no', 'Payslip already issued for this month', -130),
      req(karthik!, 1, 'inprocessing', 'nil', -1),
      req(divya!, 2, 'inprocessing', 'nil', -4),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
});
