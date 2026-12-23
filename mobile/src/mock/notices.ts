import type { CompanyEvent, Holiday, Notice } from '../api/notices';
import { currentAccount, DEMO_ACCOUNTS, istAt, istDay } from './db';
import { fail, mockId, ok, on, type MockRequest } from './router';

// Demo notices, events and holidays, answering /api/notices, /api/events and /api/holidays
// exactly as the web's shared CRUD route does (src/server/crud/resource-route.ts):
//   - the whole list without page/limit; with either, `total`, `page` and `limit` are added;
//   - `q` searches name/description/reason (holidays: date/reason), literally, case-insensitive;
//   - `sort=field[.desc]` on the config's sort fields, else newest first (createdAt desc);
//   - every signed-in person may list them (readAll "authenticated").
// Dates are relative to today so the demo always has upcoming and past items.

const daysAgo = (n: number, hhmm = '10:00') => istAt(istDay(-n), hhmm);

const NOTICES: Notice[] = [
  {
    name: 'Office closed for Christmas',
    description:
      'The office will remain closed on Friday, 25 December for Christmas. Work from home is not expected on that day. Regular working hours resume on Saturday as per the roster.',
    reason: 'Holiday',
    files: ['required'],
    createdAt: daysAgo(1, '09:30'),
  },
  {
    name: 'Year-end appraisal forms',
    description:
      'Please submit your self-appraisal form for the year 2026 before 31 December. Reporting managers will schedule one-to-one reviews during the first two weeks of January.',
    reason: 'HR',
    files: ['https://windzard-demo.example/files/appraisal-form-2026.pdf'],
    createdAt: daysAgo(3, '11:15'),
  },
  {
    name: 'Updated leave policy',
    description:
      'From 1 January 2027 casual leave requests must be raised at least two working days in advance from the HRMS. Sick leave of more than two days needs a medical certificate attached to the request.',
    reason: 'Policy',
    files: ['https://windzard-demo.example/files/leave-policy-2027.pdf', 'required'],
    createdAt: daysAgo(6, '15:40'),
  },
  {
    name: 'Fire safety drill',
    description:
      'A fire safety drill will be conducted on the 3rd floor this Saturday at 11:30 AM. Everyone present in the office must assemble at the parking area when the alarm sounds.',
    reason: 'Safety',
    files: ['required'],
    createdAt: daysAgo(9, '10:05'),
  },
  {
    name: 'Payslips for November released',
    description:
      'Payslips for November 2026 are now available under Payslips. Raise a payslip request if you find any difference in the amounts.',
    reason: 'Payroll',
    files: ['required'],
    createdAt: daysAgo(14, '17:20'),
  },
  {
    name: 'New biometric attendance',
    description:
      'Office In and Office Out can now be punched from the Windzard HRMS mobile app inside the office premises. The old register will be removed by the end of the month.',
    reason: 'Attendance',
    files: ['required'],
    createdAt: daysAgo(20, '12:00'),
  },
  {
    name: 'Health insurance renewal',
    description:
      'The group health insurance policy has been renewed. Employees can add dependants by sending the details to the HR team before the 15th.',
    reason: 'Benefits',
    files: ['https://windzard-demo.example/files/insurance-cover-note.pdf'],
    createdAt: daysAgo(27, '14:30'),
  },
  {
    name: 'Deepavali sweets distribution',
    description: 'Sweet boxes will be distributed at the reception from 3 PM. Collect yours with your employee ID card.',
    reason: 'Celebration',
    files: ['required'],
    createdAt: daysAgo(46, '13:00'),
  },
].map((n) => ({ _id: mockId(), departments: [], clients: [], updatedAt: n.createdAt, ...n }));

const EVENTS: CompanyEvent[] = [
  {
    name: 'Christmas celebration',
    description: 'Cake cutting, secret Santa and a short games session in the cafeteria.',
    reason: 'Cafeteria, 3rd floor · Dress code: red or white',
    eventDate: istAt(istDay(1), '16:00'),
  },
  {
    name: 'Annual Day 2027',
    description: 'Awards for the year, cultural programmes by the teams and dinner.',
    reason: 'Hotel Savera, Mylapore · 6:00 PM onwards',
    eventDate: istAt(istDay(17), '18:00'),
  },
  {
    name: 'Pongal celebration',
    description: 'Traditional Pongal cooking, kolam contest and lunch for everyone.',
    reason: 'Office terrace · Traditional wear',
    eventDate: istAt(istDay(22), '10:30'),
  },
  {
    name: 'Team outing',
    description: 'A day out with all the teams: games, lunch and a boat ride.',
    reason: 'Muttukadu Boat House',
    eventDate: istAt(istDay(-45), '09:00'),
  },
  {
    name: 'Deepavali celebration',
    description: 'Lamp lighting, sweets and a photo booth at the reception.',
    reason: 'Reception area',
    eventDate: istAt(istDay(-47), '15:00'),
  },
].map((e, i) => ({ _id: mockId(), files: ['true'], departments: [], clients: [], createdAt: daysAgo(60 - i * 7), ...e }));

/*
 * Company holidays for 2026 and 2027 (Tamil Nadu list). Demo dates: festival days that follow
 * the lunar calendar are approximate — confirm against the company's published list.
 * Stored as the web's datetime field stores them: "yyyy-MM-ddTHH:mm".
 */
const HOLIDAY_DAYS: [string, string][] = [
  ['2026-01-01', "New Year's Day"],
  ['2026-01-15', 'Pongal'],
  ['2026-01-16', 'Thiruvalluvar Day'],
  ['2026-01-26', 'Republic Day'],
  ['2026-04-14', 'Tamil New Year'],
  ['2026-05-01', 'May Day'],
  ['2026-08-15', 'Independence Day'],
  ['2026-09-14', 'Vinayagar Chathurthi'],
  ['2026-10-02', 'Gandhi Jayanthi'],
  ['2026-10-19', 'Ayudha Pooja'],
  ['2026-11-08', 'Deepavali'],
  ['2026-12-25', 'Christmas'],
  ['2027-01-01', "New Year's Day"],
  ['2027-01-15', 'Pongal'],
  ['2027-01-16', 'Thiruvalluvar Day'],
  ['2027-01-26', 'Republic Day'],
  ['2027-04-14', 'Tamil New Year'],
  ['2027-05-01', 'May Day'],
  ['2027-08-15', 'Independence Day'],
  ['2027-09-04', 'Vinayagar Chathurthi'],
  ['2027-10-02', 'Gandhi Jayanthi'],
  ['2027-10-08', 'Ayudha Pooja'],
  ['2027-10-29', 'Deepavali'],
  ['2027-12-25', 'Christmas'],
];

const admin = DEMO_ACCOUNTS.find((a) => a.access.superAdmin)?.user;
const HOLIDAYS: Holiday[] = HOLIDAY_DAYS.map(([day, reason], i) => ({
  _id: mockId(),
  date: `${day}T00:00`,
  reason,
  user: admin ? { _id: admin._id, email: admin.email, firstName: admin.firstName, lastName: admin.lastName } : null,
  createdAt: istAt('2025-12-01', `${String(9 + (i % 8)).padStart(2, '0')}:00`),
}));

type Row = { _id: string; createdAt?: string; [k: string]: unknown };

/** The shared list behaviour of resource-route.ts GET. */
function list(
  req: MockRequest,
  rows: readonly Row[],
  { searchFields, sortFields, message }: { searchFields: string[]; sortFields: Record<string, string>; message: string },
) {
  if (!currentAccount()) return fail(401, 'Please log in');
  const q = (req.query.get('q') ?? '').trim().toLowerCase();
  let out = q
    ? rows.filter((r) => searchFields.some((f) => String(r[f] ?? '').toLowerCase().includes(q)))
    : [...rows];
  const sort = req.query.get('sort') ?? '';
  const field = sortFields[sort.replace(/\.(asc|desc)$/, '')];
  const dir = sort.endsWith('.desc') ? -1 : 1;
  out = field
    ? out.sort((a, b) => String(a[field] ?? '').localeCompare(String(b[field] ?? '')) * dir)
    : out.sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
  const paged = req.query.has('page') || req.query.has('limit');
  if (!paged) return ok(out, message);
  const page = Math.max(1, Number.parseInt(req.query.get('page') ?? '1', 10) || 1);
  const limit = Math.max(1, Number.parseInt(req.query.get('limit') ?? '10', 10) || 10);
  return ok(out.slice((page - 1) * limit, page * limit), message, { total: out.length, page, limit });
}

on('GET', '/api/notices', (req) =>
  list(req, NOTICES, {
    searchFields: ['name', 'description', 'reason'],
    sortFields: { name: 'name' },
    message: 'All Notices Fetched Successfully',
  }),
);

on('GET', '/api/events', (req) =>
  list(req, EVENTS, {
    searchFields: ['name', 'description', 'reason'],
    sortFields: { name: 'name', eventDate: 'eventDate' },
    message: 'All Events Fetched Successfully',
  }),
);

on('GET', '/api/holidays', (req) =>
  list(req, HOLIDAYS, {
    searchFields: ['date', 'reason'],
    sortFields: { date: 'date', reason: 'reason' },
    message: 'All Holidays Fetched Successfully',
  }),
);
