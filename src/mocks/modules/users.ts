/**
 * Demo data for /allusers (module 5). Messages copied from src/app/api/users/** routes:
 * - GET  /api/users/allusers  "All  users fetched successfully" (all users, -password, populated)
 * - GET  /api/users           "All  users fetched successfully" (activeStatus "active" only)
 * - POST /api/users/register  "User created successfully" / "User already exists" (400); userCode = 7-char uuid slice
 * - PUT  /api/users/register  "User data updated successfully" / "No user found" (403); empty password is ignored
 * - DELETE /api/users/:id     "User deleted successfully"
 */
import { defineMockCollection, defineMockRoute, mockDocs, MockError, newMockId, type MockDoc } from "../server";
import { DEFAULT_PAGE_SIZE } from "@/components/table/page-sizes";
import { USER_SEARCH_FIELDS, parseUserSort } from "@/features/users/schemas";

const LIST = "/api/users/allusers";

/* ---------- seed ---------- */

type Person = {
  _id: string;
  titles: string;
  firstName: string;
  lastName: string;
  email: string;
  userType: "employer" | "employee";
  activeStatus?: string;
  gender: string;
  dob: string;
  joinedDate: string;
  mobileNumber: string;
  /** index into /api/departments and /api/designations seeds (resolved lazily) */
  department: number;
  designation: number;
  workLocation: string;
  ctc: number;
  bank: [bankName: string, ifsc: string, branch: string];
  father: string;
  mother: string;
  maritalStatus: string;
  spouseName?: string;
  bloodGroup: string;
  religion: string;
  address: string;
  degree: [institution: string, board: string, stream: string, year: string, marks: string];
  past?: [employer: string, from: string, until: string, designation: string, years: string];
  jobType?: string;
  workingShift?: string;
  workingFor?: string;
};

const people: Person[] = [
  {
    _id: "demo-admin", titles: "Mr", firstName: "Demo", lastName: "Admin", email: "admin@demo.com", userType: "employer",
    gender: "Male", dob: "1986-04-12", joinedDate: "2019-06-03", mobileNumber: "9840012345", department: 0, designation: 2, workLocation: "ct-0",
    ctc: 1440000, bank: ["HDFC Bank", "HDFC0000082", "T Nagar"], father: "Raghavan S", mother: "Lakshmi R", maritalStatus: "Married",
    spouseName: "Priya Raghavan", bloodGroup: "B+", religion: "Hindu", address: "14, Usman Road, T Nagar, Chennai 600017",
    degree: ["Loyola College", "University of Madras", "B.Com", "2007", "78"], past: ["Bajaj Allianz General Insurance", "2008", "2019", "HR Manager", "11"],
  },
  {
    _id: "u-hr", titles: "Ms", firstName: "Kavya", lastName: "Raman", email: "hr@windzard.local", userType: "employer",
    gender: "Female", dob: "1991-09-23", joinedDate: "2020-01-15", mobileNumber: "9884456721", department: 0, designation: 2, workLocation: "ct-0",
    ctc: 720000, bank: ["ICICI Bank", "ICIC0000301", "Anna Nagar"], father: "Raman K", mother: "Meena Raman", maritalStatus: "Single",
    bloodGroup: "O+", religion: "Hindu", address: "22, 3rd Avenue, Anna Nagar, Chennai 600040",
    degree: ["Madras School of Social Work", "University of Madras", "MSW (HR)", "2013", "81"], past: ["Star Health and Allied Insurance", "2013", "2019", "HR Executive", "6"],
  },
  {
    _id: "u-arun", titles: "Mr", firstName: "Arun", lastName: "Kumar", email: "employee@demo.com", userType: "employee",
    gender: "Male", dob: "1995-02-08", joinedDate: "2021-07-01", mobileNumber: "9790023456", department: 1, designation: 0, workLocation: "ct-0",
    ctc: 540000, bank: ["State Bank of India", "SBIN0001234", "Velachery"], father: "Kumar M", mother: "Revathi K", maritalStatus: "Married",
    spouseName: "Divya Arun", bloodGroup: "A+", religion: "Hindu", address: "7/2, Taramani Link Road, Velachery, Chennai 600042",
    degree: ["SRM Institute of Science and Technology", "SRM University", "BBA", "2016", "72"], past: ["Policybazaar", "2016", "2021", "Recruiter", "5"],
  },
  {
    _id: "u-meera", titles: "Miss", firstName: "Meera", lastName: "Krishnan", email: "meera.k@windzard.local", userType: "employee",
    gender: "Female", dob: "1998-11-17", joinedDate: "2023-03-06", mobileNumber: "9962234567", department: 1, designation: 1, workLocation: "ct-1",
    ctc: 360000, bank: ["Canara Bank", "CNRB0002611", "RS Puram"], father: "Krishnan V", mother: "Uma Krishnan", maritalStatus: "Single",
    bloodGroup: "AB+", religion: "Hindu", address: "41, DB Road, RS Puram, Coimbatore 641002",
    degree: ["PSG College of Arts and Science", "Bharathiar University", "B.Sc Psychology", "2020", "84"],
  },
  {
    _id: "u-faisal", titles: "Mr", firstName: "Mohammed", lastName: "Faisal", email: "faisal.m@windzard.local", userType: "employee",
    gender: "Male", dob: "1993-06-30", joinedDate: "2022-09-12", mobileNumber: "9003345678", department: 2, designation: 0, workLocation: "ct-3",
    ctc: 600000, bank: ["Axis Bank", "UTIB0000009", "MG Road"], father: "Abdul Rahman", mother: "Fathima Rahman", maritalStatus: "Married",
    spouseName: "Ayesha Faisal", bloodGroup: "O-", religion: "Muslim", address: "112, Richmond Road, Bengaluru 560025",
    degree: ["Christ University", "Christ University", "MBA (Marketing)", "2017", "68"], past: ["ICICI Lombard", "2017", "2022", "Sales Officer", "5"],
  },
  {
    _id: "u-divya", titles: "Mrs", firstName: "Divya", lastName: "Sundaram", email: "divya.s@windzard.local", userType: "employee",
    gender: "Female", dob: "1990-01-05", joinedDate: "2021-11-22", mobileNumber: "9445567890", department: 3, designation: 2, workLocation: "ct-2",
    ctc: 480000, bank: ["Indian Bank", "IDIB000M012", "Madurai Main"], father: "Sundaram P", mother: "Kamala S", maritalStatus: "Married",
    spouseName: "Karthik Sundaram", bloodGroup: "B-", religion: "Christian", address: "9, Bypass Road, Madurai 625010",
    degree: ["Lady Doak College", "Madurai Kamaraj University", "B.A English", "2011", "74"], past: ["United India Insurance", "2012", "2021", "Operations Executive", "9"],
    workingShift: "Mid Shift",
  },
  {
    _id: "u-vignesh", titles: "Mr", firstName: "Vignesh", lastName: "Babu", email: "vignesh.b@windzard.local", userType: "employee",
    gender: "Male", dob: "2002-03-14", joinedDate: "2024-06-17", mobileNumber: "8939912345", department: 1, designation: 1, workLocation: "ct-0",
    ctc: 144000, bank: ["Karur Vysya Bank", "KVBL0001102", "Guindy"], father: "Babu R", mother: "Saraswathi B", maritalStatus: "Single",
    bloodGroup: "A-", religion: "Hindu", address: "3, Kamaraj Street, Guindy, Chennai 600032",
    degree: ["Guru Nanak College", "University of Madras", "B.Com (CA)", "2023", "70"], jobType: "internship",
  },
  {
    _id: "u-sneha", titles: "Ms", firstName: "Sneha", lastName: "Pillai", email: "sneha.p@windzard.local", userType: "employee",
    activeStatus: "inactive", gender: "Female", dob: "1996-08-21", joinedDate: "2022-02-01", mobileNumber: "9746678901", department: 2, designation: 1,
    workLocation: "ct-4", ctc: 420000, bank: ["Federal Bank", "FDRL0001001", "Kochi Main"], father: "Gopinath Pillai", mother: "Sreeja G",
    maritalStatus: "Single", bloodGroup: "O+", religion: "Hindu", address: "18/402, MG Road, Ernakulam, Kochi 682016",
    degree: ["St. Teresa's College", "Mahatma Gandhi University", "B.Com", "2018", "79"], workingFor: "windzardEcommerce",
  },
];

const money = (value: number) => String(Math.round(value));

function toUser(person: Person, index: number) {
  const monthly = person.ctc / 12;
  const basic = monthly * 0.5;
  const hra = basic * 0.4;
  const conveyance = 1600;
  const telephone = 800;
  const age = String(new Date().getFullYear() - Number(person.dob.slice(0, 4)));
  const pan = `${["ABCPK", "BQDPR", "CKMPK", "DLKPK", "EFRPF", "FSNPS", "GBVPB", "HPLPP"][index]}${String(1234 + index * 811).padStart(4, "0")}${"ABCDEFGH"[index]}`;
  return {
    _id: person._id,
    userType: person.userType,
    userCode: (person._id === "demo-admin" ? "a1b2c3d" : `${(0x3e8f2a1 + index * 0x1d4c7).toString(16)}`).slice(0, 7),
    titles: person.titles,
    firstName: person.firstName,
    lastName: person.lastName,
    email: person.email,
    workEmail: `${person.firstName.toLowerCase()}@windzard.in`,
    mobileNumber: person.mobileNumber,
    altMobileNumber: "",
    isAdmin: false,
    isActive: true,
    role: "employee",
    department: person.department,
    designation: person.designation,
    workLocation: person.workLocation,
    joinedDate: `${person.joinedDate}T00:00:00.000Z`,
    relievedDate: "nil",
    relievedReason: "nil",
    jobType: person.jobType ?? "fullTime",
    workingShift: person.workingShift ?? "Day Shift",
    workingFor: person.workingFor ?? "windzardTech",
    activeStatus: person.activeStatus ?? "active",
    grossCtc: money(person.ctc),
    grossSalaryPerMonth: money(monthly),
    esiNumber: monthly <= 21000 ? `51000${123456789012 + index}` : "NA",
    esiPercentage: monthly <= 21000 ? "0.75" : "0",
    pfNumber: `TN/MAS/0045123/000/${String(1001 + index).padStart(7, "0")}`,
    pfPercentage: "12",
    tdsPercentage: person.ctc > 700000 ? "10" : "0",
    lopPerDay: Math.round(monthly / 30),
    bankName: person.bank[0],
    accountHolderName: `${person.firstName} ${person.lastName}`.toUpperCase(),
    accountNumber: `${50100 + index}${String(48213907 + index * 7919).padStart(9, "0")}`,
    ifscCode: person.bank[1],
    bankBranch: person.bank[2],
    upiNumber: `${person.mobileNumber}@okaxis`,
    dob: `${person.dob}T00:00:00.000Z`,
    age,
    bloodGroup: person.bloodGroup,
    fatherName: person.father,
    motherName: person.mother,
    religion: person.religion,
    gender: person.gender,
    maritalStatus: person.maritalStatus,
    spouseName: person.spouseName ?? "NA",
    aadhar: `${4521 + index}${String(83429017 + index * 1237).padStart(8, "0")}`,
    panNumber: pan,
    residentLocation: person.address,
    permanenetAddress: person.address,
    education: [
      { institutionName: person.degree[0], eduBoard: person.degree[1], eduGrade: "First Class", eduMarks: person.degree[4], eduPassYear: person.degree[3], eduStream: person.degree[2] },
    ],
    empExpDetails: person.past ? "experienced" : "fresher",
    exEmployement: person.past
      ? [{ exEmployerName: person.past[0], empFrom: person.past[1], empUntil: person.past[2], empDesignation: person.past[3], totWorkedYears: person.past[4] }]
      : [],
    documentChecklist: ["aadharCardXerox", "panCardXerox", "tenthMarkSheet", "twelthMarkSheet", "degreCertificate", "passportSizePhoto"],
    photo: [],
    basicSalary: money(basic),
    hra: money(hra),
    conveyance: money(conveyance),
    telephoneAllowance: money(telephone),
    otherAllowance: money(Math.max(0, monthly - basic - hra - conveyance - telephone)),
    stipend: person.jobType === "internship" ? money(monthly) : "0",
    signedBy: index === 0 ? null : "demo-admin",
  };
}

/* ---------- populate (department, designation, workLocation, signedBy) ---------- */

/** Seed refs are seed indexes (master-data ids are generated); saved refs are _ids. */
function ref(path: string, value: unknown, ...keys: string[]) {
  if (value == null || value === "") return null;
  const docs = mockDocs(path);
  const doc = typeof value === "number" ? docs[value] : docs.find((item) => item._id === value);
  if (!doc) return null;
  return Object.fromEntries([["_id", doc._id], ...keys.map((key) => [key, doc[key]])]);
}

const withoutPassword = (doc: MockDoc) => {
  const copy: Record<string, unknown> = { ...doc };
  delete copy.password;
  return copy as MockDoc;
};

const populate = (doc: MockDoc): MockDoc => ({
  ...withoutPassword(doc),
  department: ref("/api/departments", doc.department, "name"),
  designation: ref("/api/designations", doc.designation, "name"),
  workLocation: ref("/api/cities", doc.workLocation, "name"),
  signedBy: ref(LIST, doc.signedBy, "firstName", "lastName", "email"),
});

defineMockCollection(LIST, {
  seed: people.map(toUser),
  messages: {
    list: "All  users fetched successfully",
    create: "New User Created Successfully",
    // the allusers route has no PUT/DELETE; the screen uses /api/users/register and /api/users/:id below
    update: "User data updated successfully",
    delete: "User deleted successfully",
  },
  populate,
});

/* ---------- routes the screen calls ---------- */

/*
 * The real allusers route does the search, filters, sort and paging in MongoDB
 * and adds `total` when paging is asked for. Mirrored here so the demo pages,
 * sorts and filters exactly like the live one. Without `page`/`limit` it still
 * returns everything, which is what the user pickers read.
 */
defineMockRoute("GET", LIST, ({ query }) => {
  const q = (query.get("q") ?? "").toLowerCase();
  const dept = query.get("dept") ?? "";
  const status = query.get("status") ?? "";
  const sort = query.get("sort") ?? "";
  const paged = query.has("page") || query.has("limit");

  const text = (doc: MockDoc, field: string) => String(doc[field] ?? "").toLowerCase();
  let rows = mockDocs(LIST).filter((doc) => {
    if (q && !USER_SEARCH_FIELDS.some((field) => text(doc, field).includes(q))) return false;
    if (dept && String(doc.department ?? "") !== dept) return false;
    if (status === "active" && doc.activeStatus !== "active") return false;
    if (status === "inactive" && (!doc.activeStatus || doc.activeStatus === "active")) return false;
    return true;
  });

  const parsed = parseUserSort(sort);
  rows = [...rows].sort((a, b) => {
    if (!parsed) return String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
    return parsed.direction * text(a, parsed.field).localeCompare(text(b, parsed.field));
  });

  const total = rows.length;
  if (paged) {
    const limit = Number(query.get("limit")) || DEFAULT_PAGE_SIZE;
    const page = Number(query.get("page")) || 1;
    rows = rows.slice((page - 1) * limit, page * limit);
    return { message: "All  users fetched successfully", data: rows.map(populate), total };
  }
  return { message: "All  users fetched successfully", data: rows.map(populate) };
});

defineMockRoute("GET", "/api/users", () => ({
  message: "All  users fetched successfully",
  data: mockDocs(LIST).filter((doc) => doc.activeStatus === "active").map(populate),
}));

defineMockRoute("POST", "/api/users/register", ({ body }) => {
  const docs = mockDocs(LIST);
  if (docs.some((doc) => doc.email === body.email)) throw new MockError("User already exists", 400);
  const now = new Date().toISOString();
  // the real route hashes the password and overwrites userCode with a uuid slice
  const doc: MockDoc = {
    ...body,
    password: "[hashed]",
    userCode: newMockId().slice(-7),
    _id: newMockId(),
    createdAt: now,
    updatedAt: now,
  };
  docs.push(doc);
  return { message: "User created successfully", data: undefined };
});

defineMockRoute("PUT", "/api/users/register", ({ body }) => {
  const doc = mockDocs(LIST).find((item) => item._id === body._id);
  if (!doc) throw new MockError("No user found", 403);
  const update = { ...body };
  if (update.password) update.password = "[hashed]";
  else delete update.password;
  Object.assign(doc, update, { updatedAt: new Date().toISOString() });
  return { message: "User data updated successfully", data: populate(doc) };
});

defineMockRoute("DELETE", "/api/users/:id", ({ params }) => {
  const docs = mockDocs(LIST);
  const index = docs.findIndex((doc) => doc._id === params.id);
  if (index >= 0) docs.splice(index, 1);
  return { message: "User deleted successfully", data: undefined };
});
