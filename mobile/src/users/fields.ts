import type { KeyboardTypeOptions } from 'react-native';

// The user form, copied from the web (src/features/users/fields.ts, required-fields.ts and
// src/fields/kinds.ts): the same sections, labels, option values and messages, the same
// per-kind filters / caps / formats, and the same list of fields that actually block a save.
// Option labels drop the legacy leading space the web keeps for antd.

export type Kind =
  | 'name'
  | 'code'
  | 'text'
  | 'notes'
  | 'email'
  | 'phone'
  | 'integer'
  | 'amount'
  | 'percent'
  | 'year'
  | 'date'
  | 'pan'
  | 'ifsc'
  | 'aadhaar'
  | 'account-number'
  | 'upi'
  | 'password'
  | 'select'
  | 'multiselect';

export type Choice = { value: string; label: string };

/** An API-backed picker: GET endpoint, value = _id, label from the row. */
export type OptionSource = { endpoint: string; label: (row: Record<string, unknown>) => string };

export type Field = {
  name: string;
  label: string;
  kind: Kind;
  required?: boolean;
  requiredMessage?: string;
  placeholder?: string;
  hint?: string;
  choices?: readonly Choice[];
  options?: OptionSource;
};

export type Section = { id: string; heading: string; fields: Field[] };

const digits = (v: string) => v.replace(/\D/g, '');
const decimal = (v: string) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
const collapse = (v: string) => v.replace(/\s+/g, ' ').trim();

type KindRule = {
  keyboard?: KeyboardTypeOptions;
  maxLength?: number;
  filter?: (v: string) => string;
  normalise?: (v: string) => string;
  pattern?: { regex: RegExp; message: string };
  autoCapitalize?: 'none' | 'characters' | 'words' | 'sentences';
};

export const KINDS: Record<Kind, KindRule> = {
  name: { maxLength: 120, normalise: collapse, autoCapitalize: 'words' },
  code: { maxLength: 30, filter: (v) => v.replace(/[^\w-]/g, ''), normalise: (v) => v.trim().toUpperCase(), autoCapitalize: 'characters' },
  text: { maxLength: 250, normalise: collapse },
  notes: { maxLength: 10000 },
  email: {
    keyboard: 'email-address',
    maxLength: 254,
    normalise: (v) => v.trim().toLowerCase(),
    pattern: { regex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email' },
    autoCapitalize: 'none',
  },
  phone: { keyboard: 'phone-pad', maxLength: 10, filter: digits, pattern: { regex: /^\d{10}$/, message: 'Enter a 10-digit number' } },
  integer: { keyboard: 'number-pad', maxLength: 9, filter: digits },
  amount: { keyboard: 'decimal-pad', maxLength: 12, filter: decimal },
  percent: { keyboard: 'decimal-pad', maxLength: 6, filter: decimal },
  year: { keyboard: 'number-pad', maxLength: 4, filter: digits },
  date: { pattern: { regex: /^\d{4}-\d{2}-\d{2}$/, message: 'Enter a valid date' } },
  pan: {
    maxLength: 10,
    filter: (v) => v.replace(/[^a-z0-9]/gi, '').toUpperCase(),
    pattern: { regex: /^[A-Z]{5}\d{4}[A-Z]$/, message: 'Enter a valid PAN' },
    autoCapitalize: 'characters',
  },
  ifsc: {
    maxLength: 11,
    filter: (v) => v.replace(/[^a-z0-9]/gi, '').toUpperCase(),
    pattern: { regex: /^[A-Z]{4}0[A-Z0-9]{6}$/, message: 'Enter a valid IFSC' },
    autoCapitalize: 'characters',
  },
  aadhaar: { keyboard: 'number-pad', maxLength: 12, filter: digits, pattern: { regex: /^\d{12}$/, message: 'Enter a 12-digit Aadhaar number' } },
  'account-number': { keyboard: 'number-pad', maxLength: 18, filter: digits, pattern: { regex: /^\d{9,18}$/, message: 'Enter a valid account number' } },
  upi: {
    maxLength: 60,
    filter: (v) => v.replace(/\s/g, ''),
    normalise: (v) => v.trim().toLowerCase(),
    pattern: { regex: /^[\w.-]{2,}@[a-z]{2,}$/i, message: 'Enter a valid UPI ID' },
    autoCapitalize: 'none',
  },
  password: { maxLength: 128, autoCapitalize: 'none' },
  select: {},
  multiselect: {},
};

export const isArrayKind = (k: Kind) => k === 'multiselect';

export const normalise = (kind: Kind, value: string): string => KINDS[kind].normalise?.(value) ?? value;

/** The web's fieldSchema(kind, required, message) for one value; undefined when valid. */
export function fieldError(kind: Kind, value: string | string[] | undefined, required: boolean, requiredMessage = 'Required'): string | undefined {
  if (isArrayKind(kind)) {
    const list = Array.isArray(value) ? value : [];
    return required && list.length === 0 ? requiredMessage : undefined;
  }
  const v = typeof value === 'string' ? value : '';
  if (required && v.trim() === '') return requiredMessage;
  const rule = KINDS[kind];
  if (rule.maxLength && v.length > rule.maxLength) return rule.pattern?.message ?? `At most ${rule.maxLength} characters`;
  if (v !== '' && rule.pattern && !rule.pattern.regex.test(normalise(kind, v))) return rule.pattern.message;
  if (kind === 'date' && v !== '') {
    const d = new Date(`${v}T00:00:00Z`);
    const y = d.getUTCFullYear();
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v || y < 1900 || y > 2100) return 'Enter a valid date';
  }
  return undefined;
}

/** The API's password rules (src/features/auth/schemas.ts passwordSchema), first failure. */
export function passwordError(v: string): string | undefined {
  if (!v) return 'Password is required';
  if (v.length < 8) return 'Use at least 8 characters';
  if (!/[a-z]/.test(v)) return 'Add a lower-case letter';
  if (!/[A-Z]/.test(v)) return 'Add an upper-case letter';
  if (!/\d/.test(v)) return 'Add a number';
  if (!/[^A-Za-z0-9]/.test(v)) return 'Add a symbol';
  return undefined;
}

/** 0-4: length >= 8, upper + lower, number, symbol (web password-field.tsx). */
export const passwordScore = (v: string) =>
  [v.length >= 8, /[a-z]/.test(v) && /[A-Z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v)].filter(Boolean).length;

const isObjectId = (v: unknown) => typeof v === 'string' && /^[0-9a-fA-F]{24}$/.test(v);
export { isObjectId };

/* ---------- options ---------- */

const titleChoices: Choice[] = [
  { value: 'Mr', label: 'Mr' },
  { value: 'Mrs', label: 'Mrs' },
  { value: 'Miss', label: 'Miss' },
  { value: 'Ms', label: 'Ms' },
];
export const STATUS_CHOICES: Choice[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];
const genderChoices: Choice[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];
export const jobTypeChoices: Choice[] = [
  { value: 'fullTime', label: 'FULL TIME' },
  { value: 'partTime', label: 'PART TIME' },
  { value: 'internship', label: 'INTERNSHIP' },
  { value: 'workFromHome', label: 'WORK FROM HOME' },
];
export const shiftChoices: Choice[] = [
  { value: 'Day Shift', label: 'DAY SHIFT' },
  { value: 'Mid Shift', label: 'MID SHIFT' },
  { value: 'Night Shift', label: 'NIGHT SHIFT' },
  { value: 'Weekend Shift', label: 'WEEKEND SHIFT' },
];
export const workingForChoices: Choice[] = [
  { value: 'windzardTech', label: 'WINDZARD TECHNOLOGIES PRIVATE LIMITED' },
  { value: 'windzardEcommerce', label: 'WINDZARD ECOMMERCE PRIVATE LIMITED' },
  { value: 'ternateSouls', label: 'TERNATE SOULS' },
];
export const EMP_EXP_CHOICES: Choice[] = [
  { value: 'fresher', label: 'FRESHER' },
  { value: 'experienced', label: 'EXPERIENCED' },
];
const checklistChoices: Choice[] = [
  { value: 'aadharCardXerox', label: 'AADHAR CARD XEROX' },
  { value: 'panCardXerox', label: 'PAN CARD XEROX' },
  { value: 'drivingLicenceXerox', label: 'DRIVING LICENCE XEROX' },
  { value: 'voterIdXerox', label: 'VOTER ID XEROX' },
  { value: 'tenthMarkSheet', label: '10TH MARKSHEET' },
  { value: 'twelthMarkSheet', label: '12TH MARKSHEET' },
  { value: 'degreCertificate', label: 'DEGREE CERTIFICATE' },
  { value: 'passportSizePhoto', label: 'PASSPORT SIZE PHOTO' },
];

const SELECT_ONE = 'Select One';
const nameOf = (row: Record<string, unknown>) => String(row.name ?? '');

/* ---------- sections ---------- */

export const SECTIONS: Section[] = [
  {
    id: 'basic',
    heading: 'Basic Details',
    fields: [
      { name: 'titles', label: 'Title', kind: 'select', choices: titleChoices, placeholder: SELECT_ONE, required: true },
      { name: 'firstName', label: 'First Name', kind: 'name', required: true },
      { name: 'lastName', label: 'Last Name', kind: 'name', required: true },
      { name: 'email', label: 'Email', kind: 'email', required: true },
      { name: 'workEmail', label: 'Work Email', kind: 'email' },
      { name: 'mobileNumber', label: 'Mobile', kind: 'phone', required: true },
      { name: 'altMobileNumber', label: 'Alternate Mobile', kind: 'phone' },
      { name: 'password', label: 'Password', kind: 'password', required: true, hint: 'At least 8 characters, with upper and lower case, a number and a symbol' },
      { name: 'joinedDate', label: 'Joined Date', kind: 'date', required: true },
      { name: 'relievedReason', label: 'Relieved Reason', kind: 'text' },
      { name: 'userCode', label: 'User Code', kind: 'code', required: true },
      { name: 'workLocation', label: 'Work Location', kind: 'select', placeholder: 'Select a Location', required: true, options: { endpoint: '/api/cities', label: nameOf } },
      { name: 'activeStatus', label: 'Status', kind: 'select', choices: STATUS_CHOICES, placeholder: SELECT_ONE, required: true },
      { name: 'department', label: 'Department', kind: 'select', placeholder: 'Select a Department', required: true, options: { endpoint: '/api/departments', label: nameOf } },
      { name: 'designation', label: 'Designation', kind: 'select', placeholder: 'Select a Designation', required: true, options: { endpoint: '/api/designations', label: nameOf } },
      { name: 'jobType', label: 'Job Type', kind: 'select', choices: jobTypeChoices, placeholder: SELECT_ONE, required: true },
      { name: 'workingShift', label: 'Working Shift', kind: 'select', choices: shiftChoices, placeholder: SELECT_ONE, required: true },
      { name: 'workingFor', label: 'Working For', kind: 'select', choices: workingForChoices, placeholder: SELECT_ONE, required: true },
    ],
  },
  {
    id: 'personal',
    heading: 'Personal Details',
    fields: [
      { name: 'permanenetAddress', label: 'Permanent Location', kind: 'notes', placeholder: 'Permanent Location', required: true },
      { name: 'residentLocation', label: 'Residential Location', kind: 'notes', placeholder: 'Residential Location', required: true },
      { name: 'dob', label: 'Date Of Birth', kind: 'date', required: true, placeholder: 'YYYY-MM-DD' },
      { name: 'age', label: 'Age', kind: 'integer', required: true },
      { name: 'fatherName', label: "Father's Name", kind: 'name', required: true },
      { name: 'motherName', label: "Mother's Name", kind: 'name', required: true },
      { name: 'religion', label: 'Religion', kind: 'text', required: true },
      { name: 'gender', label: 'Gender', kind: 'select', choices: genderChoices, placeholder: SELECT_ONE, required: true },
      { name: 'maritalStatus', label: 'Marital Status', kind: 'text', required: true },
      { name: 'spouseName', label: 'Spouse Name', kind: 'name', required: true },
      { name: 'bloodGroup', label: 'Blood Group', kind: 'text', required: true },
      { name: 'aadhar', label: 'AAdhar Number', kind: 'aadhaar', required: true },
      { name: 'panNumber', label: 'PAN Number', kind: 'pan', required: true },
    ],
  },
  {
    id: 'salary',
    heading: 'Salary Details',
    fields: [
      { name: 'grossCtc', label: 'Total CTC', kind: 'amount' },
      { name: 'grossSalaryPerMonth', label: 'Gross Salary(Per Month)', kind: 'amount' },
      { name: 'esiNumber', label: 'ESI Number', kind: 'code' },
      { name: 'esiPercentage', label: 'ESI Percentage', kind: 'percent' },
      { name: 'pfNumber', label: 'PF Number', kind: 'text' },
      { name: 'pfPercentage', label: 'PF Percentage', kind: 'percent' },
      { name: 'tdsPercentage', label: 'TDS Percentage', kind: 'percent' },
      { name: 'lopPerDay', label: 'LOP Per Day', kind: 'amount' },
    ],
  },
  {
    id: 'bank',
    heading: 'Bank Details',
    fields: [
      { name: 'bankName', label: 'Bank Name', kind: 'text', required: true },
      { name: 'accountHolderName', label: 'Account Name', kind: 'name', required: true },
      { name: 'accountNumber', label: 'Account Number', kind: 'account-number', required: true },
      { name: 'ifscCode', label: 'IFSC Number', kind: 'ifsc', required: true },
      { name: 'bankBranch', label: 'Branch Name', kind: 'text', required: true },
      { name: 'upiNumber', label: 'UPI ID', kind: 'upi', placeholder: 'name@bank', required: true },
    ],
  },
  {
    id: 'earnings',
    heading: 'Earning Per Month Details',
    fields: [
      { name: 'basicSalary', label: 'Baisc Salary', kind: 'amount' },
      { name: 'hra', label: 'HRA', kind: 'amount' },
      { name: 'conveyance', label: 'Conveyance', kind: 'amount' },
      { name: 'telephoneAllowance', label: 'Telephone Allowance', kind: 'amount' },
      { name: 'otherAllowance', label: 'Other Allowance', kind: 'amount' },
      { name: 'stipend', label: 'Stipend', kind: 'amount' },
    ],
  },
  {
    id: 'checklist',
    heading: 'Document Checklist',
    fields: [
      { name: 'documentChecklist', label: 'Select Checklist', kind: 'multiselect', choices: checklistChoices, placeholder: SELECT_ONE, required: true },
      {
        name: 'signedBy',
        label: 'DIGITALLY SIGNED BY',
        kind: 'select',
        placeholder: 'Select a User',
        required: true,
        options: { endpoint: '/api/users/allusers', label: (row) => String(row.email ?? '') },
      },
    ],
  },
];

export const EMP_EXP_FIELD: Field = {
  name: 'empExpDetails',
  label: 'Employement Status',
  kind: 'select',
  choices: EMP_EXP_CHOICES,
  placeholder: SELECT_ONE,
  required: true,
  requiredMessage: 'Please select a Employement status!',
};

export type RepeaterField = Field & { requiredMessage: string };
export type Repeater = { name: 'education' | 'exEmployement'; title: string; fields: RepeaterField[] };

export const EDUCATION: Repeater = {
  name: 'education',
  title: 'Education Details',
  fields: [
    { name: 'institutionName', label: 'Institution Name', kind: 'text', placeholder: 'Institution Name', required: true, requiredMessage: 'Missing Institution Name' },
    { name: 'eduBoard', label: 'Board', kind: 'text', required: true, requiredMessage: 'Missing Board' },
    { name: 'eduGrade', label: 'Grade', kind: 'text', required: true, requiredMessage: 'Missing Grade' },
    { name: 'eduMarks', label: 'Marks', kind: 'percent', required: true, requiredMessage: 'Missing Marks' },
    { name: 'eduPassYear', label: 'Passed Year', kind: 'year', required: true, requiredMessage: 'Missing Passed Year' },
    { name: 'eduStream', label: 'Stream', kind: 'text', required: true, requiredMessage: 'Missing Stream' },
  ],
};

export const EXPERIENCE: Repeater = {
  name: 'exEmployement',
  title: 'Employment Experience Details',
  fields: [
    { name: 'exEmployerName', label: 'Employer Name', kind: 'text', placeholder: 'Employer Name', required: true, requiredMessage: 'Missing Employer Name' },
    { name: 'empFrom', label: 'From', kind: 'year', placeholder: 'From', required: true, requiredMessage: 'Missing From' },
    { name: 'empUntil', label: 'To', kind: 'year', placeholder: 'To', required: true, requiredMessage: 'Missing  To' },
    { name: 'empDesignation', label: 'Designation', kind: 'text', placeholder: 'Designation', required: true, requiredMessage: 'Missing Designation' },
    { name: 'totWorkedYears', label: 'Total Years Of Experience', kind: 'integer', placeholder: 'Total Years Of Experience', required: true, requiredMessage: 'Missing Total Years Of Experience' },
  ],
};

export const ALL_FIELDS: Field[] = [...SECTIONS.flatMap((s) => s.fields), EMP_EXP_FIELD];

export const sectionOf = (id: string) => SECTIONS.find((s) => s.id === id);
export const sectionFieldNames = (id: string) => sectionOf(id)?.fields.map((f) => f.name) ?? [];

/** Fields whose blank value actually stops a save (web required-fields.ts). */
const ENFORCED = new Set([
  'workLocation', 'department', 'designation', 'signedBy',
  'password', 'email',
  'firstName', 'activeStatus', 'userCode',
  'gender', 'age', 'empExpDetails', 'documentChecklist', 'mobileNumber',
]);
export const isEnforced = (name: string) => ENFORCED.has(name);

/** A fresh user code: 7 hex characters, upper case (web user-code.ts). */
export const generateUserCode = () =>
  Array.from({ length: 7 }, () => Math.floor(Math.random() * 16).toString(16)).join('').toUpperCase();

/** Choice label for a stored value; unknown values show as stored (web withStoredValue). */
export const choiceLabel = (field: Field, value: string) => field.choices?.find((c) => c.value === value)?.label ?? value;

/* ---------- the record page (web record-layout.ts) ---------- */

export const IDENTITY_FIELDS = ['titles', 'firstName', 'lastName', 'userCode', 'email', 'mobileNumber', 'activeStatus', 'workLocation', 'joinedDate'];
export const HIDDEN_FIELDS = ['password'];

export type RecordTab = { id: string; label: string; cards: { title: string; body: 'basic-rest' | 'section' | 'education' | 'experience' | 'checklist'; section?: string }[] };

export const RECORD_TABS: RecordTab[] = [
  { id: 'work', label: 'Work', cards: [{ title: 'Work Information', body: 'basic-rest' }] },
  { id: 'personal', label: 'Personal', cards: [{ title: 'Personal Details', body: 'section', section: 'personal' }] },
  {
    id: 'pay',
    label: 'Salary',
    cards: [
      { title: 'Salary Details', body: 'section', section: 'salary' },
      { title: 'Bank Details', body: 'section', section: 'bank' },
      { title: 'Earnings Per Month', body: 'section', section: 'earnings' },
    ],
  },
  {
    id: 'history',
    label: 'Experience',
    cards: [
      { title: 'Education', body: 'education' },
      { title: 'Employment Experience', body: 'experience' },
    ],
  },
  { id: 'documents', label: 'Documents', cards: [{ title: 'Document Checklist', body: 'checklist' }] },
];
