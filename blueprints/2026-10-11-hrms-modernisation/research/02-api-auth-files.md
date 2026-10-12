# 02 — Server side map: API routes, auth, file handling, business logic, upgrade hazards

Project: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms` (read-only audit, 2026-10-11)
Locked versions (package-lock.json): next 14.0.2, mongoose 7.5.1, mongodb 5.8.1 (transitive), jsonwebtoken 9.0.2, bcryptjs 2.4.3, multer 1.4.5-lts.1, sharp 0.33.2, aws4 1.12.0, cloudinary 1.40.0, next-connect 1.0.0, firebase 10.7.1, moment 2.29.4, num-words 1.2.3. `node_modules` is NOT installed in the folder. A production `.next` build (BUILD_ID dated Oct 28 2025) IS present.
Env vars referenced in code (names only): `mongo_url` (src/config/dbConfig.js:5), `jwt_secret` (users/login/route.js:34, helpers/tokenValidation.js:11, helpers/validateJWT.js:10). `.env` was not read.

---

## 0. Headline numbers

- **53 `route.js` files** under `src/app/api`, **102 exported handlers** (GET/POST/PUT/DELETE; no PATCH).
- Plus 1 non-route file `src/app/api/tasks/old_Cloudinay_upload_working.js` (exports GET/POST/PUT but Next ignores it — not routed, not imported anywhere; dead code).
- **0 server components that touch data**: every `page.js` is `"use client"`; only `src/app/layout.js` is a server component. All data flows through the API routes via axios from the browser.
- **No server-side `fetch()`**, no `next/headers` (`cookies()`/`headers()`), no `export const dynamic/revalidate/runtime` anywhere, no `next-connect` usage (dependency unused), no `sharp`/`aws4`/`cloudinary` SDK imports (dependencies unused).
- Response envelope everywhere: `{ message, data }` (200 implicit) / `{ message }` (500 or 400). **There is no `success` field anywhere.** A few routes add `data: null` on error; `/api/tasks` adds `total/page/totalPages` and `error`; two create routes return `newlyCreatedTasks` instead of `data`; logout errors return `{ error }`.
- **Every handler is unauthenticated in practice** (details in §2).

Common route-file shape (all files): `import { connectDB } ...; connectDB();` at module top (fire-and-forget, not awaited, no cached promise), then handlers that `await request.json()` and call Mongoose. PUT handlers almost always do `Model.findByIdAndUpdate(reqBody._id, { ...reqBody }, { new: true })` (mass assignment of whatever the client sends; Mongoose strict mode silently drops unknown keys). DELETE handlers do `Model.findByIdAndDelete(params.<id>)` (hard delete, no cascade, returns 200 even if nothing was deleted).

**Dynamic-segment naming trap (preserve!)** — in several `[id]` routes the GET treats the segment as a *user id* while DELETE treats it as the *document id*:

| Route | GET `[id]` means | DELETE `[id]` means |
|---|---|---|
| `/api/attendance/[attendanceId]` | User `_id` (filter `user`) | Attendance `_id` |
| `/api/attendance/todayattendance/[todayattendanceId]` | User `_id` | — |
| `/api/leave-requests/[leaveRequestId]` | User `_id` (filter `requestedBy`) | LeaveRequest `_id` |
| `/api/payslip-requests/[payslipReqId]` | User `_id` (filter `requestedBy`) | PayslipRequest `_id` |
| `/api/sales-tasks/[salesTaskId]` | User `_id` (filter `assignedTo`) | SaleTask `_id` |
| `/api/tasks/[taskId]` | User `_id` (filter `assignedTo`) | Task `_id` |
| `/api/tasks/taskStats/[taskId]` | User `_id` (filter `assignedTo`) | — |
| `/api/tasks/tracker/[taskId]` | Task `_id` (filter `task`) | — |

**Client calls to endpoints that do not exist (404 today):** `POST /api/uploads` (src/components/FileUploadForm.js:13), `PUT /api/task-management//update-task-from-csv` (src/app/tasks/admin/page.js:251).

---

## 1. Endpoint inventory

File path for every row = `src/app/api/<path>/route.js`. "Auth" column: **none** = no check at all; **validateJWT (no-op)** = calls `validateJWT(request)` without `await`, which can never reject (see §2.6). Error status is 500 unless stated. "Msg" strings are reproduced exactly (typos included) because clients display `response.data.message`.

### 1.1 Users / auth

| Path | Method | Input | Response | Auth | Models | Notes |
|---|---|---|---|---|---|---|
| `users` | GET | none | 200 `{data:[User], message:"All  users fetched successfully"}` (two spaces); err 500 `{data:null,message}` | none (check commented out, line 14) | User (+Department, Designation, City, State registered) | Filter `activeStatus:"active"`; `.select("-password")`; populate department{name}, designation{name}, workLocation{name}, signedBy{firstName lastName email}. **Statically prerendered at build** (GET-only file, never reads `request`) — see §5 H3. Returns bank/Aadhaar/PAN/salary fields. |
| `users/allusers` | GET | none | 200 `{data:[User], message:"All  users fetched successfully"}`; 500 `{data:null,message}` | none | User | Same populate as above, **no filter** (inactive users included). Dynamic (file also exports POST). |
| `users/allusers` | POST | JSON body = any User fields | 200 `{message:"New User Created Successfully", data:newUser}` | none | User | **No password hashing**, returns full doc **including password**. `userCode` not generated → schema default `"EMP"` (unique) → 2nd create fails E11000. No client caller found. |
| `users/[userId]` | DELETE | route `userId` | 200 `{message:"User deleted successfully"}` | validateJWT (no-op) | User | Hard delete; references in tasks/attendance/etc. left dangling. |
| `users/currentuser` | GET | cookie `token` | 200 `{data:user|null, message:"Current user fetched successfully"}`; 500 `{data:null, message}` | token decode only | User | `validateTokenAndGetUserId` returns an Error object (does not throw) on missing/invalid/expired token → `User.findById(<Error>)` → CastError → 500 with cast-error text. Deleted user + valid token → 200 `{data:null}`. `.select("-password")`. |
| `users/login` | POST | `{email, password}` | 200 `{message:"Login successful"}` + `Set-Cookie: token=<JWT>; Path=/; HttpOnly`; 400 `{message}` | public | User | Errors: `"User not found"`, `"User is inactive , please contact admin"`, `"Invalid password"` (user enumeration). Email matched exactly (no trim/lowercase on query). |
| `users/logout` | POST | none | 200 `{message:"Logout Successfully"}` + `token=""; Max-Age=0`; 500 `{error}` | public | — | Path not passed; relies on Next's ResponseCookies defaulting `path` to `/`. |
| `users/register` | POST | JSON body = any User fields (public `/register` page sends `name,email,password`; admin `UserForm` sends the full profile + `photo` URLs) | 200 `{message:"User created successfully"}`; **400** `{message}` (`"User already exists"` etc.) | **public** | User | `userCode = uuidv4().replace(/-/g,'').substring(0,7)`; bcrypt `genSalt(10)`. Body is mass-assigned (`userType`, `isActive`, `isAdmin`, salary… all settable). `name` is not a schema field → dropped. |
| `users/register` | PUT | `{_id, ...fields, password?}` | 200 `{message:"User data updated successfully", data}` (no password); **403** `{message}` on ANY error incl. `"No user found"` | none (commented, line 66) | User | If `password` truthy → re-hash (cost 10) else `delete reqBody.password`. Anyone can change anyone's password/role/isActive. |

### 1.2 Attendance

| Path | Method | Input | Response | Auth | Models | Notes |
|---|---|---|---|---|---|---|
| `attendance` | GET | none | 200 `{data, message:"All attendances fetched successfully"}` | none | Attendance, User | All rows, populate user (userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role), sort createdAt desc. **catch only logs and returns `undefined`** (route.js:23-27) → Next responds 500 "No response is returned from route handler". |
| `attendance` | POST | `{user, date, officeIn, status, ipAddress, ...}` | 200 `{message:"attendance created successfully", data}` | none | Attendance | No duplicate-per-day check server side. |
| `attendance` | PUT | `{_id, lunchIn|lunchOut|breakIn|breakOut|officeOut|totalWorkingHours|buttonDisabled*...}` | 200 `{message:"Attendance Updated Successfully", data}` | none | Attendance | Logs body. |
| `attendance/[attendanceId]` | GET | route = **user id** | 200 `{message:"All Attendance Fetched Successfully", data}` | none | Attendance, User | Current-month window computed in **server local TZ**, `createdAt >= firstDay && < lastDay 00:00` → **excludes the last day of the month** (route.js:46-48,54). `else` branch unreachable. |
| `attendance/[attendanceId]` | DELETE | route = attendance id | 200 `{message:"Attendance deleted successfully"}` | validateJWT (no-op) | Attendance | |
| `attendance/todayattendance` | GET | none | 200 `{data, message:"Today's attendances fetched successfully"}`; 500 `{data:null,message}` | none | Attendance, User | "Today" = `[local midnight, next local midnight)` on the **server clock** (route.js:10-12). **Statically prerendered at build** → serves the build-day result forever in the current build (§5 H3). |
| `attendance/todayattendance/[todayattendanceId]` | GET | route = **user id** | 200 `{message:"Today's Attendance Fetched Successfully", data}` | none | Attendance, User | Same server-local "today". Unreachable `else` would 500 (strictPopulate on `requestedBy`). Imports `validateJWT` as a **default** import that does not exist (line 4). |

### 1.3 Master data (identical CRUD pattern)

GET → `Model.find({})` (+populate) → 200 `{message, data}`; POST → `Model.create(body)` → `{message, data}`; PUT → `findByIdAndUpdate(body._id, {...body}, {new:true})` → `{message, data}`; `[id]` DELETE → `{message}` with validateJWT (no-op). No validation, no auth.

| Path | GET populate / sort | Messages (GET / POST / PUT / DELETE) | Model | Quirks |
|---|---|---|---|---|
| `cities`, `cities/[cityId]` | populate `state` (full), sort createdAt desc | "All Cities Fetched Successfully" / "City created successfully" / "City Updated Successfully" / "City deleted successfully" | City | |
| `clients`, `clients/[clientId]` | city{name}, state{name}, sort desc; GET passes `{status:200}` | "All allCompanies fetched successfully" / "Company created successfully" / "Company Update Successfully" / "Client deleted successfully" | Client | **`validateJWT()` called at module scope with no argument** (clients/route.js:11) → TypeError caught+logged at import time. Only route using `@/` alias imports. |
| `departments`, `departments/[departmentId]` | sort desc | "All Departments Fetched Successfully" / "Deptartment created successfully" / "Deptartment Update Successfully" / "Deptartment deleted successfully" | Department | |
| `designations`, `designations/[designationId]` | sort desc | "All designation Fetched Successfully" / "designation created successfully" / "designation Update Successfully" / "Designation deleted successfully" | Designation | |
| `states`, `states/[stateId]` | none, no sort | "All States Fetched Successfully" / "State created successfully" / "State Update Successfully" / "State deleted successfully" | State | GET catch references undeclared `mongoose` (states/route.js:17) → ReferenceError → unhandled 500. |
| `experiences`, `experiences/[experienceId]` | none, no sort | "All Experiences Fetched Successfully" / "Experience created successfully" / "Experience Update Successfully" / "Experience deleted successfully" | Experience | Master list for `Task.experienceIn` (not experience letters). |
| `holidays`, `holidays/[holidayId]` | user (userType…role), sort desc | "All Holidays Fetched Successfully" / "Holiday created successfully" / "Holiday Updated Successfully" / "Holiday deleted successfully" | Holiday | `date` is a String. |
| `events`, `events/[eventId]` | departments{name}, clients{clientName}, sort desc | "All Events Fetched Successfully" / "event created successfully" / "event Update Successfully" / "Event deleted successfully" | Event | `files: [String]` holds Firebase/Cloudinary URLs. |
| `notices`, `notices/[noticeId]` | departments (full), clients{clientName clientIndustry}, sort desc | "All Notices Fetched Successfully" / "Notice created successfully" / "Notice Update Successfully" / "Notice deleted successfully" | Notice | GET catch references undeclared `mongoose` (notices/route.js:19). Schema object literal declares `departments`/`clients` twice (models/Notice.js:22-42) — last wins (ObjectId[] refs). |
| `status`, `status/[statusId]` | populate `department` (String path, no ref → no-op), sort desc | "All Status Fetched Successfully" / "Status created successfully" / "Status Update Successfully" / "Status  deleted successfully" (two spaces) | Status (task pipeline statuses) | POST: `name = name.toLowerCase()`, `slug = name.replace(/\s+/g,'-').trim().toLowerCase()` (route.js:28-29). PUT recomputes slug the same way but does NOT lowercase name (route.js:49). |
| `sales-tasks/status`, `sales-tasks/status/[statusId]` | sort desc | "All Status Fetched Successfully" / "Status created successfully" / "Status Update Successfully" / "Status deleted successfully" | SaleStatus | POST lowercases `name` only; `slug` (required) comes from client = original name with whitespace removed, case kept (SalesStatusForm.js:68). PUT recomputes slug dash+lowercase (route.js:46). Create vs update slugs therefore differ in format. |

### 1.4 HR documents and requests

| Path | Method | Input | Response | Auth | Models | Notes |
|---|---|---|---|---|---|---|
| `employee-letters` | GET | none | 200 `{data, message:"All Employee letters fetched successfully"}`; 500 `{data:null,message}` | none | EmployeeLetter, User | populate user{titles firstName lastName email mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber basicSalary hra conveyance telephoneAllowance otherAllowance stipend joinedDate} + nested designation{name}, workLocation{name}; signedBy{firstName lastName email} + designation{name}. |
| `employee-letters` | POST | `{user, letterType ("Offer"/"Relieving"/"nil"), signedBy, relievedDate, reason}` | 200 `{data, message:"Employee Letter created successfully"}` | none | EmployeeLetter | |
| `employee-letters` | PUT | `{_id,...}` | `{message:"Employee Letter Update Successfully", data}` | none | EmployeeLetter | |
| `employee-letters/[employeeLetterId]` | DELETE | id | `{message:"Employee Letter deleted successfully"}` | no-op | EmployeeLetter | |
| `internships` | GET | none | 200 `{data, message:"All internships fetched successfully"}`; 500 `{data:null,message}` | none | Internship, User, Department | populate user (select string ends with a stray `" ` token, route.js:17), nested designation/workLocation; signedBy{firstName lastName email}; department (full). |
| `internships` | POST / PUT | Internship fields `{user, workingFor, internshipLetterType, institutionName, registerNumber, completionDate, department, remarks, signedBy}` | "Internship created successfully" / "Internship Update Successfully" | none | Internship | PUT logs body. |
| `internships/[internshipId]` | DELETE | id | `{message:"Internship deleted successfully"}` | no-op | Internship | Logs id. |
| `leave-requests` | GET | none | 200 `{message:"All Client Fetched Successfully" (sic), data}` | none | LeaveRequest, User | populate requestedBy/approvedBy {firstName lastName email}, sort desc. |
| `leave-requests` | POST | `{requestedBy, approvedBy, startDate, endDate, reason}` | `{message:"Leave Requests created successfully", data}` | none | LeaveRequest | default approvalStatus `"inprocessing"`. |
| `leave-requests` | PUT | `{_id, approvalStatus ("yes"/"no"/""), approvalRemarks, approvedBy, startDate, endDate,...}` | `{message:"Leave Request Updated Successfully", data}` | none | LeaveRequest | No transition rules, no approver check. |
| `leave-requests/[leaveRequestId]` | GET | **user id** | `{message:"All Leave Requests By You Fetched Successfully", data}` | no-op | LeaveRequest | |
| `leave-requests/[leaveRequestId]` | DELETE | request id | `{message:"Leave Request deleted successfully"}` | no-op | LeaveRequest | |
| `payslips` | GET | none | `{message:"All payslips Fetched Successfully", data}` | none | Payslip, User | populate user{firstName lastName email mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber} + nested names. |
| `payslips` | POST / PUT | `{user, payslipDateAndTime, lossOfPay, lossOfPayDays, pf, esi, tds, otherDeductions, totalEarnings, totalDeductions, netEarnings, status, ...}` | "payslip created successfully" / "Payslip Update Successfully" | none | Payslip | Earnings components (basic/hra/…) sent by the form are **silently dropped** (not in schema). Numbers stored as Strings (`NaN` → `"NaN"`). |
| `payslips/[payslipId]` | DELETE | id | `{message:"Payslip Request deleted successfully"}` (sic) | no-op | Payslip | |
| `payslips/CalculatePayslipTotal` | GET | intended `req.body.{basics,hra,Conveyance}` | **always** 500 `{data:null, message:"req is not defined"}` | none | (imports Payslip) | Broken: uses undefined `req` (route.js:11). No client caller. |
| `payslip-requests` | GET | none | `{message:"All Payslips Requests Fetched Successfully", data}` | none | PayslipRequest, Payslip, User | populate approvedBy{firstName lastName email mobileNumber userCode}, requestedBy{… panNumber pfNumber bankName accountNumber} nested, payslip (full). |
| `payslip-requests` | POST / PUT | `{requestedBy, approvedBy, payslipPeriod, payslip, status ("yes"/"no"), remarks}` | "Payslip Requests Created Successfully" / "Payslip Requests Updated Successfully" | none | PayslipRequest | default status `"inprocessing"`. |
| `payslip-requests/[payslipReqId]` | GET | **user id**; handler signature `GET(request, params)` → reads `params.params.payslipReqId` (line 16) | same message as list | no-op | PayslipRequest | approvedBy select omits userCode. Imports `Chela_One` from `next/font/google` (line 2, unused). |
| `payslip-requests/[payslipReqId]` | DELETE | request id | `{message:"Payslip Request deleted successfully"}` | no-op | PayslipRequest | |

### 1.5 Tasks (recruitment pipeline) and sales tasks

| Path | Method | Input | Response | Auth | Models | Notes |
|---|---|---|---|---|---|---|
| `tasks` | GET | query: `page` (default 1), `limit` (default 10), `searchName, searchEmail, searchPhone, searchStatus, searchAssignedBy, searchAssignedTo, searchClients, searchLocation, searchMonth, searchSourcedFrom, selectedExperienceIn, selectedCurrentOrganisation, selectedCurrentCtc, selectedCreatedDate, selectedUpdatedDate` | 200 `{data:[task._doc + experienceInName], total, page, totalPages, message:"Filtered tasks fetched successfully"}`; 500 `{data:null, message:"Failed to fetch tasks due to an internal error", error}` | none | Task, User, Client, Experience | Text filters → `$regex` case-insensitive on raw input; assignedBy/assignedTo resolved via `User.find({email: new RegExp(input,'i')})`, clients via `Client.find({clientName: RegExp})` — these 3 lookups run **outside** the try (route.js:189-191). Date filters = moment local start-of-day to +1 day. `experienceIn !== 'Nil'` exact match. `experienceInName` lookup keys a map by a populated doc → effectively always `"Unknown"` (unused by client). |
| `tasks` | POST | `{files:[url], createdBy, assignedBy, assignedTo, manualTask}` | 200 `{message:"Task added successfully", newlyCreatedTasks}` (no `data`); **400** `{message}` | none | Task | One Task per file via `insertMany`. Empty `files` → nothing created, still 200. `files.length < 0` branch is dead. |
| `tasks` | PUT | single: `{_id, ...}`; bulk: `{taskIds:[...], ...fields}` | single `{message:"Task Update Successfully", data}`; bulk `{message:"Tasks Updated Successfully", data:<UpdateResult>}` | none | Task | Bulk = `updateMany({_id:{$in:taskIds}}, {$set: reqBody}, {multi:true})` (taskIds itself dropped by strict). |
| `tasks` | DELETE | **JSON body** single `{_id}` or bulk `{taskIds}` | `{message:"Task Deleted Successfully", data:<deleted doc>}` / `{message:"Tasks Deleted Successfully", data:<DeleteResult>}` | none | Task | DELETE with body. |
| `tasks/[taskId]` | GET | route = **user id**; same filters (minus selectedExperienceIn), `limit` default **50** | `{message:"All Tasks Assigned To You Fetched Successfully", data, total, page, totalPages}` (no experienceInName); 500 `{message}` | no-op | Task, User, Client, Experience | Logs searchParams. |
| `tasks/[taskId]` | DELETE | task id | `{message:"Task deleted successfully"}` | none (commented) | Task | |
| `tasks/admin` | POST | JSON with `files` | **always 500** — builds `NextResponse.json` but never `return`s it (route.js:32-35) | none | AdminTask | Module-scope `multer.diskStorage` to `path.join(path.dirname(__dirname),"uploads")` — never invoked, no writes. Dead. |
| `tasks/employee-tasks` | POST | `{files?, createdBy, assignedBy, assignedTo, manualTask, ...rest}` | 200 `{message:"Tasks added successfully", newlyCreatedTasks}`; 500 `{message}` | none | Task | `files` = `"nil"` if empty, else **only `files[0]`** kept (route.js:75-80). `request.json()` outside try. |
| `tasks/taskStats` | GET | none | `{message:"All Task Stats Fetched Successfully", data}` | none | Task, User, Client, Experience | Unbounded: all tasks + populates. **Statically prerendered** — current `.next` holds a ~40 MB snapshot. |
| `tasks/taskStats/[taskId]` | GET | **user id** | `{message:"All EMP Task Stats Fetched Successfully", data}` | none | Task, User, Client | |
| `tasks/tracker` | GET / POST / PUT | POST `{task, previousStatus, currentStatus, updatedBy, remarks}` | "All Status Fetched Successfully" / "Status created successfully" / "Status Update Successfully" | none | StatusTracker | populate updatedBy{firstName lastName email userCode}, task{candidateName}. |
| `tasks/tracker/[taskId]` | GET | task id | `{message:"All Status Trackers Fetched Successfully", data}` | none | StatusTracker | |
| `sales-tasks` | GET | none | `{message:"All Sales Task Fetched Successfully", data}` | none | SaleTask, SaleStatus, Client, User | populate salesStatus (full), client{clientName email mobile}, assignedTo/By{firstName lastName email}. |
| `sales-tasks` | POST | `{date, remarks, files:[url], assignedBy, assignedTo, salesStatus, client}` | "Sales Task created successfully" | none | SaleTask | |
| `sales-tasks` | PUT | `{_id,...}` | `{message:"Sales Task Update Successfully", data}` | none | SaleTask | **No `{new:true}` → returns the PRE-update document** (route.js:54). |
| `sales-tasks/[salesTaskId]` | GET | **user id** | **always 500** `{message:"Cannot populate path \`SalesStatus\`..."}` | no-op | SaleTask | `.populate('SalesStatus')` (wrong case) + Mongoose 7 `strictPopulate` → throws. Client calls this for non-admins (src/app/sales-tasks/page.js:78), so employees never see their sales tasks. |
| `sales-tasks/[salesTaskId]` | DELETE | sales task id | `{message:"Sales Task deleted successfully"}` | no-op | SaleTask | |

---

## 2. Auth

### 2.1 Token
- **JWT** via `jsonwebtoken` 9, HS256 default, payload `{ _id: user._id }` (+ iat/exp) — src/app/api/users/login/route.js:34-36.
- Secret: `process.env.jwt_secret`. Expiry: `expiresIn: "1d"`.
- Cookie: name **`token`**, set at login/route.js:39-42 with `{ path: "/", httpOnly: true }` only. **No `secure`, no `sameSite`, no `maxAge`/`expires`** → browser session cookie that outlives nothing but can carry an expired JWT; browsers apply their default SameSite (Lax in Chromium).
- Logout: logout/route.js:11 `response.cookies.set("token", "", { maxAge: 0 })`. Server keeps no session/denylist; a stolen token stays valid until its 1-day exp.
- Password hashing: **bcryptjs, `genSalt(10)`** (register POST line 21, register PUT line 72). Login uses `bcrypt.compare` (login/route.js:24). `users/allusers` POST stores plaintext.

### 2.2 Role model
- `User.userType` String, **default `"employer"`** (src/models/User.js:6-10). `"employer"` = admin, `"employee"` = staff. This is the ONLY flag the UI uses (`currentUser?.userType === "employer"`) — LayoutProvider.jsx:207 (admin vs employee menu), src/app/page.js:27, attendance/page.js:556, tasks/page.js:76-77, leave-requests/page.js:20, sales-tasks/page.js:24, payslip-requests/page.js:22, TaskBulkAssigForm.js:26, ShowEvent.js:15, ShowNotice.js:16, PayslipRequestForm.js:27, taskForm.js:80-81,324.
- Also present but effectively unused for authz: `isAdmin` Boolean default false (User.js:69-73); `role` String default `'employee'` (User.js:78-81) — only read in src/app/tasks/admin/page.js:35 (`role==="owner"`) and :545; EmployeeLetterForm offers owner/manager/employee.
- `isActive` Boolean default true — checked at login only (login/route.js:19). `activeStatus` String with `default: true` (→ `"true"`) — `/api/users` filters `activeStatus:"active"`.
- **No server-side role check exists anywhere.** All role gating is client-side rendering.

### 2.3 Helpers
- `src/helpers/tokenValidation.js` — `validateTokenAndGetUserId(request)`: reads `request.cookies.get("token")`, `jwt.verify(token, process.env.jwt_secret)`, returns `decoded._id`; on any failure it **returns** the Error object instead of throwing (line 15-17). Only actually invoked by `users/currentuser` (imported but commented out in users, users/allusers, attendance, employee-letters, internships, clients, payslips/CalculatePayslipTotal…).
- `src/helpers/validateJWT.js` — `validateJWT(request)`: reads cookie, `jwt.verify`, returns **`decodedData.userId`** (field never present — payload uses `_id`) and swallows all errors (try/catch → console.log). It never throws and callers never `await` it. **It is a no-op guard.** Call sites: every `[id]` DELETE route, `leave-requests/[leaveRequestId]` GET (line 14), `payslip-requests/[payslipReqId]` GET (line 15), `sales-tasks/[salesTaskId]` GET (line 45), `tasks/[taskId]` GET (line 20), module scope of `clients/route.js:11` (called with no argument).

### 2.4 Middleware (verbatim, src/middleware.js)
```js
import { NextResponse } from "next/server";

export function middleware(request) {
  let token = request.cookies.get("token")?.value;
  const { pathname } = request.nextUrl;
  const publicRoute = pathname === "/login" || pathname === "/register";
  // if the token is not present & if it is not a public route, redirect to login

  if (!token && !publicRoute) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // if the token is present & if it is a public route, redirect to home
  if (token && publicRoute) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/register", "/"],
};
```
- Runs only on `/`, `/login`, `/register`. Checks **presence** of the cookie only (no verification; any value passes). Every other page (`/allusers`, `/payslips`, `/tasks`, `/attendance`, …) and **every `/api/*` route is outside the matcher**.
- Edge runtime (Next 14 default for middleware).

### 2.5 Client-side auth state
- Redux Toolkit store (src/redux/store.js) with `users.currentUser` (src/redux/usersSlice.js) — in-memory only. **No localStorage/sessionStorage/document.cookie use anywhere in src.**
- `LayoutProvider.jsx:67-94`: on every pathname change outside `/login` and `/register`, if `currentUser` is null it calls `GET /api/users/currentuser`; on any error it calls `POST /api/users/logout`, shows "Please Login Again", clears Redux and `router.push("/login")`. This is the de-facto page protection for all non-matcher pages (client-side only).
- Login page (src/app/login/page.js:17-29) posts credentials then `router.push("/")`; it never stores anything client-side (cookie is httpOnly).
- Public `/register` page (src/app/register/page.js:17) posts `{name,email,password}` to `/api/users/register`.

### 2.6 Security gaps (ordered by severity)
1. **No API authentication.** No route verifies the JWT except `currentuser` (which only identifies). The `validateJWT` guard is a no-op (wrong claim name, not awaited, never throws). Middleware does not match `/api/*`. Any anonymous HTTP client can read/write/delete every collection.
2. **No authorization.** Role checks exist only in React (`userType === "employer"`). Employees can approve their own leave (`PUT /api/leave-requests` with `approvalStatus:"yes"`), approve payslip requests, edit payslips, bulk-reassign/delete tasks, delete users.
3. **Privilege escalation by self-registration.** `/register` is public; `POST /api/users/register` mass-assigns the body and `userType` defaults to `"employer"` → every self-registered account is an admin in the UI; callers can also set `isActive`, `isAdmin`, salary fields, etc.
4. **Account takeover.** `PUT /api/users/register` (unauthenticated) updates any user by `_id`, including resetting the password and changing `userType`/`isActive`.
5. **Plaintext password + password echo** in `POST /api/users/allusers` (stores unhashed, returns the doc with `password`).
6. **Mass PII exposure to anonymous callers:** `/api/users`, `/api/users/allusers` return full profiles minus password (bank account no., IFSC, UPI, Aadhaar, PAN, DOB, salary breakdown, parents' names, address); `employee-letters`, `payslips`, `payslip-requests`, `internships` populate PAN/PF/bank/account/salary fields.
7. **Mass assignment** on every POST/PUT (`Model.create(reqBody)`, `{...reqBody}`), including `createdAt`/`updatedAt`-style fields and foreign keys.
8. **Regex injection / ReDoS** — raw query params fed to `new RegExp()` and `$regex` in `tasks` and `tasks/[taskId]` GET (tasks/route.js:189-208; [taskId]/route.js:56-76).
9. **Unbounded responses** — `tasks/taskStats` (all tasks; ~40 MB prerender), `attendance` GET (all rows), `tracker` GET (all rows); `limit=0` disables the tasks limit.
10. **Attendance integrity is client-trusted** — timestamps (`new Date()` in the browser) and `ipAddress` (browser call to api.ipify.org) are supplied by the client; one-punch-per-day is enforced only by UI (AttendanceRegister.js:327 renders "Office In" only when today's list is empty).
11. **Cookie hardening missing** — no `secure`, no `sameSite`, no `maxAge` (login/route.js:39-42); state changes rely on cookies with no CSRF token (moot today because nothing checks the cookie).
12. **Login user enumeration and no rate limiting/lockout** (distinct "User not found" / "Invalid password" messages).
13. **Error message leakage** — raw `error.message` (Mongo cast/duplicate-key/validation text) returned in almost every catch.
14. **Hardcoded third-party config in client bundles** (see §3): Firebase web config objects with an `apiKey` field and IDs in `/firebaseConfig.js:8-16` and `src/utils/firebaseConfig.js:32-40` (active), plus a second, commented-out Firebase project config at `src/utils/firebaseConfig.js:8-16`; Cloudinary cloud name + **unsigned** upload preset hardcoded in 13 files (§3). Values intentionally not reproduced here. Firebase web keys are designed to be public, but storage security then depends entirely on Firebase Storage rules (not in repo) — an unsigned Cloudinary preset lets anyone upload to that account.
15. **`.gitignore` does not ignore `.env`** (only `.env*.local`) — risk of committing `mongo_url`/`jwt_secret`.
16. **Build artefacts contain PII snapshots**: `.next/server/app/api/users.body` (9.9 KB user list), `.next/server/app/api/tasks/taskStats.body` (~40 MB tasks + candidate PII), `.next/server/app/api/attendance/todayattendance.body`. Treat the `.next` folder (and any zip of the project — several `*.zip` names are in .gitignore) as sensitive. Contents were not read.
17. Firebase upload path `products/${file.name}` (src/helpers/fileUploadHandling.js:10) — same-named files overwrite each other across users/features.

---

## 3. File handling

**Summary: all user files go browser → Firebase Storage (primary) or Cloudinary (legacy) directly from client components; the server only stores the resulting URL strings in MongoDB. There are no active server-side writes to the local filesystem.**

| Mechanism | Where | Status |
|---|---|---|
| **Firebase Storage (client SDK v10)** | `src/helpers/fileUploadHandling.js:4-24` `uploadImagesAndReturnUrls(files)`: `getStorage(firebaseApp)`, `ref(storage, \`products/${file.name}\`)`, `uploadBytes`, then `getDownloadURL` → returns array of HTTPS URLs. App init `src/utils/firebaseConfig.js:25-43` (`export const firebaseApp = initializeApp(...)`). | **Active.** Used by TaskFormAdmin.js:116, taskFormEmployee.js:505,560, NoticeForm.js:141,193, EventForm.js:157,209, SalesTaskAddForm.js:114, SalesTaskEditForm.js:87, UserForm.js:167, UserEditForm.js:228. (taskForm.js:11 and TaskBulkAssigForm.js:10 import but do not call it.) |
| Root `/firebaseConfig.js` | Second copy of the same Firebase config; initializes an app but exports nothing; not imported by src. | Dead (but ships secrets-like config in repo). |
| **Cloudinary (REST, unsigned preset, from browser via axios)** | `https://api.cloudinary.com/v1_1/<cloud>/raw/upload` with `upload_preset` — EventFormAdmin.js:107-111, NoticeFormAdmin.js:95-99, TaskFormSales.js:96-100; `/image/upload` in OLD_taskForm.js:118-120. Helper `src/helpers/cloudinaryUploadHandling.js` (broken: uses undeclared `dispatch`, `SetLoading`, `axios`). Constants also declared (unused) in allusers/page.js:21-22, FirebaseUploadsForm.js:18-19, taskForm.js:40-41, taskFormEmployee.js:39-40, TaskFormAdmin.js:30-31, SalesTask{Add,Edit}Form.js:18-19, UserEditForm.js:29-30. | Legacy. EventFormAdmin/NoticeFormAdmin/TaskFormSales post the result to **`/api/tasks`** (not events/notices). Server-side `cloudinary` npm package is never imported. |
| `src/app/firebaseuploads/page.js` + `src/components/FirebaseUploadsForm.js` | Demo page that lists/deletes `/api/events`; its submit calls `handleCloudinaryUpload` which is commented out (FirebaseUploadsForm.js:48) → ReferenceError at click time. | Broken demo page (statically prerendered shell). |
| **multer** | `src/app/api/tasks/admin/route.js:5,12-25` module-scope `diskStorage` (destination `path.join(path.dirname(__dirname), "uploads")`), never executed (`multer(...).upload?.array` is undefined and the handler never runs it). `src/app/api/tasks/route.js:4-5` imports multer/path, unused. Old file has commented `public/uploads` disk storage. | Dead. No disk writes. |
| `src/components/FileUploadForm.js:13` | `axios.post('/api/uploads', formData)` | Endpoint does not exist (404). |
| sharp, aws4, next-connect, cloudinary (npm) | in package.json only | **Unused** — no imports in src. |
| **`public/uploads/`** | 26 static PNG icons/logo (e.g. `windzardtech.png`, `pdf.png`, `folder.png`, `manual.png`, `fileview.png`, `downloadic (1..5).png`). `public/assets/` holds logo/webp images. No user-generated content. | Static assets referenced by pages/letters (e.g. letter/payslip logo `/uploads/windzardtech.png`; LayoutProvider.jsx:241). `src/app/tasks/admin/page.js:519` links `/uploads/${record.fileName}` (AdminTask legacy — those files do not exist). |
| PDF generation | Entirely client-side: `html2canvas` + `jspdf` in PayslipViewForm.js:66-82, EmployeeOfferLetterView.js:89-119, EmployeeRelievingLetterView.js:87-107, InternshipViewForm.js:67-83, ViewInternshipLetter/page.js:16-32. | No server involvement; nothing persisted. |

**Where file URLs live in the DB**
- `User.photo: [String]` (User.js:251-253) — from UserForm/UserEditForm (`photo: fileUrls`). `User.documentChecklist: [String]` is a checklist of names, not files.
- `Task.files: String` (single URL, default `"Nil"`; Task.js:5-9) — `/api/tasks` POST creates one task per URL; `/api/tasks/employee-tasks` keeps only `files[0]` or `"nil"`.
- `SaleTask.files: [String]` (SalesTask.js:20-25).
- `Event.files: [String]` and `Notice.files: [String]` (default `"required"`, Notice.js:4-8).
- `AdminTask.fileName/filePath` (legacy, unused).

**Local filesystem writes:** none active. Serverless/container safe as far as uploads go. The only disk-coupled behaviour is build-time prerender output in `.next` (§5 H3).

---

## 4. Business logic to preserve (with file:line)

### 4.1 Payslip calculation (all client-side; server only stores strings)
- `src/app/api/payslips/CalculatePayslipTotal/route.js:9-29` — intended `totalPaid = basics + hra + Conveyance` from `req.body`; **always 500** (`req` undefined). No caller. Decide: keep as a 500 or drop.
- Create form `src/components/PayslipForm.js`:
  - L155-163 (runs on user select): `totalEarnings = (Number(findUser?.user?.hra)||0) + (Number(findUser?.basicSalary)||0) + (Number(findUser?.conveyance)||0) + (Number(findUser?.telephone)||0) + (Number(findUser?.otherAllowance)||0) + (Number(findUser?.stipend)||0)`. **Quirks:** `findUser.user.hra` is always undefined (findUser IS the user) → HRA counted as 0 on create; `telephone` is not a User field (real field `telephoneAllowance`) → always 0.
  - L185: `totalDeductions = + Number(lossOfPay) + Number(esi) + Number(pf) + Number(tds) + Number(otherDeductions)` — no `||0`, so any untouched field → `NaN`.
  - L189: `netEarnings = totalEarnings - totalDeductions`.
  - L56-107: submit attaches `user`, `payslipDateAndTime`, `totalEarnings`, `totalDeductions`, `netEarnings` and POSTs/PUTs `/api/payslips`.
- Edit form `src/components/PaySlipEditForm.js`: L114-118 same earnings formula but uses `findUser?.hra` (so **create and edit disagree on HRA**); L142 deductions; L146 net.
- `esiPercentage`, `pfPercentage`, `tdsPercentage`, `lopPerDay`, `lossOfPayDays` are displayed but **never used in any calculation**; `lossOfPay`, `pf`, `esi`, `tds` are typed in manually.
- Persistence: `Payslip` schema (src/models/Payslip.js:3-58) keeps only `user, payslipDateAndTime, lossOfPay, lossOfPayDays, pf, esi, tds, otherDeductions, totalEarnings, totalDeductions, netEarnings, status` — all amounts as **String**. Earnings components are dropped.
- Rendering `src/components/PayslipViewForm.js:160-224` and `PayslipRequestViewForm.js` (same lines, via `viewRecord.payslip`): earnings rows read `viewRecord.basics/hra/conveyance/telephone/otherAllowance` (not stored → blank); **literal "2" prefix bug** `₹2{viewRecord?.esi}` at PayslipViewForm.js:187 and PayslipRequestViewForm.js:187; labels "Total Amount Paid" = totalEarnings, "Total Earnings" = netEarnings. PDF filename = `getMonthYearFormat(payslipDateAndTime)` (L82, moment `"MMMM - YYYY"`).
- **Number-to-words:** `num-words` is `require`d in PayslipViewForm.js:19, PayslipRequestViewForm.js:19, EmployeeLetterViewForm.js:17, EmployeeOfferLetterView.js:17, EmployeeRelievingLetterView.js:17, InternshipViewForm.js:17 but **only invoked in dead `Old_*` components** (`numWords(record?.netEarnings).toUpperCase()` at Old_PayslipViewForm.js:274, Old_InterViewForm.js:274, Old_RelievingLetterViewForm.js:274). Live UI does not print amounts in words.
- Legacy `Salaryslip` model (src/models/Salaryslip.js, `ref:'users'`) is unused by any route.

### 4.2 Attendance and "today"
- Punch flow `src/components/AttendanceRegister.js`:
  - L85-102 loads `GET /api/attendance/todayattendance/${currentUser._id}`; L106-117 fetches public IP from `https://api.ipify.org/?format=json` in the browser.
  - L129-157 Office In → `POST /api/attendance {user, date:new Date(), officeIn:new Date(), status:"Present", ipAddress}` (browser clock).
  - L159-244 Lunch In/Out, Break In/Out → `PUT /api/attendance {_id, <field>: new Date(), buttonDisabled<Field>: true}`.
  - L248-287 Office Out → `totalWorkingHours = officeOut − officeIn` formatted `HH:MM:SS` (L250-260); **lunch/break NOT deducted**; PUT with `buttonDisabledOfficeOut:true`. (L277 `SetLoading(flase)` typo → ReferenceError in the error path.)
  - L300-305 per-row buttons disabled by the `buttonDisabled*` flags; L327 "Office In" shown only when today's list is empty.
- Admin manual form `src/components/AttendanceForm.js:95-109` POSTs with `status = 'present'` (lowercase) and `buttonDisabled* = 'true'|'false'` strings; Attendance schema default status `"Absent"`. Status casing differs between flows ("Present" vs "present"); the attendance table filter uses `record.status.startsWith(value)` with `'Present'` (attendance/page.js:507-522); AllAttendanceByUser.js:252 derives Present/Absent from `totalWorkingHours` truthiness instead.
- Server "today": `new Date(y, m, d)` and `new Date(y, m, d+1)` in **server-local time zone** (todayattendance/route.js:10-12; [todayattendanceId]/route.js:12-14), filtering on `createdAt` (not the `date` field).
- Server "this month": attendance/[attendanceId]/route.js:46-48 → `[1st 00:00, lastDay 00:00)` local — **last day of month excluded**.
- Time-zone risk: the production host is unknown (pm2 on an Indian domain; likely IST). On UTC infrastructure (most containers/serverless), "today" for IST users shifts by 5h30m (window becomes 05:30 IST → 05:30 IST). **Pin `TZ` explicitly (e.g. Asia/Kolkata) or compute boundaries with an explicit zone during the migration**, and decide whether to keep the last-day-of-month exclusion.
- Display: moment in the browser's zone (`hh:mm:ss A`, `DD-MM-YYYY`) — attendance/page.js:386-491, ShowCurrentUserAttendances.js:27-76.

### 4.3 Leave-request workflow
- Create (LeaveRequestForm.js:79-95): `requestedBy = currentUser._id`, `approvedBy = selected user` (chosen approver), dates, reason → `POST /api/leave-requests`. Server defaults `approvalStatus:"inprocessing"`, `approvalRemarks:"nil"`, `reason:"nil"` (models/LeaveRequest.js:24-39).
- Approve/reject (LeaveRequestForm.js:58-77): on edit, **`approvedBy` is overwritten with the current user** (L62) and `approvalStatus` chosen from `""` / `"yes"` / `"no"` (L209-211) → `PUT /api/leave-requests`.
- Display mapping (leave-requests/page.js:172-185 and 293-306): `"yes"` → Approved, `"no"` → Not Approved, anything else (incl. `"inprocessing"`, `""`) → In Processing. Staff columns mask a field with `'***'` (L116).
- Listing: admin → `GET /api/leave-requests`; others → `GET /api/leave-requests/${currentUser._id}` (page.js:30-48).
- No server-side transition rules (any status → any status, any caller).

### 4.4 Payslip-request workflow
- PayslipRequestForm.js:88-140: create sets `requestedBy=currentUser`, `approvedBy`, `payslipPeriod`, `payslip`; on edit, if an approver is selected `status` is **forced to `"yes"`** (L91-97). Options `""`/`"yes"`/`"no"` (L231-233). Schema default `"inprocessing"` (PayslipRequest.js:19-22). View/download buttons appear only for `"yes"` (payslip-requests/page.js:228-236, 371-379).

### 4.5 Task tracker / statuses / admin vs employee
- Status vocabulary lives in the `Status` collection (`name` lowercased + slug on POST, §1.3). Task `taskStatus` stores the **Status `name`** (taskForm.js:1242,1264 `value={status?.name}`), default `"pending"` (Task.js:122-126).
- Employees see a filtered status list: `excludedStatusSlugs` (taskForm.js:298-317, e.g. selected, rejected, abscond, offer-released, joined-organisation, assessment-*, document-requested, onboarding-completed, employee-code-pending) filtered at L321-329 when `userType === "employee"`.
- Status change (taskForm.js:583-608): `PUT /api/tasks` with the updated task, then `POST /api/tasks/tracker {task, previousStatus: task.taskStatus, currentStatus, updatedBy: currentUser._id, remarks}` (`currentDateAndTime`/`updatedDateAndTime: Date.now` are sent as functions and dropped). History read via `GET /api/tasks/tracker/${task._id}` (taskForm.js:273).
- Listing (tasks/page.js:95-99,139-143): admin → `/api/tasks?page&limit&filters`; others → `/api/tasks/${currentUser._id}?…` (assignedTo filter).
- Task creation: admin form uploads to Firebase then `POST /api/tasks` → one task per file (TaskFormAdmin.js:116-149); employee form → `POST /api/tasks/employee-tasks` (first file only) (taskFormEmployee.js:560-595); bulk assign/edit → `PUT /api/tasks {taskIds, ...}` (TaskBulkAssigForm.js:44).
- Stats (`src/components/TaskCountForEmps/page.js:22-27`): admin `GET /api/tasks/taskStats`, else `/api/tasks/taskStats/${id}`; counts by **exact, case- and whitespace-sensitive** `taskStatus` strings in Title Case, several with trailing spaces: `"Call Unanswered "` (L123), `"Not Interested "` (L199), `"Interview Needs To Be Scheduled "` (L276), plus "pending", "Call Back Later", "No Response", "Followup", "2nd Followup", "3rd And Final Followup", "Joined Organisation", "Switched Off", … (L117-319). Because Status POST lowercases names, newer statuses will not match these Title-Case literals — preserve or fix consciously.
- `src/components/TasksStatusCount/page.js:26,102,131` — client aggregation over `/api/users/` and `/api/status` (users list comes from the build-time-frozen `/api/users`).
- AdminTask/`/api/tasks/admin`: dead (always 500).

### 4.6 Sales tasks
- SaleStatus slug inconsistency (create = whitespace stripped, case kept; update = dashes + lowercase). Sales task PUT returns the old document. `/api/sales-tasks/[id]` GET always 500 (strictPopulate) — employees' list never loads. Admin uses `/api/sales-tasks` (sales-tasks/page.js:57-59).

### 4.7 Letters (offer / relieving / internship) — all client-rendered
- EmployeeLetter `letterType` values from the form: `"Offer"`, `"Relieving"`, `"nil"` (EmployeeLetterForm.js:206-208). Page picks the viewer by case-variant match (employee-letters/page.js:149 relieving|Relieving|RELIEVING; :156 offer|Offer|OFFER).
- EmployeeOfferLetterView.js: content from populated `user` (designation, workLocation, salary components), two canvases → 2-page PDF unless `letterType !== 'relieving'` (L107, lowercase compare); filename literal `` `internship_completion{month}.pdf` `` (L119 — template bug, braces are literal). Same filename bug at EmployeeRelievingLetterView.js:107, InternshipViewForm.js:83, ViewInternshipLetter/page.js:32.
- Internship letter (ViewInternshipLetter/page.js:149) hardcodes "for 3 months" and "Chennai Branch"; InternshipViewForm.js:192-193 hardcodes the position text. Date formatting `YYYY-MM-DD` from browser local date (EmployeeOfferLetterView.js:128, EmployeeRelievingLetterView.js:118, InternshipViewForm.js:97).
- "Experience" in this codebase = recruitment experience categories (`/api/experiences`), not experience letters; there is no experience-letter generator.

---

## 5. Next.js upgrade hazards (server side)

| # | Hazard | Where | Impact on Next 15 / 16 |
|---|---|---|---|
| H1 | **Synchronous `params` access** in route handlers | 22 dynamic route files: attendance/[attendanceId]:44-45,82-85; attendance/todayattendance/[todayattendanceId]:11,16; cities/[cityId]:9,12; clients/[clientId]:9,12; departments/[departmentId]:9,12; designations/[designationId]:9,12; employee-letters/[employeeLetterId]:9,12; events/[eventId]:9,12; experiences/[experienceId]:9,12; holidays/[holidayId]:9,12; internships/[internshipId]:8-12; leave-requests/[leaveRequestId]:10-12,32-35; notices/[noticeId]:9,12; payslips/[payslipId]:9,12; payslip-requests/[payslipReqId]:42-45; sales-tasks/[salesTaskId]:41-43,77-80; sales-tasks/status/[statusId]:9,12; states/[stateId]:9,12; status/[statusId]:9,12; tasks/[taskId]:17-18,174-177; tasks/taskStats/[taskId]:9-10; tasks/tracker/[taskId]:8-9; users/[userId]:9,12 | `params` is a Promise from 15 (sync access warns), sync access removed in 16 → `undefined` ids → `findByIdAndDelete(undefined)`/`find({user:undefined})` silently match nothing or the wrong set. Must become `const { id } = await ctx.params`. |
| H2 | Non-standard signature `GET(request, params)` + `params.params.payslipReqId` | payslip-requests/[payslipReqId]/route.js:12,16 | Needs `(await ctx.params).payslipReqId`. |
| H3 | **GET caching default flip** | GET-only handlers that never touch `request`: users/route.js:12, attendance/todayattendance/route.js:9, tasks/taskStats/route.js:11 (and payslips/CalculatePayslipTotal/route.js:9, which errors). The existing `.next/prerender-manifest.json` lists `/api/users`, `/api/attendance/todayattendance`, `/api/tasks/taskStats` with `initialRevalidateSeconds: false`. | Under Next 14 these respond with **build-time data forever** (stale active-user list, stale "today's attendance", 40 MB stale task stats). Next 15+ makes GET handlers dynamic by default → live data. "Identical behaviour" would require `export const dynamic = 'force-static'`; this is clearly a latent bug — recommend explicitly choosing dynamic and recording the decision. |
| H4 | `next/font/google` import inside a route handler | payslip-requests/[payslipReqId]/route.js:2 (`Chela_One`, unused) | Font loader in a server route module; may error or warn under Turbopack. Delete the import. |
| H5 | Default import of a module with no default export | attendance/todayattendance/[todayattendanceId]/route.js:4 (`import validateJWT from '.../validateJWT'`) | Webpack: warning only. Turbopack (default bundler for `next build` in 16): missing-export is a **compile error**. |
| H6 | `middleware.js` | src/middleware.js | Next 16 renames Middleware → `proxy.js` (`export function proxy`), runs on Node runtime by default; matcher semantics unchanged. |
| H7 | Module-scope side effects | `connectDB()` at top of every route file (e.g. users/login/route.js:6, clients/route.js:10); `validateJWT()` at clients/route.js:11 | Run at import time, including during `next build` page-data collection and prerender. Builds need DB env (or produce connection errors/timeouts); every import calls `mongoose.connect` again (no cached promise). Replace with a lazily-awaited singleton (and a Prisma singleton on `globalThis`). |
| H8 | Handlers that can return `undefined` | tasks/admin/route.js:28-100 (always); attendance/route.js:23-27 (error path) | Next returns 500 "No response is returned from route handler" — same in all versions; decide whether to preserve. |
| H9 | `request.json()` outside try | tasks/employee-tasks/route.js:72; tasks/admin/route.js:29; tasks/route.js:189-191 (DB lookups outside try) | Unhandled → generic 500 instead of the route's JSON error envelope. Same across versions. DELETE `/api/tasks` reads a JSON body (fine in Next; some proxies/CDNs strip DELETE bodies). |
| H10 | Mixed CJS/ESM | `require('mongodb')` tasks/route.js:15, tasks/[taskId]/route.js:11 (unused `ObjectId`); `require("multer")`, `require("path")`, `__dirname` tasks/admin/route.js:5-6,14; `require('uuid')` users/register/route.js:5; every model uses `require("mongoose")` + `export default`; several models also `import` other models | Works in webpack; verify under Turbopack. All go away with Prisma. |
| H11 | Undeclared identifiers in error paths | states/route.js:17, notices/route.js:19 (`mongoose`); CalculatePayslipTotal:11 (`req`) | Not build-breaking (plain JS), runtime 500s. |
| H12 | No route segment config anywhere | (no `export const dynamic/revalidate/runtime/maxDuration`) | Behaviour depends entirely on framework defaults → see H3. Default runtime for routes stays Node (needed for mongoose/bcryptjs/jsonwebtoken). |
| H13 | Cookies API | Only `request.cookies.get()` (NextRequest, sync) in middleware.js:4, tokenValidation.js:4, validateJWT.js:6; `response.cookies.set()` in login:39 / logout:11 | Unaffected by the async `cookies()` change (no `next/headers` usage). If you refactor to `cookies()` from `next/headers`, it must be awaited in 15+. |
| H14 | `NextResponse` usage | `NextResponse.json(body, {status})`, `NextResponse.redirect(new URL(...))`, `NextResponse.next()` | Stable across 14→16. |
| H15 | No server `fetch()` | — | No fetch-cache assumptions to migrate. (All HTTP is client axios.) |
| H16 | `next.config.js` is an empty object | next.config.js | Nothing to migrate. mongoose/mongodb/sharp/@prisma/client are on Next's built-in server-external list (verify for the target version). Consider `output: 'standalone'` for containers. |
| H17 | Tooling | `"lint": "next lint"` (package.json), `eslint-config-next ^14` in dependencies | `next lint` removed in Next 16 → switch to ESLint CLI. Next 15+ requires React 19 for App Router (antd v5 needs the React-19 compat patch — client-side, outside this report's scope). Node ≥ 18.18 for 15, ≥ 20.9 for 16. |
| H18 | Root layout does not render `<html>/<body>` | src/app/layout.js:19-28 (delegates to client `LayoutProvider.jsx`, which renders `<html lang="en">`) | Works in 14; keep an eye on root-layout validation and metadata/head handling after upgrade. `Inter` font instance (layout.js:12) is unused. |
| H19 | Mongoose 7 `strictPopulate` | sales-tasks/[salesTaskId]/route.js:50,62 | Existing permanent 500 (not upgrade-related) — the Prisma port must decide whether to reproduce it. |

---

## 6. Deployment

`ecosystem.config.js` (pm2):
- app name `"hrms.windzardtechnologies.in"`, `script: "npm"`, `args: "start"` → `next start`; `env: { NODE_ENV: "production", PORT: 3003 }` (inline comment wrongly says 3001); `autorestart: true`, `restart_delay: 1000`. Single fork-mode instance, no `instances`/cluster, no log/merge settings. Build (`next build`) presumably runs on the box before `pm2 start`.
- Long-running-server assumptions:
  1. Module-level, un-awaited `mongoose.connect` per route import (connection reused only because the process stays alive; on serverless every cold start reconnects; no pooling limits configured).
  2. Server-local time zone defines "today"/"this month" (§4.2) — the host TZ is part of the behaviour.
  3. Build-time prerendered API snapshots stored in `.next` (§5 H3) served by the same long-lived process.
  4. No background jobs/cron, no websockets, no in-memory caches, no sessions in memory, no local file writes → otherwise container/serverless-friendly.
- No Dockerfile, no reverse-proxy config, no CI config in the repo. TLS presumably terminated by an external proxy (cookie lacks `secure`, so it also works over plain HTTP).

---

## 7. Notes for the Prisma move (server-side behaviour to replicate)

- Mongoose **strict mode silently drops unknown body keys** on create/update (payslip earnings, tracker timestamps, register `name`, bulk `taskIds`). Prisma throws on unknown fields — a whitelist/strip layer is needed to keep responses identical.
- Many "numeric" fields are Strings (salary components, percentages, payslip amounts, `age`, `relievedDate` in User, Holiday `date`, Task follow-up/interview dates). `activeStatus` String default `"true"`; `buttonDisabled*` Booleans receive `'true'/'false'` strings from AttendanceForm (Mongoose casts).
- Defaults that leak into responses: `"Nil"`/`"nil"`/`"inprocessing"`/`"pending"`/`"Absent"`/`"employer"`/`"EMP"`/`"mr"`, Notice `files` default `"required"`, Event/Notice array defaults `"true"`.
- Response docs include `_id`, `__v`, `createdAt`, `updatedAt` (timestamps on every model) — clients key tables by `_id` and send `_id` back in PUT bodies; keep `_id` naming (e.g. map Prisma `id` → `_id`, and include `__v` only if anything reads it — no client reads found for `__v`).
- `populate` field selections define the response shape per route (listed in §1) — Prisma `select`/`include` must mirror them exactly (including nested designation/workLocation names and excluded `password`).
- Hard deletes with dangling references everywhere (no cascades) — Prisma relations with FK constraints would change delete behaviour; use `onDelete: SetNull`/no FK or soft constraints to keep parity.
- Unique constraints today: User `userCode` (default "EMP"), `email`, `workEmail`, `mobileNumber` (all sparse). Sparse-unique semantics (multiple nulls allowed) map to nullable `@unique` in Postgres.
