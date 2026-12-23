import { can } from '../lib/can';
import { currentAccount, DEMO_ACCOUNTS, DEMO_COLLEAGUES, istAt, istDay, userRef } from './db';
import { fail, mockId, ok, on, type MockRequest } from './router';

// Demo engine for /api/leave-requests, with the web's rules (src/server/crud/resource-route.ts +
// hr-records.ts leaveRequests). `requestResource` is shared with payslip-requests.ts: both are
// "owner" resources with approval fields.

type Row = Record<string, unknown> & { _id: string; createdAt: string; updatedAt: string };

export type RequestResourceConfig = {
  base: string;
  module: string; // LV-REQ / PY-REQ
  self: string; // SS-LV / SS-PSL
  statusField: string; // approvalStatus / status
  approvalFields: readonly string[];
  /** Fields a create must carry: [field, message]. */
  required: readonly (readonly [string, string])[];
  /** Fields a body may carry (anything else is dropped, as the zod schema strips it). */
  fields: readonly string[];
  defaults: Record<string, unknown>;
  messages: { list: string; owner: string; create: string; update: string; delete: string };
  seed: () => Row[];
};

const NOT_YOURS = 'You do not have permission to access this record';
const forbidden = (module: string, action: string) => fail(403, `You do not have permission (${module}:${action})`);

export function requestResource(cfg: RequestResourceConfig) {
  let rows: Row[] | null = null;
  const all = () => (rows ??= cfg.seed());

  const me = () => currentAccount();
  const view = (r: Row) => ({
    ...r,
    requestedBy: typeof r.requestedBy === 'string' ? userRef(r.requestedBy) : r.requestedBy,
    approvedBy: typeof r.approvedBy === 'string' && r.approvedBy ? userRef(r.approvedBy) : (r.approvedBy ?? null),
  });
  const newestFirst = (a: Row, b: Row) => b.createdAt.localeCompare(a.createdAt);
  const pending = (v: unknown) => v !== 'yes' && v !== 'no';
  const pick = (body: unknown) => {
    const src = (body ?? {}) as Record<string, unknown>;
    return Object.fromEntries(cfg.fields.filter((f) => src[f] !== undefined).map((f) => [f, src[f]]));
  };

  function statusFilter(q: URLSearchParams) {
    const wanted = (q.get('status') ?? '')
      .split(',')
      .map((v) => v.trim().toLowerCase())
      .filter((v) => ['inprocessing', 'yes', 'no'].includes(v));
    if (!wanted.length) return () => true;
    return (r: Row) => wanted.some((w) => (w === 'inprocessing' ? pending(r[cfg.statusField]) : r[cfg.statusField] === w));
  }

  on('GET', cfg.base, ({ query }: MockRequest) => {
    const a = me();
    if (!a) return fail(401, 'Please log in');
    const everyone = can(a.access, cfg.module, 'view');
    if (!everyone && !can(a.access, cfg.self, 'view')) return forbidden(cfg.module, 'view');
    const keep = statusFilter(query);
    const list = all()
      .filter((r) => everyone || r.requestedBy === a.user._id)
      .filter(keep)
      .sort(newestFirst)
      .map(view);
    return ok(list, cfg.messages.list);
  });

  // §7 quirk: the segment is a USER id for GET…
  on('GET', `${cfg.base}/:id`, ({ params }: MockRequest) => {
    const a = me();
    if (!a) return fail(401, 'Please log in');
    if (!can(a.access, cfg.module, 'view')) {
      if (!can(a.access, cfg.self, 'view')) return forbidden(cfg.module, 'view');
      if (params.id !== a.user._id) return fail(403, NOT_YOURS);
    }
    return ok(all().filter((r) => r.requestedBy === params.id).sort(newestFirst).map(view), cfg.messages.owner);
  });

  on('POST', cfg.base, ({ body }: MockRequest) => {
    const a = me();
    if (!a) return fail(401, 'Please log in');
    const scope = can(a.access, cfg.module, 'create') ? 'all' : can(a.access, cfg.self, 'create') ? 'own' : null;
    if (!scope) return forbidden(cfg.module, 'create');
    let data = pick(body);
    for (const [field, message] of cfg.required) {
      const v = data[field];
      if (typeof v !== 'string' || !v.trim()) return fail(400, message);
    }
    if (scope === 'own') {
      data = Object.fromEntries(Object.entries(data).filter(([k]) => k !== 'requestedBy' && !cfg.approvalFields.includes(k)));
      data.requestedBy = a.user._id;
    } else if (!can(a.access, cfg.module, 'approve')) {
      data = Object.fromEntries(Object.entries(data).filter(([k]) => !cfg.approvalFields.includes(k)));
    }
    const now = new Date().toISOString();
    const row: Row = { ...cfg.defaults, requestedBy: a.user._id, ...data, _id: mockId(), createdAt: now, updatedAt: now };
    all().unshift(row);
    return ok(view(row), cfg.messages.create);
  });

  on('PUT', cfg.base, ({ body }: MockRequest) => {
    const a = me();
    if (!a) return fail(401, 'Please log in');
    const canEdit = can(a.access, cfg.module, 'edit');
    const canApprove = can(a.access, cfg.module, 'approve');
    const selfEdit = can(a.access, cfg.self, 'edit');
    if (!canEdit && !canApprove && !selfEdit) return forbidden(cfg.module, 'edit');
    const id = (body as { _id?: unknown } | null)?._id;
    if (typeof id !== 'string' || !/^[0-9a-f]{24}$/i.test(id)) return fail(400, 'A valid id is required');
    const row = all().find((r) => r._id === id);
    if (!row) return fail(404, 'Record not found');

    const data = pick(body);
    const isApproval = (k: string) => cfg.approvalFields.includes(k);
    const allowed = new Set<string>();
    if (canEdit) Object.keys(data).filter((k) => !isApproval(k)).forEach((k) => allowed.add(k));
    if (canApprove) Object.keys(data).filter(isApproval).forEach((k) => allowed.add(k));
    let ownRow = false;
    if (!canEdit && selfEdit) {
      ownRow = row.requestedBy === a.user._id;
      if (ownRow) Object.keys(data).filter((k) => k !== 'requestedBy' && !isApproval(k)).forEach((k) => allowed.add(k));
      else if (!canApprove) return fail(403, NOT_YOURS);
    }
    const sent = Object.keys(data);
    const update = Object.fromEntries(Object.entries(data).filter(([k]) => allowed.has(k)));
    if (!ownRow && sent.length && !Object.keys(update).length) {
      return sent.some(isApproval) && !canApprove ? forbidden(cfg.module, 'approve') : forbidden(cfg.module, 'edit');
    }
    Object.assign(row, update, { updatedAt: new Date().toISOString() });
    return ok(view(row), cfg.messages.update);
  });

  // …and a RECORD id for DELETE.
  on('DELETE', `${cfg.base}/:id`, ({ params }: MockRequest) => {
    const a = me();
    if (!a) return fail(401, 'Please log in');
    const row = all().find((r) => r._id === params.id);
    if (!row) return fail(404, 'Record not found');
    if (!can(a.access, cfg.module, 'delete')) {
      if (!can(a.access, cfg.self, 'delete')) return forbidden(cfg.module, 'delete');
      if (row.requestedBy !== a.user._id) return fail(403, NOT_YOURS);
      if (row[cfg.statusField] !== 'inprocessing') {
        return fail(403, 'A request can be withdrawn only while it is In Processing');
      }
    }
    rows = all().filter((r) => r !== row);
    return ok(null, cfg.messages.delete);
  });
}

// ── Seed ──────────────────────────────────────────────────────────────────────────────────

const [priya, arun] = DEMO_ACCOUNTS.map((x) => x.user._id);
const [karthik, divya, suresh] = DEMO_COLLEAGUES.map((x) => x._id);

function leave(
  who: string,
  fromOffset: number,
  days: number,
  reason: string,
  status: 'inprocessing' | 'yes' | 'no',
  remarks = 'nil',
  createdOffset = fromOffset - 5,
): Row {
  const start = istDay(fromOffset);
  const end = istDay(fromOffset + days - 1);
  const created = istAt(istDay(createdOffset), '10:15');
  return {
    _id: mockId(),
    requestedBy: who,
    startDate: istAt(start, '09:30'),
    endDate: istAt(end, '18:30'),
    reason,
    approvalStatus: status,
    approvalRemarks: remarks,
    approvedBy: status === 'inprocessing' ? null : arun,
    createdAt: created,
    updatedAt: created,
  };
}

requestResource({
  base: '/api/leave-requests',
  module: 'LV-REQ',
  self: 'SS-LV',
  statusField: 'approvalStatus',
  approvalFields: ['approvalStatus', 'approvalRemarks', 'approvedBy'],
  required: [
    ['startDate', 'Start date is required'],
    ['endDate', 'End date is required'],
    ['reason', 'Reason is required'],
  ],
  fields: ['requestedBy', 'startDate', 'endDate', 'reason', 'approvalStatus', 'approvalRemarks', 'approvedBy'],
  defaults: { reason: 'nil', approvalStatus: 'inprocessing', approvalRemarks: 'nil', approvedBy: null },
  messages: {
    list: 'All Client Fetched Successfully',
    owner: 'All Leave Requests By You Fetched Successfully',
    create: 'Leave Requests created successfully',
    update: 'Leave Request Updated Successfully',
    delete: 'Leave Request deleted successfully',
  },
  seed: () =>
    [
      leave(priya!, 3, 2, 'Sister’s wedding in Madurai', 'inprocessing', 'nil', -1),
      leave(priya!, -12, 1, 'Fever, doctor advised rest', 'yes', 'Get well soon'),
      leave(priya!, -40, 3, 'Family trip to Ooty', 'yes', 'Approved, hand over pending designs'),
      leave(priya!, -65, 1, 'Personal work', 'no', 'Release week, please reschedule'),
      leave(karthik!, 1, 1, 'Bank work and passport appointment', 'inprocessing', 'nil', -2),
      leave(divya!, 6, 3, 'Pongal at native place', 'inprocessing', 'nil', -1),
      leave(suresh!, -3, 1, 'Child’s school function', 'yes', 'Approved'),
      leave(karthik!, -20, 2, 'Moving house', 'no', 'Sprint deadline, take next week'),
      leave(arun!, -30, 1, 'Medical check-up', 'yes', 'Approved'),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
});
