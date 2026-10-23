/**
 * Demo data for /tasks (module 8): the recruitment pipeline. Messages are copied
 * from src/app/api/tasks/** route files. Filters behave like the routes, except
 * that text filters are literal, case-insensitive substrings (ledger #16) and the
 * employee list is always the caller's own tasks (ledger #26).
 */
import { MockError, defineMockCollection, defineMockRoute, mockDocs, newMockId, type MockDoc } from "../server";

const NBSP = " ";
const DAY = 86_400_000;
const now = Date.now();
const daysAgo = (days: number, hours = 10) => new Date(now - days * DAY + (hours - 10) * 3_600_000).toISOString();
const ymd = (offsetDays: number) => new Date(now + offsetDays * DAY).toISOString().slice(0, 10);
const file = (name: string) =>
  `https://firebasestorage.googleapis.com/v0/b/windzard-hrms.appspot.com/o/uploads%2F${encodeURIComponent(name)}?alt=media`;

/* Schema defaults (models/Task.ts): every free-text field defaults to "Nil" */
const NIL_FIELDS = [
  "files", "candidateName", "dob", "candidateBranch", "candidateLastCompany", "candidateEmail", "candidatePhone",
  "candidateAlternatePhone", "candidateLocation", "candidateState", "sourcedFrom", "sourcedFromOthers",
  "totalYearsOfExp", "currentCtc", "expectedCtc", "remarks", "workingStatus", "statusFollowUpDate",
  "statusecondFollowUpDate", "statusLastFollowUpDate", "statusCurrentCtc", "statusExpectedCtc", "statusCity",
  "statusState", "statusExceededAge", "statusInterviewLocation", "statusInterviewDate", "statusInterviewBranch",
  "statusCompanyFor", "statusCibilScore", "statusEmployeeCode", "statusScheduledForDiffCompany",
  "statusJoinedOrganisation", "statusOrganisationNeedToSpecify",
];
const withDefaults = (doc: Record<string, unknown>): Record<string, unknown> => ({
  ...Object.fromEntries(NIL_FIELDS.map((key) => [key, "Nil"])),
  client: null,
  experienceIn: null,
  createdBy: null,
  assignedTo: null,
  assignedBy: null,
  taskStatus: "pending",
  assignedDate: new Date().toISOString(),
  ...doc,
});

/* ---------- seeds ----------
 * client / experienceIn hold "@index" until first use: those collections are
 * registered after this module, with generated ids. */
type Seed = [
  name: string,
  phone: string,
  city: string,
  source: string,
  client: number,
  experience: number | null,
  years: string,
  ctc: string,
  expected: string,
  organisation: string,
  status: string,
  assignedTo: string,
  assignedBy: string,
  createdDaysAgo: number,
];

const SEEDS: Seed[] = [
  ["Priya Ramesh", "9840123456", "Chennai", "nakuri", 0, 1, "2", "3", "4", "Bajaj Finserv", "Interview Scheduled", "u-arun", "demo-admin", 0],
  ["Karthik Subramanian", "9884012345", "Chennai", "linkedin", 1, 2, "4", "5", "7", "Aditya Birla Sun Life", "Followup", "u-arun", "demo-admin", 0],
  ["Divya Lakshmi", "9789012345", "Coimbatore", "referral", 4, 0, "fresher", "fresher", "2", "Nil", `Call Unanswered${NBSP}`, "u-arun", "u-hr", 1],
  ["Mohammed Irfan", "9952011223", "Chennai", "direct_resumes", 2, 1, "3", "3", "5", "Kotak Life", "Joined Organisation", "u-hr", "demo-admin", 2],
  ["Sneha Pillai", "9600112233", "Kochi", "indeed", 0, 2, "5", "6", "8", "SBI Life", "Selected", "u-hr", "demo-admin", 3],
  ["Vignesh Kumar", "9443322110", "Madurai", "apna_job_portal", 3, 0, "1", "2", "3", "Star Health", "Not Interested", "u-arun", "u-hr", 3],
  ["Anitha Balakrishnan", "9500998877", "Chennai", "nakuri", 1, 1, "2", "3", "4", "Reliance Nippon Life", "2nd Followup", "u-arun", "demo-admin", 4],
  ["Rahul Verma", "9845011223", "Bengaluru", "linkedin", 1, 3, "7", "9", "12", "HDFC Ergo", "Expecting High Package", "demo-admin", "demo-admin", 5],
  ["Lakshmi Narayanan", "9381122334", "Hyderabad", "workindia", 3, 2, "4", "4", "6", "ICICI Lombard", "No Openings In The Location", "u-hr", "u-hr", 5],
  ["Gayathri Sundar", "9176543210", "Chennai", "referral", 0, 0, "fresher", "fresher", "2", "Nil", "pending", "u-arun", "demo-admin", 6],
  ["Arjun Prakash", "9677001122", "Coimbatore", "foundit", 4, 1, "3", "4", "5", "Max Bupa", `Interview${NBSP}Needs To Be Scheduled`, "u-arun", "u-hr", 7],
  ["Fathima Begum", "9445566778", "Chennai", "nakuri", 2, 1, "2", "2", "3", "Care Health", "Interview Feedback Pending", "u-hr", "demo-admin", 8],
  ["Suresh Babu", "9894455667", "Madurai", "others", 0, 3, "twentyAbove", "18", "22", "LIC of India", "Age Limit Exceeded", "u-arun", "demo-admin", 9],
  ["Meena Krishnan", "9025566778", "Chennai", "internshala", 1, 0, "fresher", "fresher", "fresher", "Nil", "Assessment Completed", "u-arun", "u-hr", 10],
  ["Naveen Raj", "9840998877", "Mumbai", "linkedin", 2, 2, "6", "7", "9", "Bharti AXA", `Offer Released${NBSP}`, "u-hr", "demo-admin", 11],
  ["Revathi Shankar", "9790011223", "Chennai", "telegram", 4, 1, "3", "3", "4", "Shriram Life", "Scheduled For Different Company", "u-arun", "demo-admin", 12],
  ["Prakash Raj", "9962233445", "Bengaluru", "nakuri", 1, 2, "5", "6", "7", "Tata AIG", "followup", "demo-admin", "u-hr", 13],
  ["Keerthana Mohan", "9087766554", "Coimbatore", "social_media", 0, 0, "1", "2", "3", "PolicyBazaar", "Call Back Later", "u-arun", "demo-admin", 14],
  ["Dinesh Kannan", "9443300112", "Chennai", "referral", 3, 1, "2", "3", "4", "Future Generali", "interview scheduled", "u-hr", "u-hr", 16],
  ["Aishwarya Venkat", "9600887766", "Kochi", "indeed", 2, 2, "4", "5", "6", "Niva Bupa", "Document Requested", "u-arun", "demo-admin", 18],
  ["Harish Chandran", "9842200113", "Chennai", "direct_resumes", 0, 1, "3", "4", "5", "Canara HSBC Life", "Already Working", "u-arun", "u-hr", 20],
  ["Swathi Iyer", "9176655443", "Bengaluru", "linkedin", 1, 3, "8", "10", "13", "Allianz Services", "Onboarding Processing", "u-hr", "demo-admin", 22],
  ["Manikandan S", "9894411220", "Madurai", "nakuri", 4, 0, "fresher", "fresher", "2", "Nil", "Switched Off", "u-arun", "demo-admin", 24],
  ["Janani Ravi", "9500122334", "Chennai", "apna_job_portal", 3, 1, "2", "2", "3", "Digit Insurance", "Rejected", "u-arun", "u-hr", 26],
  ["Bharath Kumar", "9363344556", "Hyderabad", "workindia", 2, 2, "5", "5", "7", "Go Digit", "joined organisation", "u-hr", "demo-admin", 28],
  ["Pooja Natarajan", "9445511226", "Chennai", "referral", 0, 0, "1", "1", "3", "Acko", `Assessment Link Shared${NBSP}`, "u-arun", "demo-admin", 30],
  ["Senthil Murugan", "9840455667", "Coimbatore", "nakuri", 1, 3, "10", "12", "15", "Max Life", "Looking For Higher Role", "demo-admin", "demo-admin", 32],
  ["Nandhini Selvam", "9791122335", "Chennai", "foundit", 4, null, "3", "3", "4", "Aegon Life", "Number Incorrect Or Not In Use ", "u-arun", "u-hr", 35],
  ["Ashok Rajan", "9884466778", "Madurai", "others", 2, 1, "2", "Nil", "Nil", "Nil", "Pending", "u-arun", "demo-admin", 38],
  ["Kavin Prasad", "9003344551", "Chennai", "linkedin", 0, 2, "4", "5", "6", "Bajaj Allianz", "Employee Code Pending", "u-hr", "demo-admin", 40],
];

const remarksFor = (status: string) =>
  ({
    "Interview Scheduled": "Interview fixed with branch manager",
    Followup: "Asked to call back after salary credit",
    "Joined Organisation": "Joined Anna Nagar branch",
    Selected: "Cleared final round",
    "Not Interested": "Not keen on field sales",
    "Expecting High Package": "Wants 12 LPA minimum",
  })[status.trim()] ?? "Profile shared with client";

const seed = SEEDS.map(
  ([name, phone, city, source, client, experience, years, ctc, expected, organisation, status, assignedTo, assignedBy, days], index) => {
    const id = `tk-${String(index + 1).padStart(2, "0")}`;
    const handle = name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/\.$/, "");
    const extras: Record<string, unknown> = {};
    if (status === "Interview Scheduled" || status === "interview scheduled" || status === "Interview Feedback Pending")
      extras.statusInterviewDate = ymd(3 + (index % 5));
    if (status === "Joined Organisation" || status === "joined organisation") extras.statusJoinedOrganisation = `EMP${4100 + index}`;
    if (status === "Followup" || status === "followup" || status === "2nd Followup") extras.statusFollowUpDate = ymd(2);
    if (status === "Age Limit Exceeded") extras.statusExceededAge = "46";
    if (source === "others") extras.sourcedFromOthers = index % 2 ? "Walk-in drive" : "College placement cell";
    return withDefaults({
      _id: id,
      // every fourth task is a manual task without a file
      files: index % 4 === 3 ? "Nil" : file(`${name.replace(/ /g, "_")}_Resume.${index % 3 === 0 ? "pdf" : index % 3 === 1 ? "docx" : "jpg"}`),
      manualTask: index % 4 === 3 ? `Call ${name} and confirm interest for the ${city} opening` : undefined,
      candidateName: name,
      candidateEmail: `${handle}@gmail.com`,
      candidatePhone: phone,
      candidateAlternatePhone: index % 3 === 0 ? `9${phone.slice(1, 9)}0${index % 10}` : "Nil",
      dob: `${1988 + (index % 12)}-${String((index % 12) + 1).padStart(2, "0")}-${String((index % 27) + 1).padStart(2, "0")}`,
      candidateLocation: city,
      sourcedFrom: source,
      client: `@${client}`,
      experienceIn: experience === null ? null : `@${experience}`,
      totalYearsOfExp: years,
      currentCtc: ctc,
      expectedCtc: expected,
      workingStatus: organisation === "Nil" ? "fresher" : index % 5 === 0 ? "noticePeriod" : "working",
      CurrentOrganisation: organisation,
      taskStatus: status,
      remarks: remarksFor(status),
      assignedTo,
      assignedBy,
      createdBy: assignedBy,
      createdAt: daysAgo(days, 9 + (index % 8)),
      updatedAt: daysAgo(Math.max(0, days - (index % 3)), 12 + (index % 6)),
      ...extras,
    });
  }
);

defineMockCollection("/api/tasks", {
  seed,
  messages: {
    list: "Filtered tasks fetched successfully",
    create: "Task added successfully",
    update: "Task Update Successfully",
    delete: "Task deleted successfully",
  },
});

/* ---------- references ---------- */

const tasks = () => {
  const docs = mockDocs("/api/tasks");
  for (const doc of docs) {
    for (const [key, path] of [["client", "/api/clients"], ["experienceIn", "/api/experiences"]] as const) {
      const value = doc[key];
      if (typeof value === "string" && value.startsWith("@")) doc[key] = mockDocs(path)[Number(value.slice(1))]?._id ?? null;
    }
  }
  return docs;
};

// real users carry a userCode; the shared demo users don't, so the tracker adds one
const USER_CODES: Record<string, string> = { "demo-admin": "WZ001", "u-hr": "WZ002", "u-arun": "WZ014" };
const user = (id: unknown, withCode = false) => {
  const doc = mockDocs("/api/users/allusers").find((item) => item._id === id);
  if (!doc) return null;
  const person = { _id: doc._id, firstName: doc.firstName, lastName: doc.lastName, email: doc.email };
  return withCode ? { ...person, userCode: (doc.userCode as string | undefined) ?? USER_CODES[doc._id] } : person;
};
const find = (path: string, id: unknown) => mockDocs(path).find((doc) => doc._id === id) ?? null;

/** .populate assignedTo/assignedBy ('firstName lastName email'), client ('clientName clientIndustry'), experienceIn ('name') */
function populate(doc: MockDoc, fullExperience = false) {
  const client = find("/api/clients", doc.client);
  const experience = find("/api/experiences", doc.experienceIn);
  return {
    ...doc,
    assignedTo: user(doc.assignedTo),
    assignedBy: user(doc.assignedBy),
    client: client && { _id: client._id, clientName: client.clientName, clientIndustry: client.clientIndustry },
    experienceIn: experience && (fullExperience ? experience : { _id: experience._id, name: experience.name }),
  };
}

const byNewest = (a: MockDoc, b: MockDoc) => Date.parse(b.createdAt) - Date.parse(a.createdAt);

/* ---------- list filters (GET /api/tasks and /api/tasks/[taskId]) ---------- */

/** The client escapes regex characters (ledger #16); undo that and match a literal substring. */
const contains = (value: unknown, search: string) =>
  String(value ?? "").toLowerCase().includes(search.replace(/\\(.)/g, "$1").toLowerCase());

const localDay = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  const start = new Date(year, (month ?? 1) - 1, day ?? 1).getTime();
  return [start, start + DAY] as const;
};

function listTasks(query: URLSearchParams, defaultLimit: number, ownerId?: string) {
  const param = (key: string) => query.get(key) ?? "";
  const page = Number.parseInt(param("page") || "1", 10);
  const limit = Number.parseInt(param("limit") || String(defaultLimit), 10);

  // assignedBy / assignedTo / clients match by email or name first; no match = no filter (as the routes do)
  const ids = (path: string, field: string, search: string) =>
    search ? mockDocs(path).filter((doc) => contains(doc[field], search)).map((doc) => doc._id) : [];
  const assignedBy = ids("/api/users/allusers", "email", param("searchAssignedBy"));
  const assignedTo = ids("/api/users/allusers", "email", param("searchAssignedTo"));
  const clients = ids("/api/clients", "clientName", param("searchClients"));

  const text: Array<[string, string]> = [
    ["candidateName", "searchName"],
    ["candidateEmail", "searchEmail"],
    ["candidatePhone", "searchPhone"],
    ["taskStatus", "searchStatus"],
    ["candidateLocation", "searchLocation"],
    ["statusInterviewDate", "searchMonth"],
    ["sourcedFrom", "searchSourcedFrom"],
    ["CurrentOrganisation", "selectedCurrentOrganisation"],
    ["currentCtc", "selectedCurrentCtc"],
  ];
  const experience = param("selectedExperienceIn");
  const created = param("selectedCreatedDate");
  const updated = param("selectedUpdatedDate");

  const matches = tasks()
    .filter((doc) => {
      // ledger #26: the employee route always stays on the caller's tasks
      if (ownerId && doc.assignedTo !== ownerId) return false;
      if (!text.every(([field, key]) => !param(key) || contains(doc[field], param(key)))) return false;
      if (assignedBy.length && !assignedBy.includes(doc.assignedBy as string)) return false;
      if (!ownerId && assignedTo.length && !assignedTo.includes(doc.assignedTo as string)) return false;
      if (clients.length && !clients.includes(doc.client as string)) return false;
      // the employee route has the experience filter commented out
      if (!ownerId && experience && experience !== "Nil" && doc.experienceIn !== experience) return false;
      for (const [value, field] of [[created, "createdAt"], [updated, "updatedAt"]] as const) {
        if (!value) continue;
        const [start, end] = localDay(value);
        const time = Date.parse(doc[field]);
        if (time < start || time >= end) return false;
      }
      return true;
    })
    .sort(byNewest);

  const result = {
    message: ownerId ? "All Tasks Assigned To You Fetched Successfully" : "Filtered tasks fetched successfully",
    data: matches.slice((page - 1) * limit, page * limit).map((doc) => {
      const populated = populate(doc);
      // the admin route adds the Experience's name, "Unknown" when there is none
      // (the legacy constant is deliberately not reproduced — API-COMPARISON-REPORT.md §1)
      const experience = populated.experienceIn as { name?: string } | null | undefined;
      return ownerId ? populated : { ...populated, experienceInName: experience?.name || "Unknown" };
    }),
    total: matches.length,
    page,
    totalPages: Math.ceil(matches.length / limit),
  };
  return result;
}

/* ---------- routes (specific paths first: /api/tasks/:taskId would match them) ---------- */

defineMockRoute("GET", "/api/tasks/taskStats", () => ({
  message: "All Task Stats Fetched Successfully",
  data: tasks().slice().sort(byNewest).map((doc) => populate(doc, true)),
}));

defineMockRoute("GET", "/api/tasks/taskStats/:taskId", ({ params }) => ({
  message: "All EMP Task Stats Fetched Successfully",
  data: tasks()
    .filter((doc) => doc.assignedTo === params.taskId)
    .sort(byNewest)
    // this route does not populate experienceIn
    .map((doc) => ({ ...populate(doc), experienceIn: doc.experienceIn })),
}));

defineMockRoute("POST", "/api/tasks/employee-tasks", ({ body }) => {
  const { files, ...rest } = body;
  const list = Array.isArray(files) ? (files as string[]) : [];
  const stamp = new Date().toISOString();
  const doc = withDefaults({ ...rest, files: list.length ? list[0] : "nil", _id: newMockId(), createdAt: stamp, updatedAt: stamp }) as MockDoc;
  tasks().unshift(doc);
  const result = { message: "Tasks added successfully", newlyCreatedTasks: doc, data: undefined };
  return result;
});

/* status tracker */
defineMockCollection("/api/tasks/tracker", {
  seed: [
    ["tk-01", "pending", "Followup", "Candidate asked for a call on Monday", "u-arun", 0.5],
    ["tk-01", "Followup", "Interview Scheduled", "Interview fixed with branch manager", "u-arun", 0.2],
    ["tk-04", "pending", "Interview Scheduled", "Shortlisted for Velachery branch", "u-hr", 2],
    ["tk-04", "Interview Scheduled", "Selected", "Cleared both rounds", "u-hr", 1.5],
    ["tk-04", "Selected", "Joined Organisation", "joined anna nagar branch", "demo-admin", 1],
    ["tk-05", "pending", "Selected", "CLEARED FINAL ROUND", "demo-admin", 2.5],
    ["tk-08", "pending", "Expecting High Package", "Wants 12 LPA minimum", "demo-admin", 4],
    ["tk-13", "Followup", "Age Limit Exceeded", "", "u-arun", 8],
    ["tk-15", "Interview Scheduled", `Offer Released${NBSP}`, "Offer mailed by client HR", "u-hr", 10],
    ["tk-17", "pending", "followup", "Busy, call after 6 PM", "u-hr", 12],
  ].map(([task, previousStatus, currentStatus, remarks, updatedBy, days]) => ({
    task,
    previousStatus,
    currentStatus,
    remarks,
    updatedBy,
    createdAt: daysAgo(days as number),
  })),
  messages: {
    list: "All Status Fetched Successfully",
    create: "Status created successfully",
    update: "Status Update Successfully",
    delete: "Status deleted successfully",
  },
  // .populate("updatedBy", "firstName lastName email userCode").populate('task', "candidateName")
  populate: (doc) => trackerView(doc),
});

const trackerView = (doc: MockDoc) => {
  const task = find("/api/tasks", doc.task);
  return { ...doc, updatedBy: user(doc.updatedBy, true), task: task && { _id: task._id, candidateName: task.candidateName } };
};
const trackers = () => mockDocs("/api/tasks/tracker").slice().sort(byNewest);

defineMockRoute("GET", "/api/tasks/tracker", () => ({
  message: "All Status Fetched Successfully",
  data: trackers().map(trackerView),
}));

defineMockRoute("GET", "/api/tasks/tracker/:taskId", ({ params }) => ({
  message: "All Status Trackers Fetched Successfully",
  data: trackers().filter((doc) => doc.task === params.taskId).map(trackerView),
}));

/* admin list + single/bulk update and delete */
defineMockRoute("GET", "/api/tasks", ({ query }) => listTasks(query, 10));

defineMockRoute("GET", "/api/tasks/:taskId", ({ params, query }) => listTasks(query, 50, params.taskId));

defineMockRoute("POST", "/api/tasks", ({ body }) => {
  const files = body.files;
  if (!Array.isArray(files)) throw new MockError("Cannot read properties of undefined (reading 'length')", 400);
  const stamp = new Date().toISOString();
  // one task per uploaded file; no files → nothing is created (route.ts)
  const created = (files as string[]).map((url) =>
    withDefaults({
      files: url,
      createdBy: body.createdBy,
      manualTask: body.manualTask,
      assignedTo: body.assignedTo,
      assignedBy: body.assignedBy,
      _id: newMockId(),
      createdAt: stamp,
      updatedAt: stamp,
    }) as MockDoc
  );
  tasks().unshift(...created);
  const result = { message: "Task added successfully", newlyCreatedTasks: created, data: undefined };
  return result;
});

defineMockRoute("PUT", "/api/tasks", ({ body }) => {
  const stamp = new Date().toISOString();
  if (body._id) {
    const doc = tasks().find((item) => item._id === body._id);
    if (doc) Object.assign(doc, body, { updatedAt: stamp });
    return { message: "Task Update Successfully", data: doc ?? null };
  }
  const { taskIds, ...changes } = body;
  const ids = Array.isArray(taskIds) ? (taskIds as string[]) : [];
  const matched = tasks().filter((doc) => ids.includes(doc._id));
  for (const doc of matched) Object.assign(doc, changes, { updatedAt: stamp });
  return { message: "Tasks Updated Successfully", data: { acknowledged: true, matchedCount: matched.length, modifiedCount: matched.length } };
});

const removeTasks = (ids: string[]) => {
  const docs = tasks();
  let count = 0;
  for (const id of ids) {
    const index = docs.findIndex((doc) => doc._id === id);
    if (index >= 0) {
      docs.splice(index, 1);
      count += 1;
    }
  }
  return count;
};

defineMockRoute("DELETE", "/api/tasks", ({ body }) => {
  if (body._id) {
    const doc = find("/api/tasks", body._id);
    removeTasks([body._id as string]);
    return { message: "Task Deleted Successfully", data: doc };
  }
  const count = removeTasks(Array.isArray(body.taskIds) ? (body.taskIds as string[]) : []);
  return { message: "Tasks Deleted Successfully", data: { acknowledged: true, deletedCount: count } };
});

defineMockRoute("DELETE", "/api/tasks/:taskId", ({ params }) => {
  removeTasks([params.taskId]);
  const result = { message: "Task deleted successfully", data: undefined };
  return result;
});
