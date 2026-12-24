/**
 * The one user form (ledger #49), built from UserForm.js (create) and
 * UserEditForm.js (edit). Labels, placeholders, option texts, section headings
 * and messages are carried byte-for-byte from the legacy forms (ICPR).
 *
 * Conflict rule (ledger #49 default): the CREATE form's required flags, with the
 * EDIT form's labels (and their row messages) where the two differ.
 */
import type { FieldConfig } from "@/features/resources/types";
import type { Doc } from "@/features/resources/use-resource";
import type { SelectOption } from "@/ui/form-controls";

const nameOf = (doc: Doc) => (doc.name as string | undefined) ?? "";

/* ---------- static options (legacy <Option> texts, leading spaces kept) ---------- */

const titleChoices: SelectOption[] = [
  { value: "Mr", label: " Mr" },
  { value: "Mrs", label: " Mrs" },
  { value: "Miss", label: " Miss" },
  { value: "Ms", label: " Ms" },
];

export const statusChoices: SelectOption[] = [
  { value: "active", label: " Active" },
  { value: "inactive", label: " Inactive" },
];

/*
 * Gender as a choice, where both apps had a free-text box.
 *
 * The legacy field was `<Input required />`, so the column could hold anything
 * anyone typed — "M", "male", "Male", a blank — and nothing downstream could
 * group or filter on it. No record carries a value today (every row in both
 * the work and the legacy comparison database has `gender: null`), so fixing
 * it costs nothing: there is no existing spelling to preserve.
 *
 * A deliberate departure from carrying the legacy control verbatim (ICPR), for
 * the same reason as the User Type label: the legacy control let bad data in.
 */
const genderChoices: SelectOption[] = [
  { value: "male", label: " Male" },
  { value: "female", label: " Female" },
  { value: "other", label: " Other" },
];


export const jobTypeChoices: SelectOption[] = [
  { value: "fullTime", label: " FULL TIME" },
  { value: "partTime", label: " PART TIME" },
  { value: "internship", label: " INTERNSHIP" },
  { value: "workFromHome", label: " WORK FROM HOME" },
];

export const shiftChoices: SelectOption[] = [
  { value: "Day Shift", label: " DAY SHIFT" },
  { value: "Mid Shift", label: " MID SHIFT" },
  { value: "Night Shift", label: " NIGHT SHIFT" },
  { value: "Weekend Shift", label: " WEEKEND SHIFT" },
];

export const workingForChoices: SelectOption[] = [
  { value: "windzardTech", label: " WINDZARD TECHNOLOGIES PRIVATE LIMITED" },
  { value: "windzardEcommerce", label: " WINDZARD ECOMMERCE PRIVATE LIMITED" },
  { value: "ternateSouls", label: " TERNATE SOULS" },
];

export const empExpChoices: SelectOption[] = [
  { value: "fresher", label: " FRESHER" },
  { value: "experienced", label: "  EXPERIENCED" },
];

const checklistChoices: SelectOption[] = [
  { value: "aadharCardXerox", label: " AADHAR CARD XEROX" },
  { value: "panCardXerox", label: " PAN CARD XEROX" },
  { value: "drivingLicenceXerox", label: " DRIVING LICENCE XEROX" },
  { value: "voterIdXerox", label: " VOTER ID XEROX" },
  { value: "tenthMarkSheet", label: " 10TH MARKSHEET" },
  { value: "twelthMarkSheet", label: " 12TH MARKSHEET" },
  { value: "degreCertificate", label: " DEGREE CERTIFICATE" },
  { value: "passportSizePhoto", label: " PASSPORT SIZE PHOTO" },
];

/** Legacy "Select One" option, now the empty-state placeholder (it used to send the string "null") */
const SELECT_ONE = "Select One";

/* ---------- sections ---------- */

export type Section = { id: string; heading: string; fields: FieldConfig[] };

/** Fields the legacy edit form left out (relievedReason was commented out) are kept in both modes: one form. */
export const sections: Section[] = [
  {
    id: "basic",
    heading: "Basic Details :-",
    fields: [
      { name: "titles", label: "Title", kind: "select", choices: titleChoices, placeholder: SELECT_ONE, required: true, span: 3 },
      { name: "firstName", label: "First Name", kind: "name", required: true, span: 3 },
      { name: "lastName", label: "Last Name", kind: "name", required: true, span: 3 },
      { name: "email", label: "Email", kind: "email", required: true, span: 3 },
      { name: "workEmail", label: "Work Email", kind: "email", span: 3 },
      { name: "mobileNumber", label: "Mobile", kind: "phone", required: true, span: 3 },
      { name: "altMobileNumber", label: "Alternate Mobile", kind: "phone", span: 3 },
      // required on create only; on edit it is sent only when typed (see user-form.tsx)
      { name: "password", label: "Password", kind: "password", required: true, span: 3, hint: "At least 8 characters, with upper and lower case, a number and a symbol" },
      { name: "joinedDate", label: "Joined Date", kind: "date", required: true, span: 3 },
      /*
       * Not required: a relieved reason only exists once somebody has been
       * relieved, so demanding it blocked every ordinary employee from being
       * created. The legacy edit form had the field commented out entirely
       * (see the note above), and the blueprint treats the same mistake on
       * Relieved Date as a defect to fix — ledger #50, "required only when the
       * letter type is Relieving".
       */
      { name: "relievedReason", label: "Relieved Reason", kind: "text", span: 3 },
      /*
       * "User Code", matching the users table and the attendance table. The
       * legacy create form said "Employee Code" while its own table header
       * said "User Code"; the letters and the payslip print "Employee ID".
       * One column had four names, so the form now agrees with the tables.
       * A deliberate ICPR departure, like the User Type label.
       */
      { name: "userCode", label: "User Code", kind: "code", required: true, span: 3 },
      {
        name: "workLocation",
        quickAdd: "cities",
        label: "Work Location",
        kind: "select",
        placeholder: "Select a Location",
        required: true,
        span: 3,
        options: { endpoint: "/api/cities", value: (doc) => doc._id, label: nameOf },
      },
      { name: "activeStatus", label: "Status", kind: "select", choices: statusChoices, placeholder: SELECT_ONE, required: true, span: 3 },
      // No "User Type" select: roles replace it (RBAC; Users & access on the record). The API ignores userType on writes.
      {
        name: "department",
        quickAdd: "departments",
        label: "Department",
        kind: "select",
        placeholder: "Select a Department",
        required: true,
        span: 3,
        options: { endpoint: "/api/departments", value: (doc) => doc._id, label: nameOf },
      },
      {
        name: "designation",
        quickAdd: "designations",
        label: "Designation",
        kind: "select",
        placeholder: "Select a Designation",
        required: true,
        span: 3,
        options: { endpoint: "/api/designations", value: (doc) => doc._id, label: nameOf },
      },
      // edit-form labels: "Job Type" (create: "Job type"), "Working Shift" (create: "Working Shift "), "Working For " (create: "Working For")
      { name: "jobType", label: "Job Type", kind: "select", choices: jobTypeChoices, placeholder: SELECT_ONE, required: true, span: 3 },
      { name: "workingShift", label: "Working Shift", kind: "select", choices: shiftChoices, placeholder: SELECT_ONE, required: true, span: 3 },
      { name: "workingFor", label: "Working For ", kind: "select", choices: workingForChoices, placeholder: SELECT_ONE, required: true, span: 6 },
    ],
  },
  {
    id: "personal",
    heading: "Personal Details :-",
    fields: [
      { name: "permanenetAddress", label: "Permanent Location", kind: "notes", multiline: true, rows: 3, placeholder: "Permanent Location", required: true, span: 6 },
      { name: "residentLocation", label: "Residential Location", kind: "notes", multiline: true, rows: 3, placeholder: "Residential Location", required: true, span: 6 },
      // edit-form label "Date Of Birth" (create: " Date Of Birth")
      { name: "dob", label: "Date Of Birth", kind: "date", required: true, span: 4 },
      { name: "age", label: "Age", kind: "integer", required: true, span: 4 },
      { name: "fatherName", label: "Father's Name", kind: "name", required: true, span: 4 },
      { name: "motherName", label: "Mother's Name", kind: "name", required: true, span: 3 },
      { name: "religion", label: "Religion", kind: "text", required: true, span: 3 },
      { name: "gender", label: "Gender", kind: "select", choices: genderChoices, placeholder: SELECT_ONE, required: true, span: 3 },
      { name: "maritalStatus", label: "Marital Status", kind: "text", required: true, span: 3 },
      { name: "spouseName", label: "Spouse Name", kind: "name", required: true, span: 3 },
      { name: "bloodGroup", label: "Blood Group", kind: "text", required: true, span: 3 },
      { name: "aadhar", label: "AAdhar Number", kind: "aadhaar", required: true, span: 3 },
      { name: "panNumber", label: "PAN Number", kind: "pan", required: true, span: 3 },
    ],
  },
  {
    id: "salary",
    heading: "Salary Details :-",
    // the edit form's duplicate Bank Name / Account Number inputs here are dropped (they live in Bank Details)
    /*
     * Salary and Earnings are optional, as the legacy edit form had them
     * (UserEditForm.js:1007-1141 declares these items with no `rules`).
     * Existing users predate the fields, so requiring them would block every
     * unrelated edit — a phone-number fix would demand a full salary breakdown.
     * The format checks still apply to anything actually typed: `fieldSchema`
     * only skips the pattern when the value is empty.
     */
    fields: [
      { name: "grossCtc", label: "Total CTC", kind: "amount", span: 3 },
      { name: "grossSalaryPerMonth", label: "Gross Salary(Per Month)", kind: "amount", span: 3 },
      { name: "esiNumber", label: "ESI Number", kind: "code", span: 3 },
      { name: "esiPercentage", label: "ESI Percentage", kind: "percent", span: 3 },
      // free text: PF account numbers carry "/" separators
      { name: "pfNumber", label: "PF Number", kind: "text", span: 3 },
      { name: "pfPercentage", label: "PF Percentage", kind: "percent", span: 3 },
      { name: "tdsPercentage", label: "TDS Percentage", kind: "percent", span: 3 },
      { name: "lopPerDay", label: "LOP Per Day", kind: "amount", span: 3 },
    ],
  },
  {
    id: "bank",
    heading: "Bank Details :-",
    fields: [
      { name: "bankName", label: "Bank Name", kind: "text", required: true, span: 4 },
      { name: "accountHolderName", label: "Account Name", kind: "name", required: true, span: 4 },
      { name: "accountNumber", label: "Account Number", kind: "account-number", required: true, span: 4 },
      { name: "ifscCode", label: "IFSC Number", kind: "ifsc", required: true, span: 4 },
      { name: "bankBranch", label: "Branch Name", kind: "text", required: true, span: 4 },
      /*
       * "UPI ID", not the legacy "UPI Number".
       *
       * A UPI handle is `name@bank`, which is what the `upi` kind validates
       * and what its own message asks for — "Enter a valid UPI ID". The label
       * still said Number, so the box rejected the digits the label invited.
       * The legacy control was an unvalidated text input, so the wording never
       * had to be right; the FFR kind makes it matter.
       *
       * A deliberate departure from carrying the legacy label verbatim (ICPR),
       * for the same reason as the User Type label: the legacy wording
       * describes something the control does not accept.
       */
      { name: "upiNumber", label: "UPI ID", kind: "upi", placeholder: "name@bank", required: true, span: 4 },
    ],
  },
  {
    id: "earnings",
    heading: "Earning Per Month Details:-",
    // optional for the same reason as Salary Details above
    fields: [
      { name: "basicSalary", label: "Baisc Salary", kind: "amount", span: 4 },
      { name: "hra", label: "HRA", kind: "amount", span: 4 },
      { name: "conveyance", label: "Conveyance", kind: "amount", span: 4 },
      { name: "telephoneAllowance", label: "Telephone Allowance", kind: "amount", span: 4 },
      { name: "otherAllowance", label: "Other Allowance", kind: "amount", span: 4 },
      { name: "stipend", label: "Stipend", kind: "amount", span: 4 },
    ],
  },
  {
    id: "checklist",
    heading: " DOCUMENT CHECKLIST:-",
    fields: [
      { name: "documentChecklist", label: "Select Checklist", kind: "multiselect", choices: checklistChoices, placeholder: SELECT_ONE, required: true, span: 12 },
      {
        name: "signedBy",
        label: "DIGITALLY SIGNED BY",
        kind: "select",
        placeholder: "Select a User",
        required: true,
        span: 12,
        options: { endpoint: "/api/users/allusers", value: (doc) => doc._id, label: (doc) => (doc.email as string | undefined) ?? "", fields: ["_id", "email", "firstName", "lastName"] },
      },
    ],
  },
];

/** Employment status select (create form: red-asterisk label + rule) */
export const empExpField: FieldConfig = {
  name: "empExpDetails",
  label: "Employement Status",
  kind: "select",
  choices: empExpChoices,
  placeholder: SELECT_ONE,
  required: true,
  requiredMessage: "Please select a Employement status!",
  span: 6,
};

/* ---------- repeaters (antd Form.List) ---------- */

export type RepeaterField = FieldConfig & { requiredMessage: string };
export type Repeater = { name: "education" | "exEmployement"; fields: RepeaterField[] };

// edit-form labels/placeholders: "Institution Name" (create: " Institution Name"), "Board" (create: "BOARD")
export const educationRepeater: Repeater = {
  name: "education",
  fields: [
    { name: "institutionName", label: "Institution Name", kind: "text", placeholder: "Institution Name", required: true, requiredMessage: "Missing Institution Name", span: 4 },
    { name: "eduBoard", label: "Board", kind: "text", required: true, requiredMessage: "Missing Board", span: 4 },
    { name: "eduGrade", label: "Grade", kind: "text", required: true, requiredMessage: "Missing Grade", span: 4 },
    { name: "eduMarks", label: "Marks", kind: "percent", required: true, requiredMessage: "Missing Marks", span: 4 },
    { name: "eduPassYear", label: "Passed Year", kind: "year", required: true, requiredMessage: "Missing Passed Year", span: 4 },
    { name: "eduStream", label: "Stream", kind: "text", required: true, requiredMessage: "Missing Stream", span: 4 },
  ],
};

// edit-form labels, placeholders and messages: " Employer Name", "Total Years Of Experience", "Missing  To", "Missing Designation"
export const experienceRepeater: Repeater = {
  name: "exEmployement",
  fields: [
    { name: "exEmployerName", label: " Employer Name", kind: "text", placeholder: "Employer Name", required: true, requiredMessage: "Missing Employer Name", span: 4 },
    { name: "empFrom", label: "From", kind: "year", placeholder: "From", required: true, requiredMessage: "Missing From", span: 4 },
    { name: "empUntil", label: "To", kind: "year", placeholder: "To", required: true, requiredMessage: "Missing  To", span: 4 },
    { name: "empDesignation", label: "Designation", kind: "text", placeholder: "Designation", required: true, requiredMessage: "Missing Designation", span: 6 },
    { name: "totWorkedYears", label: "Total Years Of Experience", kind: "integer", placeholder: "Total Years Of Experience", required: true, requiredMessage: "Missing Total Years Of Experience", span: 6 },
  ],
};

export const allFields: FieldConfig[] = [...sections.flatMap((section) => section.fields), empExpField];
