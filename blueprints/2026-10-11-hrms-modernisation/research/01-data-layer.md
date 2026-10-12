# 01 — Data-layer map: Windzard HRMS (Next.js 14 + Mongoose) → Prisma (MongoDB now, PostgreSQL later)

Project root: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms`
Mode: read-only static analysis. No project file modified, `.env` not read, no DB connection, nothing installed/built/run.
Locked versions (package-lock.json): mongoose **7.5.1** (L5890), mongodb driver **5.8.1** (L5841), bson **5.5.0** (L2580), next **14.0.2** (L6000). No `node_modules` present.
All paths below are relative to `src/` unless stated. "L" = line.

Side note (security, not data layer): `utils/firebaseConfig.js:32-40` hard-codes a Firebase web client config (values deliberately not reproduced here). `helpers/cloudinaryUploadHandling.js:2-3` hard-codes a Cloudinary cloud name + unsigned preset.

---

## 0. Executive summary

* **24 Mongoose models** in `src/models` (21 live; `Company`, `Salaryslip` never imported; `AdminTask` imported only by `app/api/tasks/admin/route.js` whose DB code is commented out → effectively dead).
* **No aggregates, no transactions, no `$push/$pull/$inc`, no `distinct`, no `lean`, no upserts, no `runValidators`, no hooks/virtuals/methods/statics, no explicit `strict`, no `enum`, no Mixed/`Schema.Types.Mixed` (but 2 `type: []` arrays = Mixed arrays).**
* The app relies heavily on **implicit Mongoose behaviour**: strict-mode silent stripping of unknown keys, automatic type casting on writes (number→string, `'true'`→Boolean, loose date strings→Date in server TZ, `{_id,…}` objects→ObjectId), defaults applied on read, `trim` setters applied to query values, populate semantics (null on dangling ref, array filtering preserving order), `findById*` returning `null` instead of throwing. Every one of these must be re-implemented in a repository layer for Prisma to be behaviour-identical.
* Money and many dates are stored as **strings** with sentinels (`"Nil"`, `"nil"`, `"true"`, `null`), and some time columns hold **mixed date formats** (ISO-UTC vs naive local).
* **114 active DB call-sites** in 54 routed `route.js` files, **30 query chains with populate** (71 `.populate()` calls + 11 nested sub-populates), **0 aggregate pipelines**, 2 paginated queries.

---

## 1. Database connection

File: `config/dbConfig.js` (29 lines; L13-29 commented-out alternative).

```js
export async function connectDB() {
  try {
    await mongoose.connect(process.env.mongo_url);   // env var name: mongo_url (value not read)
    console.log("MongoDB Connection Successfull");
  } catch (error) {
    console.log(error);
  }
}
```

* No options object (driver 5.x defaults; `useNewUrlParser`/`useUnifiedTopology` only in the commented block L17-20).
* **No connection caching** (no `global._mongoose` pattern). Every API route module calls `connectDB()` at **module top level, un-awaited** (e.g. `app/api/users/route.js:10`, `app/api/tasks/route.js:17`). It works because mongoose is a process singleton, repeated `connect()` with the same URI is a no-op, and queries are **buffered** (`bufferCommands` default, 10 s timeout) until connected.
* Errors are only logged; the app keeps running and later queries time out after 10 s (buffering timeout) → 500s.
* `autoIndex` is on (default), so Mongoose creates the User indexes (see §2.1) on first model compile.
* `middleware.js` does **not** touch the DB (cookie presence check only; matcher `["/login","/register","/"]` → API routes are not protected by middleware).
* `helpers/validateJWT.js` returns `decodedData.userId` but the login token payload is `{ _id }` (`app/api/users/login/route.js:34`) → always `undefined`; it is also called without `await` and its result ignored in every route → no API auth. `helpers/tokenValidation.js` returns `decodedToken._id` or **the Error object** (L16) which is then passed to `User.findById(...)` (`app/api/users/currentuser/route.js:11`) → CastError → 500 when unauthenticated.
* Three client components import from `mongoose` by accident (`components/ClientForm.js:7` `import { set }`, `components/SalesTaskAddForm.js:9` and `components/SalesTaskEditForm.js:9` `import { get }`) — unused, but they will break the build once `mongoose` is uninstalled.

---

## 2. Model inventory

Global facts for **all 24 models**: `timestamps: true` (adds `createdAt`, `updatedAt`; `createdAt` is immutable on updates in Mongoose ≥6); default `versionKey` `__v` (returned in every JSON response, never read by the app); default `_id: ObjectId`; default `strict: true`; **no** virtuals, hooks (`pre`/`post`), instance methods, statics, `enum`, `index`, `lowercase`, `select:false`, `toJSON` transforms. Every model is registered with the HMR-safe pattern `mongoose.models.X || mongoose.model("X", schema)` exactly once; no model is registered twice under the same name.

| # | File | Registered model name | Collection (pluralised) | Status | Refs out |
|---|---|---|---|---|---|
| 1 | models/User.js | `User` | `users` | live (24 importers) | Department, Designation, City, User(self) |
| 2 | models/Task.js | `Task` | `tasks` | live | Client, Experience, User×3 |
| 3 | models/AdminTask.js | `Admintask` | `admintasks` | **dead** (only imported) | `'clients'`(broken)×2, `"Project"`(missing model), User×3 |
| 4 | models/Attendance.js | `Attendance` | `attendances` | live | User |
| 5 | models/Salaryslip.js | `Salaryslip` | `salaryslips` | **dead** (never imported) | `'users'` (broken ref name) |
| 6 | models/Payslip.js | `Payslip` | `payslips` | live | User |
| 7 | models/Client.js | `Client` | `clients` | live | State, City |
| 8 | models/SalesTask.js | **`SaleTask`** | `saletasks` | live | User×2, SaleStatus, Client |
| 9 | models/Notice.js | `Notice` | `notices` | live | Department[], Client[] |
| 10 | models/Experience.js | `Experience` | `experiences` | live | – |
| 11 | models/Event.js | `Event` | `events` | live | Department[], Client[] |
| 12 | models/Designation.js | `Designation` | `designations` | live | – |
| 13 | models/City.js | `City` | `cities` | live | State |
| 14 | models/StatusTracker.js | `StatusTracker` | `statustrackers` | live | Task, User |
| 15 | models/Company.js | `Company` | `companies` | **dead** (never imported) | – (state/city are plain strings) |
| 16 | models/Holiday.js | `Holiday` | `holidays` | live | User |
| 17 | models/Department.js | `Department` | `departments` | live | – |
| 18 | models/EmployeeLetter.js | `EmployeeLetter` | `employeeletters` | live | User×2 |
| 19 | models/SaleStatus.js | `SaleStatus` | `salestatuses` | live | – |
| 20 | models/State.js | `State` | `states` | live | – |
| 21 | models/PayslipRequest.js | `PayslipRequest` | `paysliprequests` | live | User×2, Payslip |
| 22 | models/Status.js | `Status` | `statuses` | live | – (department stored as **name string**) |
| 23 | models/Internship.js | `Internship` | `internships` | live | User×2, Department |
| 24 | models/LeaveRequest.js | `LeaveRequest` | `leaverequests` | live | User×2 |

Collection names are Mongoose defaults (lower-case + `mongoose.pluralize`): `city→cities`, `company→companies`, `status→statuses`, `salestatus→salestatuses`. **Verify against the live DB** (`db.getCollectionNames()`) before writing `@@map`s — older code may have written to other collection names.

Conceptual duplicates: `Company` ≈ `Client` (same fields, but `state`/`city` are strings instead of refs); `Salaryslip` ≈ `Payslip` (Salaryslip also has earnings components `basics/hra/conveyance/telephone/otherAllowance/stipend`); `AdminTask` ≈ older `Task`; `Status` ≈ `SaleStatus` (+`department`). File/variable vs model-name mismatches: `SalesTask.js` registers `SaleTask`; `SaleStatus.js` is imported as `SalesStatus` (models/SalesTask.js:3, app/api/sales-tasks/route.js:6); `AdminTask.js` registers `Admintask`.

Legend for field tables: Req = `required`; Uniq/Idx; Ref (all refs are stored as **ObjectId** unless stated); "—" = not set.

### 2.1 User (`models/User.js`, collection `users`)

| Field (line) | Type | Req | Default | Uniq / Idx | Ref | Notes |
|---|---|---|---|---|---|---|
| userType (6) | String | — (commented) | `"employer"` | | | UI treats `userType==="employer"` as admin (`app/tasks/page.js:76`) → default user = admin in UI |
| userCode (11) | String | **yes** | `"EMP"` | **unique** | | register overwrites with 7-char uuid slice (`app/api/users/register/route.js:18-24`); the default + unique means only one user may ever have `"EMP"` |
| titles (17) | String | | `"mr"` | | | |
| firstName (21), lastName (25) | String | | | | | |
| email (29) | String | | | **unique, sparse**, `trim` | | no `lowercase` → case-sensitive uniqueness & login |
| workEmail (35) | String | | | **unique, sparse**, `trim` | | |
| mobileNumber (41) | String | | | **unique, sparse**, `trim` | | |
| altMobileNumber (47) | String | | | `sparse:true` only → **non-unique sparse index**, `trim` | | |
| password (52) | String | **yes** | | `trim` | | bcrypt hash (register); `/api/users/allusers` POST stores it **unhashed** |
| department (59) | ObjectId | | | | Department | UI compares `currentUser.department === "sales"` (`app/tasks/page.js:80-84`) — always false for ObjectId values → hints at legacy string data |
| designation (64) | ObjectId | | | | Designation | |
| isAdmin (69) | Boolean | **yes** | `false` | | | |
| isActive (74) | Boolean | | `true` | | | gate in login (`login/route.js:19`) |
| role (78) | String | | `'employee'` | | | |
| address, company, branch, shift (82-96) | String | | | | | |
| grossSalaryPerMonth (97), grossCtc (100) | **String** | | | | | money as string |
| joinedDate (103) | Date | | | | | |
| relievedDate (106) | **String** | | `"nil"` | | | date-as-string with sentinel |
| relievedReason (110) | String | | `"nil"` | | | |
| workLocation (114) | ObjectId | | | | City | |
| jobType, workingShift, workingFor (118-129) | String | | `"nil"` | | | |
| activeStatus (131) | String | | **`true` (boolean literal → cast to `"true"`)** | | | UI writes `"active"`/`"inactive"`/`"null"` (`components/UserForm.js:424-429`); `/api/users` filters `"active"` |
| bankName…upiNumber (139-156) | String | | | | | 6 fields |
| esiNumber, pfNumber (159-164) | String | | | | | |
| esiPercentage, pfPercentage, tdsPercentage (165-176) | **String** | | | | | numbers as string |
| lopPerDay (177) | **Number** | | `0` | | | only Number field in the whole schema set |
| education (184) | **`type: []` (Mixed array)** | | `[]` | | | UI shape `{institutionName, eduBoard, eduGrade, eduMarks, eduPassYear, eduStream}` (`components/UserForm.js:623-724`) |
| empExpDetails (191) | String | | | | | |
| exEmployement (195) | **`type: []` (Mixed array)** | | `[]` | | | UI shape `{exEmployerName, empFrom, empUntil, empDesignation, totWorkedYears}` (`components/UserForm.js:747-843`) |
| employementExp (199) | String | | | | | |
| dob (207) | Date | | | | | |
| age (210) | **String** | | | | | |
| bloodGroup…permanenetAddress (213-246) | String | | | | | 11 fields (`permanenetAddress` typo is the real field name) |
| documentChecklist (247) | [String] | | `[]` | | | array of primitives |
| photo (251) | [String] | | `[]` | | | Firebase URLs |
| basicSalary, hra, conveyance, telephoneAllowance, otherAllowance, stipend (257-280) | **String** | | | | | money as string; source for payslip totals |
| signedBy (283) | ObjectId | | `null` | | **User (self)** | |

Indexes created by Mongoose: `_id`, `userCode_1` unique, `email_1` unique+sparse, `workEmail_1` unique+sparse, `mobileNumber_1` unique+sparse, `altMobileNumber_1` sparse. (Confirm with `db.users.getIndexes()`.)

### 2.2 Task (`models/Task.js`, `tasks`)

| Field (line) | Type | Req | Default | Ref | Notes |
|---|---|---|---|---|---|
| files (5) | **String** | | `"Nil"` | | one file URL per task; employee-tasks route writes `"nil"` (lower-case) when empty (`app/api/tasks/employee-tasks/route.js:75-79`) |
| manualTask (11) | String | false | | | |
| candidateName, candidateBranch, candidateLastCompany, candidateEmail, candidatePhone, candidateAlternatePhone (16-45) | String | | `"Nil"` | | |
| dob (21) | **String** | | `"Nil"` | | candidate DOB as `YYYY-MM-DD` string |
| interviewDate (46) | Date | | `null` | | |
| candidateLocation, candidateState, sourcedFrom, sourcedFromOthers (51-66) | String | | `"Nil"` | | |
| client (71) | ObjectId | | `null` | Client | (old String version commented L67-70) |
| experienceIn (77) | ObjectId | | `null` | Experience | (old String version commented L82-85; code still checks `=== 'Nil'`) |
| totalYearsOfExp, currentCtc, expectedCtc, remarks, workingStatus (86-106) | **String** | | `"Nil"` | | CTC money as string, regex-searched |
| CurrentOrganisation (108) | String | | | | capitalised field name |
| scheduledForDiffCompany (115) | String | | | | |
| taskStatus (122) | String | **yes** | `"pending"` | | free text, regex-searched |
| statusFollowUpDate, statusecondFollowUpDate, statusLastFollowUpDate (128-139) | **String** | | `"Nil"` | | dates as `YYYY-MM-DD` strings (`components/taskForm.js:1281-1318`); `statusecond…` typo is real name |
| statusCurrentCtc, statusExpectedCtc, statusCity, statusState, statusExceededAge (140-159) | String | | `"Nil"` | | |
| statusInterviewLocation, statusInterviewDate, statusInterviewBranch (162-173) | String | | `"Nil"` | | `statusInterviewDate` = date string, `$regex`-searched by month |
| statusCompanyFor (174 **and** 186) | String | | `"Nil"` | | **declared twice** in the literal; identical, last wins |
| statusCibilScore, statusEmployeeCode, statusScheduledForDiffCompany, statusJoinedOrganisation, statusOrganisationNeedToSpecify (178-201) | String | | `"Nil"` | | |
| createdBy (204), assignedTo (211), assignedBy (219) | ObjectId | false | `null` | User | |
| assignedDate (226) | Date | | `Date.now` | | |

### 2.3 Admintask (`models/AdminTask.js`, `admintasks`) — DEAD

fileName/filePath String `""`; candidateName, candidateBranch, candidateLastCompany, candidateEmail, candidatePhone, candidateAlternatePhone, candidateCity, candidateState, interviewStatus, experienceInSales, totalExperience, currentCtc, expectedCtc, remarks String `"nil"` (lower-case, unlike Task's `"Nil"`); interviewDate Date `null`; **clientName (51) & clientIndustry (56): ObjectId ref `'clients'` — not a registered model name (populate would throw MissingSchemaError)**; projectStatus String `"pending"`; taskStatus String required `"pending"`; createdBy/assignedTo/assignedBy ObjectId→User `null`; **project (102) ObjectId ref `"Project"` — model does not exist**; assignedDate Date `Date.now`. Only reference: `app/api/tasks/admin/route.js:3` (POST only logs `reqBody.files` and doesn't even return the response, L32).

### 2.4 Attendance (`models/Attendance.js`, `attendances`)

| Field (line) | Type | Default | Ref | Notes |
|---|---|---|---|---|
| user (5) | ObjectId | | User | `user:[]` alternative commented (L11) |
| date (13) | Date | | | |
| officeIn (17) | **String** | | | timestamp-as-string, **mixed formats** (see §5 H4) |
| officeOut, lunchIn, lunchOut, breakIn, breakOut (21-40) | **String** | `null` | | same |
| buttonDisabledOfficeIn (41) | Boolean | `true` | | UI sends `'true'`/`'false'` strings (cast) |
| buttonDisabledLunchIn/LunchOut/BreakIn/BreakOut/OfficeOut (45-64) | Boolean | `false` | | |
| totalWorkingHours (66) | **String** | `null` | | `"HH:MM:SS"` computed client-side |
| ipAddress (70) | String | `null` | | |
| status (74) | String | `"Absent"` | | UI writes `"Present"` (AttendanceRegister.js:137) **and** `"present"` (AttendanceForm.js:107) |

### 2.5 Salaryslip (`models/Salaryslip.js`, `salaryslips`) — DEAD
user ObjectId ref **`'users'`** (L7, broken model name); payslipDateAndTime Date; lossOfPayDays, basics, hra, conveyance, telephone, otherAllowance, stipend, lossOfPay, pf, esi, otherDeductions, totalEarnings, totalDeductions, netEarnings, status — all **String**.

### 2.6 Payslip (`models/Payslip.js`, `payslips`)

| Field (line) | Type | Ref | Notes |
|---|---|---|---|
| user (5) | ObjectId | User | |
| payslipDateAndTime (9) | Date | | written from `<input type="month">` → `"YYYY-MM"` → UTC month start (`components/PayslipForm.js:264`) |
| lossOfPay, lossOfPayDays, pf, esi, tds, otherDeductions (13-34) | **String** | | money/days as string |
| totalEarnings, totalDeductions, netEarnings (38-49) | **String** | | sent as JS **numbers** (computed client-side, `PayslipForm.js:62-64,90-92`) → Mongoose casts to string |
| status (50) | String | | |

**Not in schema but read by views**: `basics, hra, conveyance, telephone` (`components/PayslipViewForm.js:167-185`, `PayslipRequestViewForm.js:167-185`). Current writes never store them (strict mode strips them), so they only render if legacy documents contain them.

### 2.7 Client (`models/Client.js`, `clients`)
clientName, clientIndustry, address1, address2, pincode, mobile, email: String (no required/unique/trim); state (36) ObjectId→State `default null`, required:false; city (44) ObjectId→City `default null`. Imports State/City for registration side-effects only.

### 2.8 SaleTask (`models/SalesTask.js`, `saletasks`)
date (9) Date; remarks (14) String; files (20) **[String]** (item-level `default:"true"` is never applied to arrays; array default `[]`); assignedBy (27)/assignedTo (32) ObjectId→User; salesStatus (38) ObjectId→**SaleStatus**; client (44) ObjectId→Client. Single `client` (not array) although UI state is named `selectedClients`.

### 2.9 Notice (`models/Notice.js`, `notices`)
files (4) [String] (item default `"required"` never applied); name, description, reason String; **departments and clients are each declared TWICE in the same object literal**: L22-27 `departments:[{type:String, default:"true"}]`, L28-33 `clients:[{type:String,…}]`, then L35-38 `departments:[ObjectId ref Department]`, L39-42 `clients:[ObjectId ref Client]`. JS keeps the **last** keys → effective schema is **arrays of ObjectId refs**. Legacy docs may still hold string items. UI writes arrays from multi-selects (`components/NoticeForm.js:146-153,198-204`) and, on edit, echoes **populated objects** back (`NoticeForm.js:87-88`).

### 2.10 Experience (`experiences`): name String, description String.

### 2.11 Event (`models/Event.js`, `events`)
name, description, reason String; eventDate (13) Date; files (19) [String]; departments (26) [ObjectId→Department]; clients (30) [ObjectId→Client]. Written by `components/EventForm.js:160-220` and also by `components/FirebaseUploadsForm.js:82-135` (no departments/clients).

### 2.12 Designation (`designations`): name String `trim`; slug String `trim`; description String.

### 2.13 City (`cities`): name String `trim`; state (12) ObjectId→State required:false.

### 2.14 StatusTracker (`statustrackers`)
task (5) ObjectId→Task; previousStatus, currentStatus, remarks String; updatedBy (18) ObjectId→User. UI also sends `currentDateAndTime: Date.now`/`updatedDateAndTime: Date.now` (functions → dropped by JSON; not in schema anyway) (`components/taskForm.js:583-591`).

### 2.15 Company (`companies`) — DEAD: clientName, clientIndustry, address1, address2, pincode, mobile, email, **state String, city String**.

### 2.16 Holiday (`holidays`): date (5) **String** (from `<input type="datetime-local">` → naive `"YYYY-MM-DDTHH:mm"`, `components/HolidayForm.js:130`); reason String; user (15) ObjectId→User.

### 2.17 Department (`departments`): name, description, deptCode — String.

### 2.18 EmployeeLetter (`employeeletters`): user (6) ObjectId→User; letterType String; signedBy (16) ObjectId→User; relievedDate (21) **Date** (note: User.relievedDate is a String); reason String.

### 2.19 SaleStatus (`salestatuses`): name String **required** trim; slug String **required** trim; description String trim. (POST lower-cases name but does not compute slug: `app/api/sales-tasks/status/route.js:26`; PUT computes slug L46.)

### 2.20 State (`states`): name String trim.

### 2.21 PayslipRequest (`paysliprequests`)
requestedBy (7) ObjectId→User; payslipPeriod (13) Date `null` (from `type="month"`); status (19) String `"inprocessing"` (UI writes `"yes"`, `components/PayslipRequestForm.js:97`); remarks (24) String `"nil"`; approvedBy (30) ObjectId→User `null`; payslip (36) ObjectId→Payslip `null`.

### 2.22 Status (`statuses`): name String required trim (route lower-cases, `app/api/status/route.js:28`); slug String required trim (route derives `name.replace(/\s+/g,'-').trim().toLowerCase()`, L29/L49); **department (17) String — holds the Department *name*** (`components/StatusForm.js:188` uses `value={department?.name}`), no ref; description String trim.

### 2.23 Internship (`internships`): user (7) ObjectId→User; workingFor, internshipLetterType, institutionName, registerNumber String; completionDate (28) Date `null`; department (33) ObjectId→Department; remarks (38) String `null`; signedBy (44) ObjectId→User.

### 2.24 LeaveRequest (`leaverequests`): requestedBy (5) ObjectId→User; startDate (11) / endDate (17) Date `null` (from `datetime-local`, naive → server-TZ parse); reason String `"nil"`; approvalStatus String `"inprocessing"`; approvalRemarks String `"nil"`; approvedBy (41) ObjectId→User.

### 2.25 Mixed / Object / any-typed fields
Only `User.education` and `User.exEmployement` (`type: []`, User.js:184-198) — schemaless arrays of objects. No `Schema.Types.Mixed`, `Object`, `Map`, `Buffer`, `Decimal128`. Embedded sub-document schemas: **none** (no composite types today).

---

## 3. Query catalogue (every Mongoose call, active code)

All routes are under `app/api/`. "pop" = populate. All finds return hydrated documents (no `.lean()`), serialised by `NextResponse.json` → `toJSON` (`_id` hex string, `__v`, ISO dates).

### 3.1 Standard CRUD skeleton (repeated in 18 resources)
For `cities, clients, departments, designations, employee-letters, events, experiences, holidays, internships, leave-requests, notices, payslip-requests, payslips, sales-tasks, sales-tasks/status, states, status, tasks/tracker, attendance`:
* **POST** `Model.create(reqBody)` — raw body, relies on strict stripping + casting.
* **PUT** `Model.findByIdAndUpdate(reqBody._id, { ...reqBody }, { new: true })` — body includes `_id`, possibly `createdAt/updatedAt/__v`, populated sub-objects. No `runValidators`, no `upsert`. **Exception:** `sales-tasks/route.js:54` has **no options** → returns the **pre-update** document.
* **DELETE** `[id]/route.js`: `Model.findByIdAndDelete(params.<id>)` → always 200 "deleted successfully" even if nothing was deleted; CastError (bad id) → 500.

### 3.2 Full call-site list

| # | File:line | Call | Filter / args | Populate | Sort / skip / limit / select | Notes |
|---|---|---|---|---|---|---|
| 1 | attendance/route.js:12 | `Attendance.find()` | `{}` | `user` select `userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role` (L14) | `createdAt:-1` | catch logs only, **returns undefined** (L23-27) → Next 500 |
| 2 | attendance/route.js:34 | `create(reqBody)` | | | | |
| 3 | attendance/route.js:55 | `findByIdAndUpdate(_id,{...reqBody},{new:true})` | | | | |
| 4 | attendance/[attendanceId]/route.js:52 | `find` | `{ user: attendanceId, createdAt: { $gte: firstDayOfMonth, $lt: lastDayOfMonth } }` | `user` (same select minus altMobileNumber) L56 | `createdAt:-1` | `lastDayOfMonth = new Date(y, m+1, 0)` = **00:00 of the last day** → last day of month excluded; server-local TZ |
| 5 | attendance/[attendanceId]/route.js:64 | `find` | `{ createdAt: {$gte,$lt} }` | `user` L67 | `createdAt:-1` | **unreachable** (dynamic segment always set) |
| 6 | attendance/[attendanceId]/route.js:85 | `findByIdAndDelete` | | | | |
| 7 | attendance/todayattendance/route.js:15 | `find` | `{ createdAt: { $gte: startDate, $lt: endDate } }` (today 00:00–tomorrow 00:00 server TZ) | `user` L17 | none | |
| 8 | attendance/todayattendance/[todayattendanceId]/route.js:20 | `find` | `{ createdAt: {$gte,$lt}, user: id }` | `user` L24 | none | |
| 9 | attendance/todayattendance/[todayattendanceId]/route.js:31 | `find({})` | | `requestedBy`, `approvedBy` (L32-33) — **not Attendance paths → StrictPopulateError** | `createdAt:-1` | unreachable else-branch |
| 10 | cities/route.js:11 | `City.find({})` | | `state` (full) | `createdAt:-1` | |
| 11-12 | cities/route.js:28, :46 | create / findByIdAndUpdate new | | | | |
| 13 | cities/[cityId]/route.js:12 | findByIdAndDelete | | | | |
| 14 | clients/route.js:16 | `Client.find({})` | | `city` "name", `state` "name" | `createdAt:-1` | module-level `validateJWT()` with no request (L11) |
| 15-16 | clients/route.js:40, :59 | create / findByIdAndUpdate new | | | | |
| 17 | clients/[clientId]/route.js:12 | findByIdAndDelete | | | | |
| 18 | departments/route.js:11 | `find({})` | | | `createdAt:-1` | |
| 19-20 | departments/route.js:26, :44 | create / update new | | | | |
| 21 | departments/[departmentId]/route.js:12 | findByIdAndDelete | | | | no cascade (Users/Internships/Notices/Events keep the id) |
| 22 | designations/route.js:11 | `find({})` | | | `createdAt:-1` | |
| 23-24 | designations/route.js:27, :45 | create / update new | | | | |
| 25 | designations/[designationId]/route.js:12 | findByIdAndDelete | | | | |
| 26 | employee-letters/route.js:10 | `find({})` | | **nested**: `{path:'user', select:'titles firstName lastName email  mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber basicSalary hra conveyance telephoneAllowance otherAllowance stipend joinedDate', populate:[{path:'designation',select:'name'},{path:'workLocation',select:'name'}]}` (L12-19); `{path:'signedBy', select:'firstName lastName email', populate:[{path:'designation',select:'name'}]}` (L20-27) | `createdAt:-1` | |
| 27-28 | employee-letters/route.js:56, :75 | create / update new | | | | |
| 29 | employee-letters/[employeeLetterId]/route.js:12 | findByIdAndDelete | | | | |
| 30 | events/route.js:16 | `find({})` | | `departments` "name", `clients` "clientName" (arrays) | `createdAt:-1` | |
| 31-32 | events/route.js:61, :79 | create / update new | | | | |
| 33 | events/[eventId]/route.js:12 | findByIdAndDelete | | | | |
| 34 | experiences/route.js:11 | `find({})` | | | **no sort** (natural order) | |
| 35-36 | experiences/route.js:26, :44 | create / update new | | | | |
| 37 | experiences/[experienceId]/route.js:12 | findByIdAndDelete | | | | |
| 38 | holidays/route.js:12 | `find({})` | | `user` (12-field select incl. altMobileNumber) | `createdAt:-1` | |
| 39-40 | holidays/route.js:29, :47 | create / update new | | | | |
| 41 | holidays/[holidayId]/route.js:12 | findByIdAndDelete | | | | |
| 42 | internships/route.js:11 | `find({})` | | **nested** `{path:'user', select:'userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber joinedDate isAdmin isActive role basicSalary hra conveyance telephoneAllowance otherAllowance stipend" ', populate:[{path:'designation',select:'name'},{path:'workLocation',select:'name'}]}` (L15-22). Quirks: the last token is `stipend"` (stray quote) so **`stipend` is NOT actually selected**; `designation`/`workLocation` are not in the select string but are nested-populated — Mongoose auto-adds populated paths to an inclusive projection (verify against a live response before porting); `signedBy` "firstName lastName email"; `department` (full) | `createdAt:-1` | |
| 43-44 | internships/route.js:52, :72 | create / update new | | | | |
| 45 | internships/[internshipId]/route.js:12 | findByIdAndDelete | | | | |
| 46 | leave-requests/route.js:13 | `find()` | | `requestedBy`, `approvedBy` "firstName lastName email" | `createdAt:-1` | |
| 47-48 | leave-requests/route.js:31, :49 | create / update new | | | | |
| 49 | leave-requests/[leaveRequestId]/route.js:16 | `find` | `{ requestedBy: id }` | same 2 | `createdAt:-1` | |
| 50 | leave-requests/[leaveRequestId]/route.js:35 | findByIdAndDelete | | | | |
| 51 | notices/route.js:10 | `find({})` | | `departments` (full docs), `clients` "clientName clientIndustry" | `createdAt:-1` | catch references undeclared `mongoose` (L19) → ReferenceError rethrown |
| 52-53 | notices/route.js:36, :54 | create / update new | | | | |
| 54 | notices/[noticeId]/route.js:12 | findByIdAndDelete | | | | |
| 55 | payslip-requests/route.js:13 | `find({})` | | `approvedBy` "firstName lastName email  mobileNumber userCode"; **nested** `{path:'requestedBy', select:'firstName lastName email  mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber', populate:[{path:'designation',select:'name'},{path:'workLocation',select:'name'}]}`; `payslip` (full) | `createdAt:-1` | |
| 56-57 | payslip-requests/route.js:41, :60 | create / update new | | | | |
| 58 | payslip-requests/[payslipReqId]/route.js:17 | `find` | `{ requestedBy: id }` | `approvedBy` "firstName lastName email  mobileNumber"; nested `requestedBy` as #55; `payslip` | `createdAt:-1` | GET signature `(request, params)` → `params.params.payslipReqId` (L16) |
| 59 | payslip-requests/[payslipReqId]/route.js:45 | findByIdAndDelete | | | | |
| 60 | payslips/route.js:12 | `find({})` | | nested `{path:'user', select:'firstName lastName email mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber', populate:[designation name, workLocation name]}` | `createdAt:-1` | |
| 61-62 | payslips/route.js:38, :57 | create / update new | | | | money strings |
| 63 | payslips/[payslipId]/route.js:12 | findByIdAndDelete | | | | no cascade to PayslipRequest.payslip |
| — | payslips/CalculatePayslipTotal/route.js | (imports Payslip, **no DB call**; references undefined `req` → always 500) | | | | |
| 64 | sales-tasks/route.js:14 | `SaleTask.find({})` | | `salesStatus` (full); `client` "clientName email mobile"; `assignedTo`, `assignedBy` "firstName lastName email " | `createdAt:-1` | |
| 65 | sales-tasks/route.js:34 | create | | | | |
| 66 | sales-tasks/route.js:54 | `findByIdAndUpdate(_id,{...reqBody})` | | | | **no `{new:true}`** → returns old doc |
| 67 | sales-tasks/[salesTaskId]/route.js:47 | `find` | `{ assignedTo: id }` | `assignedTo` (FULL user incl. password hash), `assignedBy` (FULL), **`'SalesStatus'`** (wrong case), `client` | `createdAt:-1` | **always 500**: Mongoose 7 `strictPopulate` throws "Cannot populate path `SalesStatus`…". Called by `app/sales-tasks/page.js:78` for non-admins |
| 68 | sales-tasks/[salesTaskId]/route.js:59 | `find({})` | | same | | unreachable |
| 69 | sales-tasks/[salesTaskId]/route.js:80 | findByIdAndDelete | | | | |
| 70 | sales-tasks/status/route.js:11 | `SaleStatus.find({})` | | | `createdAt:-1` | |
| 71-72 | sales-tasks/status/route.js:28, :48 | create / update new | | | | |
| 73 | sales-tasks/status/[statusId]/route.js:12 | findByIdAndDelete | | | | |
| 74 | states/route.js:11 | `State.find()` | | | **no sort** | catch references undeclared `mongoose` (L17) |
| 75-76 | states/route.js:34, :52 | create / update new | | | | |
| 77 | states/[stateId]/route.js:12 | findByIdAndDelete | | | | |
| 78 | status/route.js:11 | `Status.find({})` | | `department` — **String path with no ref → silent no-op** | `createdAt:-1` | |
| 79-80 | status/route.js:31, :51 | create / update new | | | | |
| 81 | status/[statusId]/route.js:12 | findByIdAndDelete | | | | |
| 82 | tasks/route.js:189 | `User.find({ email: new RegExp(searchAssignedBy,'i') }).select('_id')` | | | | **outside try** → invalid regex = unhandled throw |
| 83 | tasks/route.js:190 | same for searchAssignedTo | | | | |
| 84 | tasks/route.js:191 | `Client.find({ clientName: new RegExp(searchClients,'i') }).select('_id')` | | | | |
| 85 | tasks/route.js:216 | `Task.find(query)` | dynamic (see §3.4) | `{path:'assignedTo',model:User,select:'firstName lastName email'}`, `{path:'assignedBy',…}`, `{path:'client',model:Client,select:'clientName clientIndustry'}`, `{path:'experienceIn',model:Experience,select:'name'}` | `createdAt:-1`, `.skip(skip)`, `.limit(limit)` (page default 1, limit default 10) | |
| 86 | tasks/route.js:228 | `Experience.find({ _id: { $in: uniqueExperienceIds } }).select('name')` | `$in` of **populated docs** (cast to _id) | | | result unused in practice: `experienceInName` is **always "Unknown"** (populated doc used as object key, L238) |
| 87 | tasks/route.js:242 | `Task.countDocuments(query)` | | | | `totalPages = Math.ceil(total/limit)` |
| 88 | tasks/route.js:446 | `Task.insertMany(createdTasks)` | array of `new Task({files, createdBy, manualTask, assignedTo, assignedBy})` (L426-440), one per file | | | `files=[]` → inserts nothing; response returns the docs |
| 89 | tasks/route.js:518 | `findByIdAndUpdate(_id,{...reqBody},{new:true})` | | | | single edit |
| 90 | tasks/route.js:527 | `Task.updateMany({ _id: { $in: reqBody.taskIds } }, { $set: reqBody }, { multi: true })` | | | | bulk assign; `taskIds` key stripped by strict; returns UpdateResult |
| 91 | tasks/route.js:554 | `findByIdAndDelete(reqBody._id)` | | | | DELETE with JSON body |
| 92 | tasks/route.js:561 | `Task.deleteMany({ _id: { $in: reqBody.taskIds } })` | | | | not called by UI |
| 93-95 | tasks/[taskId]/route.js:56-58 | 2×`User.find(email RegExp)`, `Client.find(clientName RegExp)` `.select('_id')` | | | | inside try here |
| 96 | tasks/[taskId]/route.js:81 | `Task.find(query)` | dynamic incl. `assignedTo: taskId` (taskId is actually the **user** id) | 4 populates as #85 | `createdAt:-1`, skip, limit (default **50**) | |
| 97 | tasks/[taskId]/route.js:90 | `countDocuments(query)` | | | | |
| 98 | tasks/[taskId]/route.js:177 | findByIdAndDelete | | | | |
| 99 | tasks/employee-tasks/route.js:94 | `Task.create({files, createdBy, assignedBy, assignedTo, manualTask, ...remainingData})` | | | | `files` = first URL or `"nil"` |
| 100 | tasks/taskStats/route.js:13 | `Task.find({})` | | assignedTo/assignedBy/client (selects as #85), `experienceIn` (full) | `createdAt:-1` | **unbounded** full-collection read |
| 101 | tasks/taskStats/[taskId]/route.js:13 | `Task.find({ assignedTo: taskId })` | | assignedTo/assignedBy/client | `createdAt:-1` | |
| 102 | tasks/tracker/route.js:11 | `StatusTracker.find({})` | | `updatedBy` "firstName lastName email userCode", `task` "candidateName" | `createdAt:-1` | |
| 103-104 | tasks/tracker/route.js:29, :47 | create / update new | | | | |
| 105 | tasks/tracker/[taskId]/route.js:13 | `find({ task: taskId })` | | same | `createdAt:-1` | |
| 106 | users/route.js:15 | `User.find({ activeStatus: "active" })` | | `department` "name", `designation` "name", `workLocation` "name", `signedBy` "firstName lastName email" | `.select("-password")`, **no sort** | |
| 107 | users/allusers/route.js:45 | `User.find({})` | | same 4 | `.select("-password")`, **no sort** | |
| 108 | users/allusers/route.js:77 | `User.create(reqBody)` | | | | **no hashing**; not called by UI |
| 109 | users/currentuser/route.js:11 | `User.findById(userId).select("-password").sort({createdAt:-1})` | | | | sort on findById is meaningless |
| 110 | users/login/route.js:13 | `User.findOne({ email: reqBody.email })` | | | | exact, case-sensitive (trim setter applied to the filter value) |
| 111 | users/register/route.js:13 | `User.findOne({ email: reqBody.email })` | | | | existence check |
| 112 | users/register/route.js:27 | `User.create(reqBody)` | | | | after bcrypt + `userCode` uuid slice |
| 113 | users/register/route.js:80 | `User.findByIdAndUpdate(reqBody._id, reqBody, {new:true}).select("-password")` | | | | password deleted from body if empty; `photo: []` from UI overwrites photos |
| 114 | users/[userId]/route.js:12 | findByIdAndDelete | | | | hard delete, no cascade |

Plus 2 `new Task({...})` document constructions (tasks/route.js:426, :435) feeding #88.

**Non-routed legacy file** `app/api/tasks/old_Cloudinay_upload_working.js` (not named `route.js` → Next never serves it): active code has `Task.find({}).populate("assignedTo").populate("assignedBy").populate("clientName").populate("clientIndustry")` (L128-133; would throw strictPopulate), `Task.insertMany` (L202), `Task.findByIdAndUpdate` (L218). Commented code there contains the only `findOneAndUpdate` + `$push` in the repo (L504, L645-648). Recommend deleting the file during migration.

### 3.3 Populate inventory
* 30 query chains use populate; **71 `.populate()` calls**; **11 nested sub-populates** (employee-letters 3, internships 2, payslips 2, payslip-requests 2×2).
* Exact distinct populate paths: `user`, `requestedBy`, `approvedBy`, `signedBy`, `assignedTo`, `assignedBy`, `updatedBy`, `task`, `client`, `clients[]`, `city`, `state`, `department`, `departments[]`, `designation`, `workLocation`, `experienceIn`, `salesStatus`, `payslip`; nested `user.designation`, `user.workLocation`, `requestedBy.designation`, `requestedBy.workLocation`, `signedBy.designation`.
* Broken populates: `'SalesStatus'` (sales-tasks/[salesTaskId]:50,62 → throws), `requestedBy/approvedBy` on Attendance (todayattendance/[id]:32-33, unreachable), `department` on Status (status/route.js:12, no-op).
* Full-document user populates (password hash leakage risk): sales-tasks/[salesTaskId]:48-49,60-61 (currently masked by the throw).
* Select strings contain irregular whitespace and one stray `"` (internships/route.js:17) — Mongoose tolerates; a Prisma `select` builder must parse them identically.

### 3.4 Dynamic task search (tasks/route.js:157-259 and tasks/[taskId]/route.js:17-103)
```js
const query = {
  ...(taskId && { assignedTo: taskId }),                       // [taskId] route only
  ...(searchName && { candidateName: { $regex: searchName, $options: 'i' } }),
  ...(searchEmail && { candidateEmail: { $regex: searchEmail, $options: 'i' } }),
  ...(searchPhone && { candidatePhone: { $regex: searchPhone, $options: 'i' } }),
  ...(searchStatus && { taskStatus: { $regex: searchStatus, $options: 'i' } }),
  ...(clientIds.length && { client: { $in: clientIds.map(c => c._id) } }),
  ...(searchLocation && { candidateLocation: { $regex: searchLocation, $options: 'i' } }),
  ...(searchMonth && { statusInterviewDate: { $regex: searchMonth, $options: 'i' } }),
  ...(assignedByUsers.length && { assignedBy: { $in: assignedByUsers.map(u => u._id) } }),
  ...(assignedToUsers.length && { assignedTo: { $in: assignedToUsers.map(u => u._id) } }),
  ...(searchSourcedFrom && { sourcedFrom: { $regex: searchSourcedFrom, $options: 'i' } }),
  ...(selectedExperienceIn && selectedExperienceIn !== 'Nil' && { experienceIn: selectedExperienceIn }), // admin route only (commented out in [taskId] L74)
  ...(selectedCurrentOrganisation && { CurrentOrganisation: { $regex: …, $options: 'i' } }),
  ...(selectedCurrentCtc && { currentCtc: { $regex: …, $options: 'i' } }),
  ...(createdDateStart && createdDateEnd && { createdAt: { $gte: createdDateStart, $lt: createdDateEnd } }),
  ...(updatedDateStart && updatedDateEnd && { updatedAt: { $gte: updatedDateStart, $lt: updatedDateEnd } }),
};
```
Behaviours to preserve exactly:
* User input is **unescaped regex**, case-insensitive (`'i'`), substring semantics; 18 `$regex` filters + 6 `new RegExp(...)` lookups.
* If a client/assignee search matches **nothing**, the corresponding filter is **dropped** (`0 &&` spreads nothing) → unfiltered results.
* In `[taskId]`, a `searchAssignedTo` filter **overwrites** the `assignedTo: taskId` restriction (later spread key wins) → an employee can list other users' tasks.
* Day windows use `moment(x).startOf('day')` → **server-local timezone**.
* `selectedExperienceIn` is cast to ObjectId; an invalid id → CastError → 500.
* `searchMonth` is never set by the current UI (only reset), but the API accepts it.
* `limit=0` → Mongo "no limit" and `totalPages = Infinity` → serialised as `null`.

### 3.5 Operator / feature checklist
| Feature | Present? | Where |
|---|---|---|
| aggregate | **No** (0 pipelines; none even in comments) | — |
| $text / text index | No | — |
| $regex | Yes (18) | §3.4 |
| $in | Yes (8) | tasks/route.js:200,203,204,228,528,562; tasks/[taskId]/route.js:68,71,72 |
| $or / $and / $elemMatch / $exists / $ne | No | — |
| $push / $pull / $inc / $addToSet | No (only commented legacy) | — |
| $set on arrays | `updateMany $set: reqBody` (tasks/route.js:529) — scalar fields only | |
| distinct | No | |
| countDocuments | 2 | tasks/route.js:242; tasks/[taskId]/route.js:90 |
| sort | 30 active calls, **all `createdAt: -1`** | |
| skip/limit | 2 queries | tasks/route.js:222-223; tasks/[taskId]/route.js:87-88 |
| lean | No | |
| select/projection | 11 (`-password` ×4, `_id` ×6, `name` ×1) | |
| findOneAndUpdate / upsert / runValidators | No | |
| findByIdAndUpdate | 21 (20 with `{new:true}`) | |
| findByIdAndDelete | 21 | |
| deleteMany / updateMany / insertMany | 1 / 1 / 1 | tasks/route.js |
| transactions / sessions | No | |
| ObjectId construction | `const { ObjectId } = require('mongodb')` imported but **unused** (tasks/route.js:15, tasks/[taskId]/route.js:11); no `isValidObjectId` anywhere | |
| Date range queries | 4 attendance call-sites + 2 task builders | attendance/[attendanceId]:54,65; todayattendance:15; todayattendance/[id]:21; tasks:209-210; tasks/[taskId]:77-78 |

---

## 4. Mongoose behaviours the app silently depends on (must be emulated)

1. **Strict-mode stripping of unknown keys** on `create` and `findByIdAndUpdate`/`updateMany`. Prisma throws `Unknown argument`. Examples: PayslipForm sends ~40 User fields after `form.setFieldsValue(selectedObject)` (`components/PayslipForm.js:120`, POST L94 → payslips/route.js:38); taskForm sends `selectedExperience, selectedTotalYearsOfExp, selectedCurrentCtc, selectedExpectedCtc, selectedCurrentOrganisation, organisationNeedToSpecify` (`components/taskForm.js:562-571`); EmployeeLetterForm sends the whole `employeeLetterEditRecord` object + user fields (`components/EmployeeLetterForm.js:61,78`); InternshipForm sends `internshipRelievedDate`, `departments`; bulk assign sends `taskIds`; tracker POST sends `currentDateAndTime` (dropped by JSON).
2. **Write-time casting**: number→String (payslip totals, CTCs), Boolean→String (`activeStatus` default), `'true'`/`'false'`→Boolean (`AttendanceForm.js:96-106`), `""`→`null` for Date/Number, loose date strings→Date (`"YYYY-MM"`, `"YYYY-MM-DD"` = UTC; `"YYYY-MM-DDTHH:mm"` = **server-local**), string→ObjectId, **object with `_id` → ObjectId** (populated objects echoed back, e.g. `NoticeForm.js:87-88`), scalar→`[scalar]` for array paths, array→String path = **CastError** (e.g. `taskFormEmployee.js:535` sends `files: fileUrls` array to the String `Task.files` on PUT — likely 500; verify).
3. **Defaults on create and on read**: Mongoose fills schema defaults for fields missing in stored documents when hydrating (e.g. a legacy Task without `statusCibilScore` is returned as `"Nil"`). Prisma does not.
4. **Unknown stored fields are returned**: hydration keeps keys not in the schema and `toJSON` emits them (e.g. legacy `basics/hra` on payslips feed `PayslipViewForm.js:167-185`; `tasks/route.js:237` spreads `task._doc`). Prisma drops unmapped fields.
5. **Values that fail to cast on read are dropped** silently (e.g. a legacy string in an ObjectId field); Prisma raises "Inconsistent column data".
6. **Setters on queries**: `trim` is applied to filter values (`User.findOne({email})`).
7. **Populate semantics**: single dangling/null ref → `null`; array refs → dangling ids removed, stored order and duplicates kept; `select` returns `_id` + selected keys only (absent fields omitted, not `null`); populated object replaces the id under the **same key**.
8. **Not-found semantics**: `findByIdAndUpdate`/`findByIdAndDelete` return `null` (routes reply 200 with `data:null`/"deleted successfully"); Prisma `update`/`delete` throw P2025.
9. **Invalid ObjectId** → CastError → 500 in every `[id]` route.
10. **Response shapes**: `_id` (not `id`), `__v`, `insertMany` returns documents, `updateMany`/`deleteMany` return driver results `{acknowledged, matchedCount, modifiedCount, …}` / `{acknowledged, deletedCount}`.
11. **Timestamps**: auto `updatedAt` on every update incl. `updateMany`; `createdAt` immutable on update but **client-supplied `createdAt` honoured on create**.
12. **Undefined keys removed from updates** (Mongoose ≥6); `null` sets null.

---

## 5. Data-shape hazards for the Postgres port (numbered; H1–H10 are the top ten)

**H1 — Unknown-key payloads (§4.1).** Every POST/PUT passes the raw body. Prisma needs a per-model allow-list. Files: all 22 `create` and 21 `findByIdAndUpdate` sites; worst offenders `components/PayslipForm.js:56-94`, `components/taskForm.js:553-581`, `components/taskFormEmployee.js:507-536`, `components/EmployeeLetterForm.js:60-80`.

**H2 — Implicit casting (§4.2).** Booleans as strings (`AttendanceForm.js:96-106`), numbers into String columns (`PayslipForm.js:62-64,90-92`), naive local datetime strings into Date columns (`LeaveRequestForm.js:166,182`, `HolidayForm.js:130` (string col), `EventForm` eventDate, `PayslipForm.js:264`/`PayslipRequestForm.js:209` `type="month"`), populated objects into ref fields (`NoticeForm.js:87-88`). Prisma rejects all of these → need a cast layer reproducing Mongoose's rules, including JS `String(n)` formatting for numbers.

**H3 — Money stored as strings.** `User.grossSalaryPerMonth, grossCtc, basicSalary, hra, conveyance, telephoneAllowance, otherAllowance, stipend, esi/pf/tdsPercentage` (User.js:97-102,165-176,257-280); `Payslip.lossOfPay…netEarnings` (Payslip.js:13-49); `Task.currentCtc/expectedCtc/statusCurrentCtc/statusExpectedCtc` (Task.js:90-97,140-147, regex-searched). Totals are computed client-side with `Number()` and contain bugs that are now baked into stored data (`PayslipForm.js:157` uses `findUser?.user?.hra` (always 0) and `findUser?.telephone` (field is `telephoneAllowance`); deductions can be `NaN` → serialised as `null`). Payslips **do not snapshot** earnings components (stripped), and views read `basics/hra/conveyance/telephone` that only legacy docs may carry. **Keep as TEXT** for exact behaviour; any numeric conversion changes formatting (`"12345"` vs `12345.00`) and may fail on `""`, `"Nil"`, `"NaN"`.

**H4 — Timestamps/dates as strings, mixed formats, sentinels.** `Attendance.officeIn/officeOut/lunchIn/lunchOut/breakIn/breakOut` (Attendance.js:17-40) contain ISO-UTC strings from the punch buttons (`AttendanceRegister.js:133-137,160-235`, JSON of `new Date()`) **and** naive `"YYYY-MM-DDTHH:mm"` from the admin edit form (`AttendanceForm.js:226-340`); `totalWorkingHours` `"HH:MM:SS"`; `Holiday.date` naive local string (Holiday.js:5); `Task.dob`, `statusFollowUpDate`, `statusecondFollowUpDate`, `statusLastFollowUpDate`, `statusInterviewDate` = `"YYYY-MM-DD"` or `"Nil"` (Task.js:21,128-139,166), regex-searched (tasks/route.js:202); `User.relievedDate` `"nil"` or date string (User.js:106-109) while `EmployeeLetter.relievedDate` is a real Date. UI parses with `moment(text, moment.ISO_8601, true)` strict (`app/attendance/page.js:386-491`). Converting to `timestamptz` requires choosing a TZ for naive values → behaviour change; keep TEXT unless a deliberate cleanup is approved.

**H5 — Defaults and sentinel values.** `"Nil"` (Task) vs `"nil"` (User, AdminTask, LeaveRequest, PayslipRequest, employee-tasks files) vs `null` (Attendance, Internship.remarks) vs `"true"` (`User.activeStatus` default `true`, User.js:131-135 — yet `/api/users` filters `activeStatus: "active"`, users/route.js:17); `userCode` default `"EMP"` + unique (User.js:11-16); status values with inconsistent case (`"Present"`/`"present"`/`"Absent"`; `"inprocessing"`/`"yes"`). Do **not** convert any of these to Postgres enums. Missing-field-on-read defaults (§4.3) must be **backfilled** during migration or reproduced in the read layer.

**H6 — Sparse unique indexes & case sensitivity.** `User.email`, `workEmail`, `mobileNumber` unique+sparse, `altMobileNumber` sparse (User.js:29-51). Email is `trim`med but not lower-cased; login/register match exactly (`login/route.js:13`, `register/route.js:13`). Postgres: unique on TEXT allows many NULLs (≈ sparse) and is case-sensitive (≈ same) — but Mongo *sparse* rejects two explicit `null`s whereas Postgres accepts them; empty strings `""` collide in both. Prisma-on-Mongo cannot declare sparse indexes; `prisma db push` would try to create non-sparse unique indexes and **fail on existing data** (many users without workEmail). Trim must be re-applied on writes **and** on login/register lookups.

**H7 — Arrays of refs and arrays of primitives.** `Notice.departments/clients` and `Event.departments/clients` (Notice.js:35-42, Event.js:26-33) are one-sided ObjectId arrays; populate preserves stored order, keeps duplicates, drops dangling ids. Notice.js additionally declares the same keys as `[String]` first (L22-33) → legacy items may be non-ObjectId strings. Arrays of primitives: `User.documentChecklist`, `User.photo`, `Notice.files`, `Event.files`, `SaleTask.files`. Mixed arrays of objects: `User.education`, `User.exEmployement` (User.js:184-198).

**H8 — No referential integrity, no cascades; hard deletes.** All 21 delete endpoints hard-delete with no cascade/nullify, leaving dangling ids (e.g. deleting a Department via `departments/[departmentId]/route.js:12` leaves `User.department`, `Internship.department`, `Notice.departments[]`, `Event.departments[]`; deleting a User via `users/[userId]/route.js:12` orphans ~15 ref fields; deleting a Payslip orphans `PayslipRequest.payslip`). Existing data almost certainly already contains dangling refs → Postgres FK constraints would reject the import and would change delete behaviour (RESTRICT/CASCADE). `Status.department` references a Department by **name string** (Status.js:17, StatusForm.js:188).

**H9 — Error/edge behaviours Prisma changes.** Not-found update/delete → 200 today (P2025 in Prisma); invalid id → 500 today (Postgres text id → silent no-match); `sales-tasks/[salesTaskId]/route.js:50,62` always 500 (strictPopulate) — the non-admin sales list is broken today; `sales-tasks/route.js:54` returns the pre-update doc; `tasks/route.js:226-239` `experienceInName` always `"Unknown"`; `attendance/route.js:23-27` returns undefined on error; `notices/route.js:19` & `states/route.js:17` reference undeclared `mongoose` in catch; `insertMany` returns docs (Prisma `createMany` returns `{count}`; `createManyAndReturn` is Postgres-only); `updateMany`/`deleteMany` result shapes differ. Decide per item: preserve the quirk or fix it as an explicit, logged behaviour change.

**H10 — Regex search semantics.** Unescaped user regex, case-insensitive, PCRE (tasks/route.js:189-208; tasks/[taskId]/route.js:56-76); `new RegExp()` outside `try` in tasks/route.js:189-191 (invalid pattern → unhandled 500). Prisma `contains`+`mode:'insensitive'` **escapes** input (Mongo connector → escaped `$regex`; Postgres → `ILIKE`) → `a.b`, `^`, `|` semantics change. Postgres needs raw `~*` (POSIX ARE, close to but not identical to PCRE) via `$queryRaw` to stay faithful.

Further hazards:
* **H11 Natural / `_id` ordering**: unsorted finds `users/allusers/route.js:45`, `users/route.js:15`, `experiences/route.js:11`, `states/route.js:11` return natural (≈ insertion/_id) order → Postgres needs `ORDER BY id` (works only if ObjectId hex ids are kept) or `createdAt ASC`. Sort ties on `createdAt` (e.g. tasks from one `insertMany`) make skip/limit pagination unstable in both; add `_id` tiebreak. Postgres `DESC` puts NULLs **first** (Mongo puts missing/null last on desc) → use `nulls: 'last'` if any doc lacks `createdAt`.
* **H12 Timezone-dependent windows**: today/month/day boundaries computed with server-local `new Date(y,m,d)` / `moment().startOf('day')` (attendance/todayattendance/route.js:10-12; attendance/[attendanceId]/route.js:46-48; tasks/route.js:182-186). Must run the new stack with the **same `TZ`** as production (unknown; check PM2 host).
* **H13 IDs embedded outside the DB**: JWT payload is `{ _id }` (login/route.js:34); URLs use ids; UI compares `_id` strings. Keep the 24-hex ObjectId strings as primary keys in Postgres.
* **H14 Number field**: `User.lopPerDay` (User.js:177) — Mongo may store int32 or double; map to `Float`/double precision, not Decimal; check for int/double mix.
* **H15 `__v`**: never read by the app but present in every response; Prisma won't write it on new docs. Decide whether API responses must keep emitting `__v`.
* **H16 Plain-text password path**: `users/allusers/route.js:77` creates users without hashing (unused by UI) — any such rows hold plaintext passwords; flag in migration audit.
* **H17 Prisma-on-MongoDB requires a replica set** (Atlas OK; standalone `mongod` is not). Unknown for this deployment (env not read).
* **H18 Collection-name drift**: confirm actual collection names; dead models may still have populated collections (`companies`, `salaryslips`, `admintasks`) that need a keep/archive decision.

Soft deletes: **none** (no `deletedAt`/`isDeleted`); `User.isActive` (login gate) and `User.activeStatus` (listing filter) are two independent "soft-disable" flags. Reliance on ObjectId timestamps (`getTimestamp`): **none**. `__v` usage: **none** (only emitted).

Recommended pre-migration **read-only** audit against Mongo (run per collection): field-key census via `$objectToArray` + `$group` (find unknown/legacy keys), BSON `$type` census per field (find strings in Date/ObjectId fields, int vs double), count of missing fields that have Mongoose defaults, dangling-ref counts per ref path, duplicate checks for `email/workEmail/mobileNumber/userCode` including case-insensitive collisions, `getIndexes()` per collection.

---

## 6. Relationship map

```
State 1─* City.state
State 1─* Client.state            City 1─* Client.city
Department 1─* User.department    Designation 1─* User.designation    City 1─* User.workLocation
User 1─* User.signedBy (self)
Client 1─* Task.client            Experience 1─* Task.experienceIn
User 1─* Task.createdBy / Task.assignedTo / Task.assignedBy
Task 1─* StatusTracker.task       User 1─* StatusTracker.updatedBy
User 1─* SaleTask.assignedTo / assignedBy     SaleStatus 1─* SaleTask.salesStatus     Client 1─* SaleTask.client
Notice *─* Department (Notice.departments[], one-sided)    Notice *─* Client (Notice.clients[], one-sided)
Event  *─* Department (Event.departments[], one-sided)     Event  *─* Client (Event.clients[], one-sided)
User 1─* Attendance.user          User 1─* Holiday.user          User 1─* Payslip.user
User 1─* PayslipRequest.requestedBy / approvedBy                 Payslip 1─* PayslipRequest.payslip
User 1─* LeaveRequest.requestedBy / approvedBy
User 1─* EmployeeLetter.user / signedBy
User 1─* Internship.user / signedBy                              Department 1─* Internship.department
Status.department  ──(by NAME string, no ref)──> Department.name
Dead: Admintask.clientName/clientIndustry -> 'clients' (unregistered), Admintask.project -> 'Project' (missing),
      Admintask.createdBy/assignedTo/assignedBy -> User; Salaryslip.user -> 'users' (unregistered); Company: none
```
User is the hub: **~22 inbound ref paths** across 13 models. Multiple relations between the same pair (e.g. Task→User ×3, LeaveRequest→User ×2) need named relations in Prisma.

**Cascade behaviour:** none. No hooks, no `deleteMany` of children, no transactions. Every delete is a single-document hard delete; children keep dangling ObjectIds; populate later yields `null` (single) or drops the element (arrays).

---

## 7. Counts

| Metric | Count |
|---|---|
| Model files / registered models | 24 (21 live, 3 dead: Company, Salaryslip, AdminTask) |
| Routed API files (`route.js`) | 54 (+1 non-routed legacy `old_Cloudinay_upload_working.js`) |
| Distinct active DB call-sites | **114** (find 42, findOne 2, findById 1, create 22, findByIdAndUpdate 21, findByIdAndDelete 21, countDocuments 2, insertMany 1, updateMany 1, deleteMany 1) + 2 `new Task()` |
| Query chains using populate | 30 |
| `.populate()` calls | 71 (+11 nested sub-populates) |
| Aggregate pipelines | **0** |
| `$regex` filters / `new RegExp` lookups | 18 / 6 |
| Paginated queries (skip/limit + countDocuments) | 2 |
| `.sort()` calls (all `createdAt:-1`) | 30 |
| `.select()` projections | 11 |
| Date-range queries | 4 attendance call-sites + 2 task query builders |
| Transactions | 0 |

---

## 8. Prisma mapping notes

### 8.0 Cross-cutting decisions (apply to every model)

* **Pin the Prisma major version first.** Classic Prisma ORM (5.x/6.x, `schema.prisma` + `@prisma/client`) on MongoDB models implicit m-n with **ID arrays on both sides** and supports nested writes/relation filters; the newer contract-based Prisma docs now on prisma.io say MongoDB needs an **explicit join model**, and relation filters/nested writes are unavailable on MongoDB. The recommendations below avoid relying on either (scalar ID lists + repository-level populate) so they survive the version choice.
* **Repository layer (mandatory for behaviour parity):** per-model field allow-list (H1), Mongoose-compatible casters (H2: String(), Boolean from `'true'/'false'`, Date via `new Date(v)` with `''→null`, ObjectId from string/`{_id}`), trim setters on writes and on email lookups, default backfill, populate emulator (single → object|null under the same key; arrays → filter dangling, keep order/dupes; select semantics incl. `_id`), `_id` key naming + optional `__v`, not-found → `null` instead of throwing, invalid-id → same 500 path, regex filter adapter.
* **IDs:** Mongo: `id String @id @default(auto()) @map("_id") @db.ObjectId`. Postgres: `id String @id @db.Char(24)` with app-generated `new ObjectId().toHexString()` (bson) — keeps ids, JWTs, URLs and `ORDER BY id` ≈ insertion order identical across the migration.
* **Refs:** model every single ref as an optional scalar FK + named `@relation`. On Postgres use `relationMode = "prisma"` (no DB FK constraints — dangling refs exist and deletes must not cascade/restrict) or plain columns with no relation; verify the chosen `onDelete` does not emulate Restrict/Cascade (H8). Add **non-unique indexes** on hot FK filters (`tasks.assignedTo`, `attendances.user+createdAt`, `statustrackers.task`, `leaverequests.requestedBy`, `paysliprequests.requestedBy`) — indexes don't change results.
* **Arrays of refs (Notice/Event):** keep as scalar list in **both** DBs (`String[] @db.ObjectId` on Mongo / `String[]` text[] on Postgres) and populate in the repository → identical order, duplicates, dangling handling. A Postgres join table is possible later but needs a `position` column and no PK on the pair (duplicates).
* **Arrays of primitives:** `String[]` in both (Postgres text[] is supported) — identical.
* **Mixed arrays (`education`, `exEmployement`):** `Json?` holding the whole array in both (Mongo stores a BSON array; Postgres `jsonb`). Do not use composite types — legacy shapes vary and composite types would enforce shape.
* **Strings that are dates/money/numbers:** `String?` (TEXT) in both. No Postgres enums anywhere (values are free-text, mixed case).
* **Date fields:** `DateTime?` → Mongo Date / Postgres `timestamptz(3)` (ms precision matches BSON Date). Prisma's Postgres default `timestamp(3)` without TZ is acceptable only if the app always writes UTC instants; prefer `@db.Timestamptz(3)`.
* **Defaults:** replicate with `@default(...)` (e.g. `@default("Nil")`), and backfill missing fields in Mongo before switching readers (Prisma does not apply defaults on read). Mark nearly every field optional (`?`) because old documents may lack them; only `_id` is guaranteed.
* **Timestamps:** `createdAt DateTime? @default(now())`, `updatedAt DateTime? @updatedAt` — optional because legacy docs may lack them; honour client-supplied `createdAt` on create only if parity is required.
* **Field names:** keep exact spellings via the field name itself or `@map` (`CurrentOrganisation`, `statusecondFollowUpDate`, `permanenetAddress`, `exEmployement`, `employementExp`). Collection/table names via `@@map("<collection>")`.
* **`__v`:** optionally `v Int? @map("__v")` to keep emitting it.

### 8.1 Per-model recommendations

| Model | (a) Prisma on MongoDB | (b) Prisma on PostgreSQL | Not identical / flags |
|---|---|---|---|
| **User** (`users`) | `@@map("users")`; scalars as String?/Boolean?/Float?/DateTime?; `department/designation/workLocation String? @db.ObjectId` + relations; `signedBy` self-relation (`@relation("UserSignedBy")`); `documentChecklist/photo String[]`; `education/exEmployement Json?`; `userCode String @unique` (index already exists — don't let Prisma recreate) ; **do not declare `@unique` on email/workEmail/mobileNumber** (sparse) — keep existing Mongoose-created indexes and enforce in code, or declare and never `db push` | table `users`; same columns as TEXT; `education/exEmployement jsonb`; `documentChecklist/photo text[]`; `lopPerDay double precision`; UNIQUE(userCode); UNIQUE(email), UNIQUE(workEmail), UNIQUE(mobileNumber) (NULL-tolerant ≈ sparse); plain index on altMobileNumber | Sparse-unique null semantics differ (two explicit `null` emails: Mongo rejects, PG accepts) → normalise `null`→absent/NULL consistently. `activeStatus` stays TEXT (`"true"` default). Password plaintext rows (H16). |
| **Task** (`tasks`) | ~50 `String?` fields with `@default("Nil")`; `client/experienceIn/createdBy/assignedTo/assignedBy String? @db.ObjectId` with 5 named relations; `interviewDate/assignedDate DateTime?` | table `tasks`; TEXT columns; FK columns without constraints; index (assignedTo, createdAt) | Regex search needs raw SQL `~*` on PG (H10); `files` single TEXT. `statusCompanyFor` once. |
| **Admintask** (`admintasks`) | Skip in Prisma (dead) or map read-only; broken refs → plain `String? @db.ObjectId` with **no** relation | Migrate as archive table or drop (decision) | Refs to non-existent models cannot be relations. |
| **Attendance** (`attendances`) | `user String? @db.ObjectId` relation; `date DateTime?`; time fields `String?` (mixed formats); 6 `Boolean?` with defaults; `status @default("Absent")` | table; TEXT time columns; index (user, createdAt) | Converting time strings to timestamptz is a behaviour change (H4). |
| **Salaryslip** (`salaryslips`) | Dead; `user` plain ObjectId (ref `'users'` is broken) | Archive or drop | Check whether collection has data. |
| **Payslip** (`payslips`) | `user` relation; `payslipDateAndTime DateTime?`; money `String?`; **add optional legacy fields found by the audit** (`basics,hra,conveyance,telephone,…`) so views keep rendering | table with TEXT money columns (+ any legacy columns) | Money must stay TEXT for parity (H3). |
| **Client** (`clients`) | `state/city String? @db.ObjectId` relations | table + FK columns | — |
| **SaleTask** (`saletasks`) | `files String[]`; 4 refs (2 named User relations, SaleStatus, Client) | table; `files text[]` | Model name `SaleTask` vs file `SalesTask` — name the Prisma model deliberately. |
| **Notice** (`notices`) | `files String[]`; `departments String[] @db.ObjectId`, `clients String[] @db.ObjectId` **without** Prisma relation (avoid two-sided ID arrays) | `departments text[]`, `clients text[]` (or join tables with `position`) | Legacy non-ObjectId strings in arrays (Notice.js:22-33) break `@db.ObjectId` → use plain `String[]` on Mongo if the audit finds any. |
| **Experience** (`experiences`) | 2 strings | table | Natural-order read (H11). |
| **Event** (`events`) | as Notice + `eventDate DateTime?` | as Notice | same as Notice |
| **Designation** (`designations`) | name/slug (trim in repo)/description | table | — |
| **City** (`cities`) | `state` relation | table | — |
| **StatusTracker** (`statustrackers`) | `task` → Task, `updatedBy` → User | table; index(task) | — |
| **Company** (`companies`) | Dead; plain strings | archive/drop | — |
| **Holiday** (`holidays`) | `date String?` (naive local string); `user` relation | TEXT date | Converting to DATE/timestamptz changes meaning (H4). |
| **Department** (`departments`) | 3 strings | table | Referenced by name from `statuses.department`. |
| **EmployeeLetter** (`employeeletters`) | `user`, `signedBy` (2 named User relations); `relievedDate DateTime?` | table | — |
| **SaleStatus** (`salestatuses`) | `name String`, `slug String` (required in Mongoose but legacy docs may lack → consider `?`) | table | — |
| **State** (`states`) | 1 string | table | Natural-order read (H11). |
| **PayslipRequest** (`paysliprequests`) | `requestedBy`, `approvedBy` (named User relations), `payslip` → Payslip; `payslipPeriod DateTime?`; status default `"inprocessing"` | table | Dangling `payslip` after payslip delete (H8). |
| **Status** (`statuses`) | `department String?` (name, **no relation**) | TEXT column, no FK | Could become a FK to `departments.name` only if names are unique — they are not enforced unique → keep as text. |
| **Internship** (`internships`) | `user`, `signedBy`, `department` relations; `completionDate DateTime?`; `remarks String?` | table | — |
| **LeaveRequest** (`leaverequests`) | `requestedBy`, `approvedBy` relations; `startDate/endDate DateTime?` | table; index(requestedBy) | Naive-local datetime inputs parsed in server TZ (H2/H12). |

### 8.2 Things that cannot be represented identically in both
1. **Sparse unique indexes** (User.email/workEmail/mobileNumber/altMobileNumber): not expressible in Prisma Mongo schema; Postgres UNIQUE treats NULLs differently from Mongo sparse (explicit null vs missing).
2. **Absent vs null**: Mongo distinguishes a missing key from `null` (Prisma Mongo exposes `isSet`); Postgres only has NULL. Any logic or index depending on "missing" collapses.
3. **Regex filters**: Mongo PCRE `$regex` vs Postgres POSIX `~*` (raw SQL only); Prisma `contains` escapes on both.
4. **One-sided ref arrays with order/duplicates**: native on Mongo; on Postgres either `text[]` (no FK) or a join table with `position` and no pair-PK.
5. **Mixed `type: []` arrays**: BSON arrays vs `jsonb` — round-trip identical for JSON-safe values, but BSON-only types (ObjectId/Date inside the objects) would serialise to strings/ISO in jsonb.
6. **ObjectId PKs**: native `ObjectId` on Mongo vs `char(24)` text on Postgres (identical string form if generated by bson).
7. **Numeric typing**: Mongo int32/int64/double per value vs a single Postgres column type (`lopPerDay`).
8. **Default/natural ordering**: Mongo natural order vs Postgres unspecified order; NULL placement in sorts.
9. **Mongoose read semantics** (defaults on read, unknown fields returned, uncastable values dropped) have no Prisma equivalent on either DB — must live in the repository layer or be resolved by a pre-migration data cleanup/backfill.
