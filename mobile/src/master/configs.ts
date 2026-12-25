import type { MasterConfig, Row, Values } from './types';

// The web's master-data screens, field for field (src/features/master-data/configs.tsx and
// src/features/notices-events/configs.tsx). Labels are the web's, including its quirks
// ("Select State ", "notice Name", "EventName"), so both apps read the same.

const nameOf = (value: unknown) => (value && typeof value === 'object' ? String((value as { name?: unknown }).name ?? '') : '');
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const idOf = (v: unknown) => (v && typeof v === 'object' ? str((v as { _id?: unknown })._id) : str(v));
const ids = (v: unknown) => (Array.isArray(v) ? v.map(idOf).filter(Boolean) : []);
const join = (...parts: (string | undefined)[]) => parts.filter((p) => p && p.trim()).join(' · ') || undefined;

/** A stored datetime as the web's datetime-local value ("yyyy-MM-ddTHH:mm", IST wall time). */
export function wallTime(value: unknown): string {
  const raw = str(value);
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(raw)) return raw.slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw}T00:00`;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? '' : new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16);
}

const stateOptions = { endpoint: '/api/states', value: (d: Row) => d._id, label: (d: Row) => nameOf(d) };
const cityOptions = { endpoint: '/api/cities', value: (d: Row) => d._id, label: (d: Row) => nameOf(d) };
const departmentOptions = { endpoint: '/api/departments', value: (d: Row) => d._id, label: (d: Row) => nameOf(d) };
const clientOptions = { endpoint: '/api/clients', value: (d: Row) => d._id, label: (d: Row) => str(d.clientName) };

export const statesConfig: MasterConfig = {
  endpoint: '/api/states',
  module: 'HR-ORG',
  title: 'States',
  subtitle: 'Locations',
  icon: 'pin',
  modalTitle: { create: 'Create State', update: 'Update State' },
  sort: 'name',
  fields: [{ name: 'name', label: 'Name', kind: 'text', required: true }],
  rowTitle: (r) => str(r.name),
};

export const citiesConfig: MasterConfig = {
  endpoint: '/api/cities',
  module: 'HR-ORG',
  title: 'Cities',
  subtitle: 'Locations',
  icon: 'pin',
  modalTitle: { create: 'Create City', update: 'Update City' },
  sort: 'name',
  fields: [
    { name: 'name', label: 'City Name', kind: 'text', required: true },
    { name: 'state', label: 'Select State', kind: 'select', placeholder: 'Select a State name', options: stateOptions, quickAdd: () => statesConfig },
  ],
  rowTitle: (r) => str(r.name),
  rowSubtitle: (r) => nameOf(r.state) || undefined,
};

export const departmentsConfig: MasterConfig = {
  endpoint: '/api/departments',
  module: 'HR-ORG',
  title: 'Departments',
  icon: 'briefcase',
  modalTitle: { create: 'Create Department', update: 'Update Department' },
  sort: 'name',
  fields: [
    { name: 'name', label: 'Dept Name', kind: 'text', required: true },
    { name: 'description', label: 'Description', kind: 'text' },
    { name: 'deptCode', label: 'Dept Code', kind: 'text', required: true },
  ],
  rowTitle: (r) => str(r.name),
  rowSubtitle: (r) => str(r.description) || undefined,
  rowMeta: (r) => (r.deptCode ? `Code ${str(r.deptCode)}` : undefined),
};

export const designationsConfig: MasterConfig = {
  endpoint: '/api/designations',
  module: 'HR-ORG',
  title: 'Designations',
  icon: 'user',
  modalTitle: { create: 'Create Designation', update: 'Update Designation' },
  sort: 'name',
  fields: [
    { name: 'name', label: 'Name', kind: 'text', required: true },
    { name: 'description', label: 'Description', kind: 'text' },
  ],
  rowTitle: (r) => str(r.name),
  rowSubtitle: (r) => str(r.description) || undefined,
  rowMeta: (r) => str(r.slug) || undefined,
  // slug computed client-side exactly as the web's DesignationForm
  toPayload: (v) => ({ ...v, slug: str(v.name).replace(/\s+/g, '-').toLowerCase().trim() }),
};

export const experiencesConfig: MasterConfig = {
  endpoint: '/api/experiences',
  module: 'TK-MST',
  title: 'Experiences',
  subtitle: 'Tasks',
  icon: 'briefcase',
  modalTitle: { create: 'Create Experience', update: 'Update Experience' },
  sort: 'name',
  fields: [
    { name: 'name', label: 'Name', kind: 'text', required: true },
    { name: 'description', label: 'Description', kind: 'text' },
  ],
  rowTitle: (r) => str(r.name),
  rowSubtitle: (r) => str(r.description) || undefined,
};

export const taskStatusConfig: MasterConfig = {
  endpoint: '/api/status',
  module: 'TK-MST',
  title: 'Status',
  subtitle: 'Task statuses',
  icon: 'task',
  modalTitle: { create: 'Create Status', update: 'Update Status' },
  sort: 'name',
  fields: [
    { name: 'name', label: 'Status', kind: 'text', required: true },
    { name: 'description', label: 'Description', kind: 'text' },
    // `department` holds the department NAME, not a reference (legacy shape)
    {
      name: 'departments',
      label: 'Departments',
      kind: 'select',
      placeholder: 'Select a Department',
      options: { endpoint: '/api/departments', value: (d) => nameOf(d), label: (d) => nameOf(d) },
      quickAdd: () => departmentsConfig,
    },
  ],
  rowTitle: (r) => str(r.name),
  rowSubtitle: (r) => join(str(r.department), str(r.description)),
  rowMeta: (r) => str(r.slug) || undefined,
  toFormValues: (r) => ({ name: str(r.name), description: str(r.description), departments: str(r.department) }),
  // the web's StatusForm body; the server lowercases and re-slugs
  toPayload: (v) => ({ ...v, slug: str(v.name).replace(/\s+/g, ''), department: v.departments }),
};

export const salesStatusConfig: MasterConfig = {
  endpoint: '/api/sales-tasks/status',
  module: 'SL-MST',
  title: 'Sales Status',
  subtitle: 'Sale Tasks',
  icon: 'chart',
  modalTitle: { create: 'Create Status', update: 'Update Status' },
  sort: 'name',
  fields: [
    { name: 'name', label: 'Status', kind: 'text', required: true },
    { name: 'description', label: 'Description', kind: 'text' },
  ],
  rowTitle: (r) => str(r.name).toUpperCase(),
  rowSubtitle: (r) => str(r.description) || undefined,
  rowMeta: (r) => str(r.slug) || undefined,
  toPayload: (v) => ({ ...v, slug: str(v.name).replace(/\s+/g, '').trim() }),
};

export const clientsConfig: MasterConfig = {
  endpoint: '/api/clients',
  module: 'SL-MST',
  title: 'Clients',
  icon: 'briefcase',
  modalTitle: { create: 'Create Client', update: 'Update Client' },
  searchPlaceholder: 'Search clients',
  sort: 'clientName',
  fields: [
    { name: 'clientName', label: 'Company Name', kind: 'text', required: true },
    { name: 'clientIndustry', label: 'Industry', kind: 'text' },
    { name: 'email', label: 'Email', kind: 'email' },
    { name: 'mobile', label: 'Mobile', kind: 'phone' },
    { name: 'address1', label: 'Address 1', kind: 'text' },
    { name: 'address2', label: 'Address 2', kind: 'text' },
    { name: 'pincode', label: 'Pincode', kind: 'pincode' },
    { name: 'state', label: 'Select State', kind: 'select', placeholder: 'Select a State', options: stateOptions, quickAdd: () => statesConfig },
    { name: 'city', label: 'Select City', kind: 'select', placeholder: 'Select a City', options: cityOptions, quickAdd: () => citiesConfig },
  ],
  rowTitle: (r) => str(r.clientName),
  rowSubtitle: (r) => join(str(r.clientIndustry), nameOf(r.city)),
  rowMeta: (r) => join(str(r.email), str(r.mobile)),
};

/* ---------- forms used by the existing Holidays / Notices / Events screens ---------- */

export const holidaysConfig: MasterConfig = {
  endpoint: '/api/holidays',
  module: 'LV-POL',
  title: 'Holidays',
  icon: 'calendar',
  modalTitle: { create: 'Create Holiday', update: 'Update Holiday' },
  sort: 'date',
  fields: [
    { name: 'date', label: 'Date', kind: 'datetime', required: true, notPast: true },
    // a holiday is one date: a range is saved as one holiday per day (createMany below)
    { name: 'toDate', label: 'To date (more days)', kind: 'date', placeholder: 'Only one day', createOnly: true, notBefore: 'date' },
    {
      name: 'user',
      label: 'Created By',
      kind: 'select',
      placeholder: 'Created By',
      required: true,
      options: { endpoint: '/api/users/allusers', value: (d) => d._id, label: (d) => str(d.email) },
    },
    { name: 'reason', label: 'Reason', kind: 'text' },
  ],
  rowTitle: (r) => str(r.reason) || 'Holiday',
  toFormValues: (r) => ({ date: wallTime(r.date), user: idOf(r.user), reason: str(r.reason) }),
  toPayload: ({ toDate: _to, ...v }) => v,
  createMany: ({ toDate, ...v }) => {
    const [from = '', time = '09:00'] = str(v.date).split('T');
    const to = str(toDate);
    if (!to || to <= from) return [v];
    const out: Record<string, unknown>[] = [];
    for (let d = new Date(`${from}T00:00:00Z`); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
      out.push({ ...v, date: `${d.toISOString().slice(0, 10)}T${time}` });
    }
    return out;
  },
  alsoInvalidate: [['holidays']],
};

const noticeEventValues = (r: Row): Values => ({
  name: str(r.name),
  description: str(r.description),
  reason: str(r.reason),
  departments: ids(r.departments),
  clients: ids(r.clients),
});

// Files are not offered on the phone: an edit leaves `files` out of the body, which keeps the
// stored attachments (schemas.ts: an absent key is never cleared).
export const noticesConfig: MasterConfig = {
  endpoint: '/api/notices',
  module: 'CM-NTC',
  title: 'All Notices',
  subtitle: 'Notices',
  icon: 'megaphone',
  modalTitle: { create: 'Create notice', update: 'Update notice' },
  fields: [
    { name: 'name', label: 'notice Name', kind: 'text', required: true },
    { name: 'description', label: 'Description', kind: 'text' },
    { name: 'reason', label: 'Notice Details', kind: 'multiline' },
    { name: 'departments', label: 'Departments', kind: 'multiselect', placeholder: 'Select a Department', options: departmentOptions },
    { name: 'clients', label: 'Clients', kind: 'multiselect', placeholder: 'Select Clients', options: clientOptions },
  ],
  rowTitle: (r) => str(r.name),
  toFormValues: noticeEventValues,
  alsoInvalidate: [['notices']],
};

export const eventsConfig: MasterConfig = {
  endpoint: '/api/events',
  module: 'CM-NTC',
  title: 'All Events',
  subtitle: 'Notices',
  icon: 'gift',
  modalTitle: { create: 'Create event', update: 'Update event' },
  fields: [
    { name: 'name', label: 'EventName', kind: 'text', required: true },
    { name: 'description', label: 'Description', kind: 'text' },
    { name: 'eventDate', label: 'Event Date', kind: 'datetime', notPast: true },
    { name: 'reason', label: 'Event Details', kind: 'multiline' },
    { name: 'clients', label: 'Clients', kind: 'multiselect', placeholder: 'Select Clients', options: clientOptions },
    { name: 'departments', label: 'Departments', kind: 'multiselect', placeholder: 'Select Departments', options: departmentOptions },
  ],
  rowTitle: (r) => str(r.name),
  toFormValues: (r) => ({ ...noticeEventValues(r), eventDate: wallTime(r.eventDate) }),
  alsoInvalidate: [['events']],
};
