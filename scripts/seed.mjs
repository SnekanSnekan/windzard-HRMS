/*
 * Seeds a DEVELOPMENT database with master data, two sign-in accounts and a few
 * sample tasks.
 *
 *   SEED_CONFIRM=yes npm run seed
 *
 * Reads `mongo_url` from .env.local (preferred) or .env, so pointing the seed at
 * a local database is a .env.local change, not an edit to this file.
 *
 * Safety:
 *  - refuses to run unless SEED_CONFIRM=yes, and never when NODE_ENV=production;
 *  - refuses a database that already holds real data (more than a handful of
 *    users or tasks), so it cannot be pointed at the live cluster by accident.
 *    SEED_FORCE=yes overrides that check — do not use it on a shared database.
 *
 * Idempotent: every document is upserted on its natural key, so re-running adds
 * nothing twice and never overwrites an existing record. It writes through the
 * raw collections, so no schema is touched.
 *
 * Accounts (override with SEED_ADMIN_PASSWORD / SEED_EMPLOYEE_PASSWORD):
 *   admin@demo.com     Admin@123      userType "employer" → Admin
 *   employee@demo.com  Employee@123   userType "employee" → Employee
 *
 * Roles: seeded users carry only the legacy `userType`. Give them RBAC roles with
 *   RBAC_MIGRATE_CONFIRM=yes npm run rbac:migrate
 */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const url = process.env.mongo_url;
if (!url) throw new Error("mongo_url is not set (put it in .env.local or .env)");
if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production");

// Hand-parsed, not via URL(): a direct connection string lists several hosts
// separated by commas, which URL() rejects — and its error would quote the
// whole string, credentials included.
const withoutScheme = url.replace(/^mongodb(\+srv)?:\/\//, "");
const afterCredentials = withoutScheme.slice(withoutScheme.lastIndexOf("@") + 1);
const [hostPart = "", rest = ""] = afterCredentials.split(/\/(.*)/);
const target = `${hostPart.split(",")[0]}/${rest.split("?")[0] || "(default)"}`;
if (process.env.SEED_CONFIRM !== "yes") {
  console.log(`This would write seed data to ${target}.\nRe-run with SEED_CONFIRM=yes to continue.`);
  process.exit(1);
}

await mongoose.connect(url, { serverSelectionTimeoutMS: 20000 });
const db = mongoose.connection.db;
const now = new Date();

/*
 * Guard: a populated database is somebody's real data, not a seed target.
 * A database this script has seeded before carries a marker, so re-running on
 * it stays allowed however much seed data it now holds; a populated database
 * without the marker is refused.
 */
const MARKER = { _id: "windzard-seed" };
const [userCount, taskCount, marker] = await Promise.all([
  db.collection("users").countDocuments(),
  db.collection("tasks").countDocuments(),
  db.collection("seedmeta").findOne(MARKER),
]);
if (!marker && (userCount > 5 || taskCount > 100) && process.env.SEED_FORCE !== "yes") {
  console.error(
    `Refusing to seed ${target}: it already holds ${userCount} users and ${taskCount} tasks ` +
      `and was not seeded by this script.\nThis looks like a real database. ` +
      `Point mongo_url at a development database instead.`
  );
  await mongoose.disconnect();
  process.exit(1);
}
await db.collection("seedmeta").updateOne(MARKER, { $set: { lastRun: now }, $setOnInsert: { firstRun: now } }, { upsert: true });

console.log(`Seeding ${target}${marker ? " (seeded before)" : ""}\n`);

/** Upsert docs that do not exist yet (matched on `key`); returns naturalKey → _id */
async function seed(collection, key, docs) {
  const ids = {};
  let added = 0;
  for (const doc of docs) {
    const filter = Object.fromEntries(key.map((field) => [field, doc[field]]));
    // a doc may set its own createdAt (attendance is queried by it, not by `date`)
    const result = await db
      .collection(collection)
      .updateOne(filter, { $setOnInsert: { createdAt: now, updatedAt: now, __v: 0, ...doc } }, { upsert: true });
    if (result.upsertedCount) added += 1;
    ids[doc[key[0]]] = (await db.collection(collection).findOne(filter))._id;
  }
  console.log(`  ${collection.padEnd(14)} ${String(added).padStart(3)} added, ${docs.length - added} already there`);
  return ids;
}

/* ---------- master data (names follow the taxonomy the app already uses) ---------- */

const states = await seed("states", ["name"], [
  { name: "Tamil Nadu" },
  { name: "Karnataka" },
  { name: "Kerala" },
  { name: "Maharashtra" },
]);
const cities = await seed("cities", ["name"], [
  { name: "Chennai", state: states["Tamil Nadu"] },
  { name: "Coimbatore", state: states["Tamil Nadu"] },
  { name: "Madurai", state: states["Tamil Nadu"] },
  { name: "Bengaluru", state: states["Karnataka"] },
  { name: "Kochi", state: states["Kerala"] },
  { name: "Mumbai", state: states["Maharashtra"] },
]);
const departments = await seed("departments", ["name"], [
  { name: "Human Resources", deptCode: "HR", description: "People operations" },
  { name: "Sales", deptCode: "SAL", description: "Business development" },
  { name: "Marketing", deptCode: "MKT", description: "Brand and demand" },
  { name: "Operations", deptCode: "OPS", description: "Delivery and support" },
  { name: "Accounts", deptCode: "ACC", description: "Finance and payroll" },
]);
const designations = await seed("designations", ["name"], [
  { name: "Managing Director", slug: "managing-director", description: "" },
  { name: "Human Resources Executive", slug: "human-resources-executive", description: "" },
  { name: "Senior Human Resources Manager", slug: "senior-human-resources-manager", description: "" },
  { name: "Recruiter", slug: "recruiter", description: "" },
  { name: "Accounts Executive", slug: "accounts-executive", description: "" },
]);
const experiences = await seed("experiences", ["name"], [
  { name: "Freshers", description: "" },
  { name: "Information Technology", description: "" },
  { name: "Sales", description: "" },
  { name: "Telecalling", description: "" },
  { name: "Operations", description: "" },
]);
// NOTE: the Status model maps to the singular `status` collection, not `statuses`.
await seed("status", ["slug"], [
  { name: "Pending", slug: "pending", department: "Human Resources", description: "" },
  { name: "Screening", slug: "screening", department: "Human Resources", description: "" },
  { name: "Interview Scheduled", slug: "interview-scheduled", department: "Human Resources", description: "" },
  { name: "Selected", slug: "selected", department: "Human Resources", description: "" },
  { name: "Rejected", slug: "rejected", department: "Human Resources", description: "" },
]);
await seed("salestatuses", ["slug"], [
  { name: "New Lead", slug: "new-lead", description: "" },
  { name: "Contacted", slug: "contacted", description: "" },
  { name: "Proposal Sent", slug: "proposal-sent", description: "" },
  { name: "Closed Won", slug: "closed-won", description: "" },
]);
const clients = await seed("clients", ["clientName"], [
  { clientName: "Acme Industries", clientIndustry: "Manufacturing", email: "hr@acme.test", mobile: "9840000001", address1: "Guindy", pincode: "600032", state: states["Tamil Nadu"], city: cities["Chennai"] },
  { clientName: "Nova Software", clientIndustry: "Information Technology", email: "talent@nova.test", mobile: "9840000002", address1: "Whitefield", pincode: "560066", state: states["Karnataka"], city: cities["Bengaluru"] },
  { clientName: "Harbour Logistics", clientIndustry: "Logistics", email: "jobs@harbour.test", mobile: "9840000003", address1: "Willingdon Island", pincode: "682003", state: states["Kerala"], city: cities["Kochi"] },
]);

/* ---------- accounts ---------- */

const staff = [
  ["Priya", "Raman", "Human Resources", "Senior Human Resources Manager"],
  ["Arun", "Selvam", "Sales", "Recruiter"],
  ["Lakshmi", "Nair", "Human Resources", "Human Resources Executive"],
  ["Suresh", "Kumar", "Operations", "Recruiter"],
  ["Divya", "Menon", "Marketing", "Human Resources Executive"],
  ["Karthik", "Iyer", "Accounts", "Accounts Executive"],
  ["Anita", "Pillai", "Sales", "Recruiter"],
  ["Vijay", "Das", "Operations", "Recruiter"],
];

const accounts = [
  {
    email: "admin@demo.com", firstName: "Demo", lastName: "Admin", userType: "employer", role: "employer", isAdmin: true,
    plain: process.env.SEED_ADMIN_PASSWORD ?? "Admin@123", userCode: "SEED0001", mobileNumber: "9840012345",
    department: departments["Human Resources"], designation: designations["Managing Director"],
  },
  {
    email: "employee@demo.com", firstName: "Demo", lastName: "User", userType: "employee", role: "employee", isAdmin: false,
    plain: process.env.SEED_EMPLOYEE_PASSWORD ?? "Employee@123", userCode: "SEED0002", mobileNumber: "9840054321",
    department: departments["Human Resources"], designation: designations["Recruiter"],
  },
  // Staff for the Users / Letters / Payslip pickers. They share one password; it is
  // only ever a local development login.
  ...staff.map(([firstName, lastName, dept, desig], i) => ({
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@windzard.test`,
    firstName, lastName, userType: "employee", role: "employee", isAdmin: false,
    plain: process.env.SEED_EMPLOYEE_PASSWORD ?? "Employee@123",
    userCode: `SEED${String(i + 3).padStart(4, "0")}`,
    mobileNumber: String(9840100000 + i),
    department: departments[dept], designation: designations[desig],
  })),
];

const users = [];
for (const { plain, ...rest } of accounts) {
  users.push({
    ...rest,
    password: await bcrypt.hash(plain, 10),
    titles: "mr",
    isActive: true,
    // `/api/users` filters on activeStatus: "active", so a seeded user must carry it
    activeStatus: "active",
    workLocation: cities["Chennai"],
    address: "Windzard Technologies, Chennai",
    joinedDate: new Date(now.getFullYear() - 1, 0, 15),
    grossSalaryPerMonth: "45000",
    basicSalary: "22000",
    hra: "9000",
    bankName: "Demo Bank",
    accountNumber: `00000000${String(users.length + 1).padStart(2, "0")}`,
  });
}
const userIds = await seed("users", ["email"], users);
const adminId = userIds["admin@demo.com"];
const employeeId = userIds["employee@demo.com"];
const staffIds = staff.map(([f, l]) => userIds[`${f.toLowerCase()}.${l.toLowerCase()}@windzard.test`]);

/* ---------- sample tasks (enough rows to exercise the tables and paging) ---------- */

const first = ["Arun", "Divya", "Karthik", "Meena", "Nithya", "Prakash", "Ravi", "Sangeetha", "Vijay", "Yamuna"];
const last = ["Kumar", "Raman", "Selvam", "Iyer", "Nair", "Pillai", "Das", "Menon"];
const statuses = ["pending", "Screening", "Interview Scheduled", "Selected", "Rejected"];
const sources = ["Naukri", "LinkedIn", "Referral", "Walk-in"];
const clientIds = Object.values(clients);
const experienceIds = Object.values(experiences);
const cityNames = Object.keys(cities);

const tasks = Array.from({ length: 24 }, (_, i) => {
  const name = `${first[i % first.length]} ${last[i % last.length]}`;
  return {
    candidateName: name,
    candidateEmail: `${name.toLowerCase().replace(/\s+/g, ".")}@example.test`,
    candidatePhone: String(9700000000 + i),
    candidateLocation: cityNames[i % cityNames.length],
    taskStatus: statuses[i % statuses.length],
    sourcedFrom: sources[i % sources.length],
    client: clientIds[i % clientIds.length],
    experienceIn: experienceIds[i % experienceIds.length],
    currentCtc: `${3 + (i % 8)} LPA`,
    expectedCtc: `${5 + (i % 8)} LPA`,
    CurrentOrganisation: `Org ${String.fromCharCode(65 + (i % 6))}`,
    statusInterviewDate: new Date(now.getTime() + (i % 10) * 86_400_000).toISOString(),
    assignedTo: i % 3 === 0 ? employeeId : staffIds[i % staffIds.length],
    assignedBy: adminId,
    manualTask: true,
    files: "Nil",
  };
});
const taskIds = await seed("tasks", ["candidateEmail"], tasks);

/* ---------- per-module sample data ---------- */

const day = (offset) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
const everyone = [employeeId, ...staffIds];

// Attendance: today for everyone, plus the past 6 working days
const attendance = [];
for (let back = 0; back < 7; back += 1) {
  const date = day(-back);
  if (date.getDay() === 0) continue; // Sundays are off
  everyone.forEach((user, i) => {
    const out = back === 0 && i % 3 === 0 ? null : "18:0" + (i % 6); // a few are still in office today
    // the API windows "today" and "this month" on createdAt, so it has to be the real day
    const stamp = (hours, minutes) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes).toISOString();
    attendance.push({
      user, date,
      createdAt: new Date(stamp(9, 10 + (i % 40))),
      updatedAt: new Date(stamp(18, 0)),
      officeIn: stamp(9, 10 + (i % 40)),
      officeOut: out ? stamp(18, i % 6) : null,
      lunchIn: stamp(13, 0), lunchOut: stamp(13, 45),
      totalWorkingHours: out ? "08:30" : null,
      status: "Present",
      ipAddress: "127.0.0.1",
      buttonDisabledOfficeIn: true,
      buttonDisabledOfficeOut: Boolean(out),
    });
  });
}
await seed("attendances", ["user", "date"], attendance);

await seed("leaverequests", ["requestedBy", "startDate"], [
  { requestedBy: employeeId, startDate: day(3), endDate: day(4), reason: "Family function", approvalStatus: "inprocessing", approvalRemarks: "nil" },
  { requestedBy: employeeId, startDate: day(-20), endDate: day(-19), reason: "Fever", approvalStatus: "approved", approvalRemarks: "Get well soon", approvedBy: adminId },
  { requestedBy: staffIds[0], startDate: day(7), endDate: day(11), reason: "Annual leave", approvalStatus: "inprocessing", approvalRemarks: "nil" },
  { requestedBy: staffIds[1], startDate: day(-5), endDate: day(-5), reason: "Personal work", approvalStatus: "rejected", approvalRemarks: "Short notice", approvedBy: adminId },
  { requestedBy: staffIds[2], startDate: day(14), endDate: day(16), reason: "Wedding", approvalStatus: "approved", approvalRemarks: "Approved", approvedBy: adminId },
]);

await seed("paysliprequests", ["requestedBy", "payslipPeriod"], [
  { requestedBy: employeeId, payslipPeriod: new Date(now.getFullYear(), now.getMonth() - 1, 1), status: "inprocessing", remarks: "nil", approvedBy: null, payslip: null },
  { requestedBy: staffIds[0], payslipPeriod: new Date(now.getFullYear(), now.getMonth() - 2, 1), status: "approved", remarks: "Issued", approvedBy: adminId, payslip: null },
  { requestedBy: staffIds[3], payslipPeriod: new Date(now.getFullYear(), now.getMonth() - 1, 1), status: "inprocessing", remarks: "nil", approvedBy: null, payslip: null },
]);

const deptIds = Object.values(departments);
const clientIdList = Object.values(clients);

await seed("notices", ["name"], [
  { name: "Revised leave policy", description: "Casual leave now accrues monthly.", reason: "Policy update", departments: deptIds, clients: [], files: [] },
  { name: "Office timing change", description: "From Monday the shift starts at 09:30.", reason: "Operations", departments: [departments["Operations"]], clients: [], files: [] },
  { name: "Payroll cut-off", description: "Submit claims before the 25th.", reason: "Finance", departments: [departments["Accounts"]], clients: [], files: [] },
]);

await seed("events", ["name"], [
  { name: "Annual Day", description: "Celebration at the Chennai office.", eventDate: day(21), reason: "Company event", departments: deptIds, clients: [], files: [] },
  { name: "Client review — Acme", description: "Quarterly hiring review.", eventDate: day(5), reason: "Client meeting", departments: [departments["Sales"]], clients: [clientIdList[0]], files: [] },
  { name: "Town hall", description: "Quarterly update from the MD.", eventDate: day(10), reason: "Company event", departments: deptIds, clients: [], files: [] },
]);

const year = now.getFullYear();
await seed("holidays", ["date"], [
  { date: `${year}-01-01`, reason: "New Year's Day", user: adminId },
  { date: `${year}-01-14`, reason: "Pongal", user: adminId },
  { date: `${year}-08-15`, reason: "Independence Day", user: adminId },
  { date: `${year}-10-02`, reason: "Gandhi Jayanti", user: adminId },
  { date: `${year}-12-25`, reason: "Christmas", user: adminId },
]);

const saleStatusIds = await db.collection("salestatuses").find({}).toArray();
await seed("saletasks", ["remarks"], [
  { date: day(-2), remarks: "Intro call booked with Acme", assignedBy: adminId, assignedTo: staffIds[1], salesStatus: saleStatusIds[0]?._id, client: clientIdList[0], files: [] },
  { date: day(-1), remarks: "Proposal shared with Nova Software", assignedBy: adminId, assignedTo: staffIds[6], salesStatus: saleStatusIds[2]?._id, client: clientIdList[1], files: [] },
  { date: day(0), remarks: "Harbour Logistics contract signed", assignedBy: adminId, assignedTo: staffIds[1], salesStatus: saleStatusIds[3]?._id, client: clientIdList[2], files: [] },
  { date: day(1), remarks: "Follow up on Acme renewal", assignedBy: adminId, assignedTo: staffIds[6], salesStatus: saleStatusIds[1]?._id, client: clientIdList[0], files: [] },
]);

const month = (back) => new Date(now.getFullYear(), now.getMonth() - back, 1);

await seed("payslips", ["user", "payslipDateAndTime"], everyone.slice(0, 5).flatMap((user, i) =>
  [1, 2].map((back) => ({
    user,
    payslipDateAndTime: month(back),
    lossOfPay: "0",
    lossOfPayDays: "0",
    pf: "1800",
    esi: "350",
    tds: "0",
    otherDeductions: "0",
    totalEarnings: String(40000 + i * 2500),
    totalDeductions: "2150",
    netEarnings: String(40000 + i * 2500 - 2150),
    status: back === 1 ? "paid" : "generated",
  }))
));

// letterType holds the form's option value ("Offer" / "Relieving"), which is what
// the View button and the letter viewers match on. The other two rows are types
// the app has no letter for, so they deliberately get no View button.
await seed("employeeletters", ["user", "letterType"], [
  { user: employeeId, letterType: "Experience Letter", signedBy: adminId, relievedDate: "nil", reason: "Requested for a loan application" },
  { user: staffIds[0], letterType: "Relieving", signedBy: adminId, relievedDate: "2026-09-30", reason: "Resigned" },
  { user: staffIds[1], letterType: "Offer", signedBy: adminId, relievedDate: "nil", reason: "New joiner" },
  { user: staffIds[2], letterType: "Address Proof", signedBy: adminId, relievedDate: "nil", reason: "Bank account opening" },
]);

await seed("internships", ["user", "registerNumber"], [
  {
    user: staffIds[3], workingFor: "Engineering", internshipLetterType: "joining",
    institutionName: "Anna University", registerNumber: "AU2026001",
    completionDate: new Date(now.getFullYear(), now.getMonth() + 2, 15),
    department: departments["Human Resources"], remarks: "Six month internship", signedBy: adminId,
  },
  {
    user: staffIds[4], workingFor: "Marketing", internshipLetterType: "completion",
    institutionName: "PSG College of Technology", registerNumber: "PSG2026014",
    completionDate: new Date(now.getFullYear(), now.getMonth() - 1, 28),
    department: departments["Marketing"], remarks: "Completed", signedBy: adminId,
  },
]);

/*
 * The letter templates, version 1.
 *
 * The internship wording is transcribed from the issued letters; an admin edit
 * stores version 2 and leaves this one readable, so letters already handed out
 * can still be reproduced. The offer and relieving letters keep their wording
 * in their components, so their template carries only the title and the
 * letterhead design.
 */
await seed("lettertemplates", ["key", "version"], [
  {
    key: "internship-joining",
    version: 1,
    isCurrent: true,
    design: "wave",
    updatedBy: adminId,
    title: "SUB: INTERNSHIP OFFER OF APPOINTMENT",
    body: [
      "Dear {{name}} **[Roll No:  {{registerNumber}} ]** ,",
      "We are pleased to offer you the position of **{{department}}** for 3 months at **{{company}}, Chennai Branch,** we believe your skills and experience are suitable to work in our organization.",
      "1.Your commencement of employment will be effective with  **{{company}}** from **{{joinedDate}}.**",
      "2.The working days will be started from Monday to Saturday. The working hours would be Full-Time.",
      "3. Your monthly stipend will be **Rs.{{stipend}}/- per month,** you will receive a variable number of incentives based on your performance. After the completion of your target.",
      "4. The certificates and the documents produced by you will be subjected to verifications and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.",
      "We welcome you and we are confident that you will contribute in building **{{company}}** into a world-class organization.",
      "**For {{company}}**",
    ],
  },
  {
    key: "internship-completion",
    version: 1,
    isCurrent: true,
    design: "wave",
    updatedBy: adminId,
    title: "SUB: INTERNSHIP COMPLETION LETTER",
    body: [
      "We are glad to inform you that **{{name}}** of from **{{institution}}**, with Register Number: **{{registerNumber}}**, has successfully completed his internship at **{{company}}** from **{{joinedDate}} to {{completionDate}}.**",
      "During his internship, he was exposed to the various activities under the **{{department}}** ,",
      "We found him extremely inquisitive and hard working. He was very much interested to learn the functions of our core division and willing to put his efforts and get into the depth of the subject to understand it better.",
      "His association with us was very fruitful and we wish him all the best in his future endeavours.",
      "**For {{company}}**",
    ],
  },
  {
    key: "employee-offer",
    version: 1,
    isCurrent: true,
    design: "wave",
    updatedBy: adminId,
    title: "Subject: {{letterType}} Letter",
    body: [
      "Dear ** {{firstName}} {{lastName}},**",
      "We are pleased to offer you the position of **{{designation}}** at Windzard Technologies Private Limited,**{{location}}**, we believe your skills and experience are suitable to work in our organization",
      "1. Your commencement of employment will be effective with windzard technologies private limited from **{{joinedDate}} **",
      "Your monthly salary will be **Rs.₹{{salary}}/- per month**, you will receive a variable amount of incentives based on your performance. After the completion of the probationary period, you will be eligible for the leave as per the companies’ policies",
      "2. The working days will be started from **Monday to Friday and monthly two Saturday as a holiday**. The working hours would be **10 am to 7 pm total of 9 hours including 45 minutes of break.**",
      "3. The certificates and the documents produced by you will be **subjected to verifications **and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.",
      "4. The certificates and the documents produced by you will be subjected to verifications and in case of any discrepancies found during the scrutiny of the documents, the offer extended by the Company shall stand automatically withdrawn.",
      "We welcome you and we are confident that you will contribute in building Windzard Technologies Private Limited into a world-class organization.\n** Best Wishes,**",
    ],
  },
  {
    key: "employee-relieving",
    version: 1,
    isCurrent: true,
    design: "wave",
    updatedBy: adminId,
    title: "To Whomsoever It May Concern ",
    body: [
      "This is Certify that **{{title}}.{{firstName}} {{lastName}}** was designated as \" **{{designation}}** \" with Windzard Ecommerce Private Limited ** {{joinedDate}} Till {{relievedDate}} **",
      "We thank you for your services to this company and wish you the best of luck in all your future endeavors",
      " **Best Wishes,** ",
    ],
  },
]);

// A short status history for the first few tasks, as the Tasks screen shows
const trackedTasks = Object.values(taskIds).slice(0, 6);
await seed("statustrackers", ["task", "currentStatus"], trackedTasks.map((task, i) => ({
  task,
  previousStatus: "pending",
  currentStatus: ["Screening", "Interview Scheduled", "Selected"][i % 3],
  remarks: "Moved by the recruiter",
  updatedBy: adminId,
})));

await mongoose.disconnect();
console.log(`\nSeed complete. Sign in at /login with admin@demo.com or employee@demo.com.`);
