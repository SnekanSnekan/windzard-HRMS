/**
 * Demo data for /employee-letters and /internships (module 12). Messages copied
 * from src/app/api/employee-letters/** and src/app/api/internships/** routes.
 *
 * Letters point at the demo users (src/mocks/modules/users.ts). The users seed is
 * small, so each user gets a fallback HR profile here (titles, code, salary
 * components); whatever the users collection holds wins over the fallback.
 */
import { defineMockCollection, mockDocs, mockPopulate, type MockDoc } from "../server";

type Profile = Record<string, unknown>;

/** Fallback profiles, stored the way the User model stores them (salary parts are strings, titles lowercase). */
const profiles: Record<string, Profile> = {
  "u-arun": {
    titles: "mr",
    userCode: "WZ0142",
    mobileNumber: "9884012345",
    joinedDate: "2025-06-02T00:00:00.000Z",
    designation: "Recruiter",
    workLocation: "Chennai",
    workingShift: "Day Shift",
    basicSalary: "9500",
    hra: "3800",
    conveyance: "1600",
    telephoneAllowance: "500",
    otherAllowance: "1100",
    stipend: "0",
  },
  "u-hr": {
    titles: "ms",
    userCode: "WZ0087",
    mobileNumber: "9790056781",
    joinedDate: "2023-01-16T00:00:00.000Z",
    designation: "HR Executive",
    workLocation: "Chennai",
    workingShift: "Day Shift",
    basicSalary: "14000",
    hra: "5600",
    conveyance: "1600",
    telephoneAllowance: "800",
    otherAllowance: "2000",
    stipend: "0",
  },
  "demo-admin": {
    titles: "mr",
    userCode: "WZ0001",
    mobileNumber: "9150656757",
    joinedDate: "2019-11-04T00:00:00.000Z",
    designation: "Senior Recruiter",
    workLocation: "Chennai",
    workingShift: "Day Shift",
    basicSalary: "22000",
    hra: "8800",
    conveyance: "1600",
    telephoneAllowance: "1000",
    otherAllowance: "3600",
    stipend: "0",
  },
};

/** A designation / city reference as the real GET populates it: { _id, name } */
function named(path: string, value: unknown) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string" || !value) return null;
  const doc = mockDocs(path).find((item) => item._id === value || item.name === value);
  return doc ? { _id: doc._id, name: doc.name } : { _id: value, name: value };
}

/** populate('user' | 'signedBy', select) with nested designation / workLocation names */
function person(id: unknown, select: string[]) {
  if (typeof id !== "string" || !id) return null;
  const stored = mockDocs("/api/users/allusers").find((doc) => doc._id === id);
  const user: Profile = { ...profiles[id], ...(stored ? mockPopulate("/api/users/allusers", stored) : {}) };
  if (!stored && !profiles[id]) return null;
  const picked: Profile = { _id: id };
  for (const key of select) {
    if (user[key] === undefined || user[key] === null || user[key] === "") {
      if (profiles[id]?.[key] !== undefined) picked[key] = profiles[id][key];
      continue;
    }
    picked[key] = user[key];
  }
  if ("designation" in picked) picked.designation = named("/api/designations", picked.designation);
  if ("workLocation" in picked) picked.workLocation = named("/api/cities", picked.workLocation);
  return picked;
}

const day = 86_400_000;
const daysAgo = (count: number) => `${new Date(Date.now() - count * day).toISOString().slice(0, 10)}T00:00:00.000Z`;

/* ---------- /api/employee-letters ---------- */

// src/app/api/employee-letters/route.js select lists
const letterUserFields =
  "titles firstName lastName email mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber basicSalary hra conveyance telephoneAllowance otherAllowance stipend joinedDate".split(" ");

defineMockCollection("/api/employee-letters", {
  seed: [
    { user: "u-arun", letterType: "Offer", signedBy: "u-hr", reason: "Offer issued after final HR round" },
    {
      user: "u-hr",
      letterType: "Relieving",
      signedBy: "demo-admin",
      relievedDate: daysAgo(12),
      reason: "Resigned to pursue MBA at Loyola Institute",
    },
    { user: "demo-admin", letterType: "Offer", signedBy: "u-hr", reason: "" },
  ],
  messages: {
    list: "All Employee letters fetched successfully",
    create: "Employee Letter created successfully",
    update: "Employee Letter Update Successfully",
    delete: "Employee Letter deleted successfully",
  },
  populate: (doc: MockDoc) => ({
    ...doc,
    user: person(doc.user, letterUserFields),
    signedBy: person(doc.signedBy, ["firstName", "lastName", "email", "designation"]),
  }),
});

/* ---------- /api/internships ---------- */

// src/app/api/internships/route.js: the stray `"` after `stipend` in the select
// drops stipend from the populate, so the joining letter prints Rs.NaN/- (ledger #39).
const internUserFields =
  "userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber joinedDate isAdmin isActive role basicSalary hra conveyance telephoneAllowance otherAllowance designation workLocation".split(" ");

defineMockCollection("/api/internships", {
  seed: [
    {
      user: "u-arun",
      workingFor: "Windzard Technologies Private Limited",
      internshipLetterType: "joining",
      institutionName: "SRM Institute of Science and Technology",
      registerNumber: "RA2111003010245",
      completionDate: daysAgo(-60),
      department: 1,
      remarks: "Summer internship, recruitment desk",
      signedBy: "u-hr",
    },
    {
      user: "u-arun",
      workingFor: "Windzard Ecommerce Private Limited",
      internshipLetterType: "completion",
      institutionName: "Madras Christian College",
      registerNumber: "21BCOM118",
      completionDate: daysAgo(20),
      department: 0,
      remarks: "Completed HR operations internship",
      signedBy: "demo-admin",
    },
  ],
  messages: {
    list: "All internships fetched successfully",
    create: "Internship created successfully",
    update: "Internship Update Successfully",
    delete: "Internship deleted successfully",
  },
  populate: (doc: MockDoc) => {
    // seeds hold the department by list position (departments get generated ids)
    const departmentId = typeof doc.department === "number" ? mockDocs("/api/departments")[doc.department]?._id : doc.department;
    return {
      ...doc,
      user: person(doc.user, internUserFields),
      signedBy: person(doc.signedBy, ["firstName", "lastName", "email"]),
      department: mockDocs("/api/departments").find((item) => item._id === departmentId) ?? null,
    };
  },
});
