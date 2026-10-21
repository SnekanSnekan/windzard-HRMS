import type { EmployeeLetter, Internship } from "./lib";

/*
 * Stand-in records, used only to fill the template editor's preview. Nothing
 * here is written anywhere: they exist so an admin choosing a letterhead or
 * editing the wording sees what `{{name}}` and the rest become, instead of
 * reading placeholders.
 *
 * The values are deliberately ordinary and the salary parts all present, so
 * the preview shows a real amount rather than the `Rs.NaN/-` a half-filled
 * record produces.
 */

const user = {
  _id: "preview-user",
  titles: "Mr",
  firstName: "Arun",
  lastName: "Kumar",
  userCode: "WZ1042",
  email: "arun.kumar@example.com",
  workingShift: "Day",
  designation: { _id: "preview-designation", name: "Software Engineer" },
  workLocation: { _id: "preview-location", name: "Chennai" },
  joinedDate: "2025-01-06T00:00:00.000Z",
  basicSalary: 10000,
  hra: 4000,
  conveyance: 2000,
  telephoneAllowance: 1000,
  otherAllowance: 1000,
  stipend: 0,
};

const signedBy = {
  _id: "preview-signer",
  firstName: "Priyanka",
  lastName: "S",
  designation: { _id: "preview-hr", name: "HR Manager" },
};

const internship = {
  _id: "preview-internship",
  createdAt: "2025-01-02T00:00:00.000Z",
  user,
  signedBy,
  workingFor: "Windzard Technologies Private Limited",
  institutionName: "Anna University, Chennai",
  registerNumber: "21CS1042",
  completionDate: "2025-04-06T00:00:00.000Z",
  department: { _id: "preview-department", name: "Web Development" },
} as unknown as Internship;

export const PREVIEW_INTERNSHIP: Record<"joining" | "completion", Internship> = {
  joining: { ...internship, internshipLetterType: "joining" },
  completion: { ...internship, internshipLetterType: "completion" },
};

const employeeLetter = {
  _id: "preview-employee-letter",
  createdAt: "2025-01-02T00:00:00.000Z",
  user,
  signedBy,
  relievedDate: "2025-09-30T00:00:00.000Z",
  reason: "Higher studies",
} as unknown as EmployeeLetter;

export const PREVIEW_EMPLOYEE_LETTER: Record<"offer" | "relieving", EmployeeLetter> = {
  offer: { ...employeeLetter, letterType: "Offer" },
  relieving: { ...employeeLetter, letterType: "Relieving" },
};
