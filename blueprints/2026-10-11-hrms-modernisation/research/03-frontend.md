# 03 — Frontend map: Windzard HRMS (Next.js 14 App Router · antd 5 · Redux Toolkit · TanStack Query · axios · moment · Tailwind 3)

Project root: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms` · Date: 2026-10-11
Method: read-only. Every JS file under `src/app` (excluding `src/app/api`) and `src/components` was read in full by one of seven parallel readers. Their full per-file reports are appended verbatim as Appendices A–G. Cross-cutting counts come from scripted greps with comments stripped. `.env` was not read. Nothing was installed, built or run, and `node_modules` is absent, so runtime behaviour is inferred from source. Every line number is `file:line` in the original file. All 90 frontend JS files use CRLF line endings.

**ICPR note.** Every UI string is user content: labels, headings, toasts, Popconfirm text, option lists, and letter and payslip copy. Strings quoted in this report and its appendices are byte-for-byte copies, typos and odd spacing included. Some quotes in Appendices C, D and G carry sha256 hashes taken over the raw CRLF bytes. Some stored option values contain U+00A0 no-break spaces and leading or trailing spaces; those are data. Any such string must be moved over byte-for-byte, never retyped.

---

## 0. Executive summary

| Metric | Value |
|---|---|
| Route files (`src/app/**/page.js`, excl. api) | **26** (all `"use client"`), plus 1 root `layout.js` (server) |
| Routes in a menu | admin 21, employee 4 (Home, Tasks, Leave Request, Payslip Request). Not in any menu: `/firebaseuploads`, `/tasks/admin` (crashes on render), `/tasks/Search` (really a child component of `/tasks`), `/register` (URL only) |
| Component files (`src/components`) | **65** = 63 JS/JSX + 2 CSS. **44 live**, **19 dead** (never imported, or imported but never rendered) |
| Server components | 1 (`src/app/layout.js`). There is no SSR data fetching anywhere: all data comes from axios in client effects |
| Forms | **38** form surfaces (37 antd `<Form>` + 1 Form.Item fragment); **31 live** |
| Form fields | **458** field controls (**379 live**), plus **25** page-level filter, search and selection inputs |
| Validation today | Almost none. Only `required` rules (antd or the native HTML attribute), and many of those are not enforced. There are **0 live pattern, email, length or range rules**; the only cap is `maxLength={10000}` on 5 remarks TextAreas. Servers store the raw body. |
| FFR red flags | `type="number"` ×63 in live code, **≥17 of them on identifiers** (phones, pincode, account/ESI/PF/Aadhaar numbers, register number). PAN, IFSC, UPI, Aadhaar, ESI, PF, user code and dept code are unfiltered text with no cap and no upper-casing. Email fields have no email rule. There is no shared rule module. |
| antd footprint | 82 of 90 frontend files import antd. Top live uses: Option 543, Col 382, Form.Item 381, Input 223, Button 156, Select.Option 146, Select 106, Row 96, Modal 39, Form 31, Divider 32, Table 25, Popconfirm 23, TextArea 16, AutoComplete 15. **No antd DatePicker is rendered anywhere**: all dates are native inputs. There are 366 static `message.*` toasts. |
| State | Redux holds `currentUser` and the global `loading` flag only. React Query is used for 2 queries. Everything else is local state with axios in `useEffect`, and 38 live `window.location.reload()` calls (mostly on Cancel buttons). |
| Styling | antd components, with a brand skin in `antdOverride.css` (red `#e6494c`, dark default buttons `#2c2c30`). A global "tm_" invoice template CSS (layout.css, 55 KB) drives letters and payslips and leaks body/html rules into the whole app. Tailwind is used thinly, except one Flowbite-style widget. Bootstrap class names are used without Bootstrap loaded. The font is Poppins 200 (`*` selector). No dark mode. Desktop-only. |
| PDF | html2canvas screenshot of the modal DOM → jsPDF portrait A4 in mm, as a raster image. Single page, except the offer letter (2 pages). Nothing is paginated. Filenames are broken: the literal `internship_completion{month}.pdf`, or the payslip month with no `.pdf`. Print uses `href="javascript:window.print()"`, which React 19 blocks. |

---

## 1. Page inventory (26 routes + layout)

Role mechanism: the only role signal is `currentUser.userType === "employer"` (admin) vs `"employee"`, read from Redux after `LayoutProvider` calls `GET /api/users/currentuser`. **Admin pages are hidden only by the sidebar.** No page has a role guard, and `src/middleware.js` protects only `/`, `/login` and `/register` (via the `token` cookie). An employee who types an admin URL gets the full admin UI; authorisation, if any, is API-side. Every route below is a **client component** (`"use client"`), and no route reads `params` or `searchParams`.

Common page pattern (tables): an antd `Table` with `pagination={false}` and `scroll={{y:1200}}`, an `S.No` column computed as `index+1`, and an action column `fixed:'right'` holding an edit Button (`ri-pencil-line`) and a delete `Popconfirm` (`ri-delete-bin-line`). An "Add …" Button opens a Modal form component, `reloadData()` refetches, and an info toast shows "… List Refreshed". Seven list pages never clear the edit record, so **"Add" after an Edit re-opens in update mode and PUTs over the previous record** (Appendices A and B).

| Route | File | Who sees it (menu / in-page role logic) | Components rendered | Data (all axios unless noted) | Actions |
|---|---|---|---|---|---|
| `/` (Home) | `src/app/page.js` | both menus. Role only switches the attendance endpoint, whose result is never rendered | AttendanceRegister (punch widget), AllAttendanceByUser (table), TaskCountForEmps (status counters), ShowNotice, ShowEvent, Loader | GET `/api/events` (first 5), GET `/api/notices`, GET `/api/attendance/` (admin) or `/api/attendance/{userId}` (employee). Children: GET `/api/attendance/todayattendance/{userId}`, POST/PUT `/api/attendance` (punches, with ipify IP), GET `/api/tasks/taskStats[/{userId}]` (React Query `["tasks"]`) | punch in/out ×6 (AttendanceRegister), view events/notices |
| `/login` | `login/page.js` | public (shell hidden) | antd Form with **native** `<input>`s | POST `/api/users/login` `{email,password}` → `router.push("/")` | submit |
| `/register` | `register/page.js` | public, URL only | antd Form, native inputs | POST `/api/users/register` `{name,email,password}` | submit |
| `/allusers` | `allusers/page.js` | admin menu | Table, UserForm (create, 67 fields), UserEditForm (edit, 68 fields) | GET `/api/users/allusers`, DELETE `/api/users/{id}`. Forms: GET departments/cities/designations, POST/PUT relative `api/users/register`, Firebase photo upload | add, edit, delete; sorter and onFilter on columns |
| `/attendance` | `attendance/page.js` | admin menu (`isAdmin` computed, used only in commented code) | Table (12 sorters, 8 filter columns, `filterSearch`), 3 AutoCompletes (Month, Email, User Code), AttendanceForm | GET `/api/users`, GET `/api/attendance`, DELETE `/api/attendance/{id}`, PUT `/api/attendance` (form) | edit punches, delete, filter, reset |
| `/cities` | `cities/page.js` | admin | Table, CityForm, CityEditForm | GET `/api/cities`, DELETE `/api/cities/{id}`; forms: GET `/api/states`, POST/PUT `/api/cities` | CRUD |
| `/clients` | `clients/page.js` | admin | Table (`pageSize:25`, sorters), Input.Search, ClientForm | **useQuery `["allClients"]`** GET `/api/clients`; DELETE `/api/clients/{id}` (refetch function undefined → no refresh) | CRUD, search |
| `/departments` | `departments/page.js` | admin | Table, DepartmentForm | GET/POST/PUT `/api/departments`, DELETE `/{id}` | CRUD |
| `/designations` | `designations/page.js` | admin | Table, DesignationForm | GET/POST/PUT `/api/designations`, DELETE `/{id}` | CRUD |
| `/employee-letters` | `employee-letters/page.js` | admin | Table, EmployeeLetterForm, EmployeeOfferLetterView, EmployeeRelievingLetterView | GET `/api/employee-letters`, DELETE `/{id}`, POST/PUT relative `api/employee-letters`; form: GET `/api/users/allusers` | CRUD, **view + PDF + print** the offer letter (2-page PDF) or relieving letter, chosen by `letterType` |
| `/events` | `events/page.js` | admin (`All Events `) | Table (Files column with download links), EventForm | GET/POST/PUT `/api/events`, DELETE `/{id}`; form: GET clients, departments; Firebase Storage uploads | CRUD, upload, download files |
| `/experiences` | `experiences/page.js` | admin | Table, ExperienceForm | GET/POST/PUT `/api/experiences`, DELETE `/{id}` | CRUD (experience-band lookup, not a letter) |
| `/firebaseuploads` | `firebaseuploads/page.js` | **no menu** (orphan) | Table, FirebaseUploadsForm (events clone that cannot submit) | GET `/api/events`, DELETE `/api/events/{id}` | delete real events, broken add/edit |
| `/holidays` | `holidays/page.js` | admin | Table, HolidayForm | GET/POST/PUT `/api/holidays`, DELETE `/{id}`; form: GET `/api/users//allusers` | CRUD (the only page that resets the record on Add) |
| `/internships` | `internships/page.js` | admin | Table, InternshipForm, InternshipEditForm, **ViewInternshipLetter** (`components/ViewInternshipLetter/page.js`); InternshipViewForm imported but commented out | GET `/api/internships`, DELETE `/{id}`, POST/PUT relative `api/internships`; forms: GET users, departments | CRUD, **view + PDF** of the joining or completion letter (Print does nothing) |
| `/leave-requests` | `leave-requests/page.js` | both. Admin gets all requests, `adminColumns`, edit + delete; employee gets own requests (`/api/leave-requests/{userId}`), `staffColumns`, edit only | Table, Badge, LeaveRequestForm (approval fields admin-only) | GET `/api/leave-requests[/{userId}]`, DELETE `/{id}`, POST/PUT `/api/leave-requests` | request, edit, approve/reject (admin), delete (admin) |
| `/notices` | `notices/page.js` | admin | Table (Files column), Avatar, NoticeForm | GET/POST/PUT `/api/notices`, DELETE `/{id}`; form: GET clients, departments; Firebase uploads | CRUD, upload, download |
| `/payslip-requests` | `payslip-requests/page.js` | both. Admin gets all; employee gets own (`/{userId}`); delete is admin-only; edit shown to all | Table, Badge, PayslipRequestForm, PayslipRequestViewForm (payslip template) | GET `/api/payslip-requests[/{userId}]`, DELETE `/{id}`, POST/PUT `/api/payslip-requests`; form: GET users, GET `/api/payslips` | request, approve (admin fields), **view + PDF + print** the approved payslip |
| `/payslips` | `payslips/page.js` | admin | Table, PayslipForm (salary computation), PayslipViewForm (payslip template) | GET/POST/PUT `/api/payslips`, DELETE `/{id}`; form: GET `/api/users/allusers` | CRUD, **view + PDF + print** |
| `/sales-tasks` | `sales-tasks/page.js` | admin menu. Admin uses GET `/api/sales-tasks`, others `/{userId}`; the admin load throws `ReferenceError: alltasks` (line 64) | Table (`pagination={true}`), SalesTaskAddForm, SalesTaskEditForm, next/image | GET sales-tasks, `/api/sales-tasks/status/`, `/api/clients`; DELETE `/{id}`; POST/PUT `/api/sales-tasks` (the PUT never updates: it sends `id`, the server reads `_id`) | CRUD, file download |
| `/sales-tasks/status` | `sales-tasks/status/page.js` | admin | Table, SalesStatusForm | GET/POST/PUT `/api/sales-tasks/status`, DELETE `/{id}` | CRUD |
| `/states` | `states/page.js` | admin | Table, StateForm, StateEditForm | GET/POST/PUT `/api/states`, DELETE `/{id}` | CRUD |
| `/status` | `status/page.js` | admin | Table, StatusForm | GET/POST/PUT `/api/status`, DELETE `/{id}`; form: GET departments | CRUD (task status master) |
| `/tasks` | `tasks/page.js` | both (admin `All Tasks`, employee `Tasks`). Admin: all tasks, Add Task (TaskFormAdmin), bulk Edit Selected / Delete Selected, Export CSV (header-only), per-row delete. Employee: own tasks, `Add Task emp` (TaskFormEmployee). Both: filter panel, edit (TaskForm), row selection | Search (`tasks/Search/page.js` as a component, 14 filters), Table (server pagination, `rowKey="_id"`, `rowSelection`), TaskForm, TaskFormEmployee, TaskFormAdmin, TaskBulkAssignForm, Modal ×2 (never opened) | GET `/api/tasks?page&limit&…` or `/api/tasks/{userId}?…`, GET `/api/users/allusers`, `/api/states`, `/api/status`, DELETE `/api/tasks/{id}`, DELETE `/api/tasks` `{taskIds}`, PUT `/api/tasks` (bulk), POST `/api/tasks` (one per file), POST `/api/tasks/employee-tasks`, GET/POST `/api/tasks/tracker[/{id}]` | create, edit, status-flow sub-forms, bulk reassign, bulk delete (native `confirm`), export CSV, file links |
| `/tasks/admin` | `tasks/admin/page.js` | no menu; **crashes on render** (`rowSelection` undefined, line 592; wrong `currentuser` key) | Table, TaskFormAdmin (wrong props, never opens) | GET `/api/tasks`, DELETE `/api/tasks/{id}` | decide: drop |
| `/tasks/Search` | `tasks/Search/page.js` | not linked; a component of `/tasks` that is also reachable as a route (throws on typing) | Row/Col, 12 AutoCompletes, 2 native date inputs, Reset | GET `/api/clients`, `/api/cities`, `/api/states`, `/api/experiences` | filter only |
| (layout) | `src/app/layout.js` | all | ReduxStoreProvider → LayoutProvider (client shell) | — | — |

Per-page detail (columns verbatim, Popconfirm texts, toasts, quirks, line numbers): **Appendix A** (14 routes: `/`, login, register, allusers, attendance, cities, clients, departments, designations, employee-letters, events, experiences, firebaseuploads, holidays) and **Appendix B** (12 routes: internships, leave-requests, notices, payslip-requests, payslips, sales-tasks, sales-tasks/status, states, status, tasks/Search, tasks/admin, tasks; plus Appendix A of that report, which holds byte-exact option lists).

---

## 2. Component inventory (63 JS/JSX + 2 CSS)

Status: **L** = live (rendered); **D** = dead (no live import, or imported but never rendered). "Used by" lists the importing files.

| Component file | St | Purpose (one line) | Used by |
|---|---|---|---|
| `LayoutProvider.jsx` | L | **App shell**: `<html>/<body>`, Remix Icon CDN link, TanstackProvider, antd ConfigProvider, client auth bootstrap (`/api/users/currentuser`), role-based antd `Menu` sidebar with logo, logout | `app/layout.js` |
| `ReduxStoreProvider.js` | L | Redux `<Provider>` around the app | `app/layout.js` |
| `TanstackProvider.jsx` | L | `QueryClientProvider` (devtools commented out) | LayoutProvider |
| `Loader.js` / `Loaders.js` | L | identical full-screen spinner overlay (`.loader-parent`) | Loader in 12 files, Loaders in 36 files |
| `SubmitButton.js` | D | `experimental_useFormStatus` button | — |
| `AttendanceRegister.js` | L | Home punch-in/out widget: 6 punch buttons, live clock, ipify IP, POST/PUT `/api/attendance` | `app/page.js` |
| `AllAttendanceByUser.js` | L | Home attendance table (admin: today's for all; employee: own) with client pagination | `app/page.js` |
| `ShowCurrentUserAttendances.js` | D | old own-attendance table | — |
| `AttendanceForm.js` | L | Admin modal editing 6 punch datetimes of an attendance record | `attendance/page.js` |
| `UserForm.js` | L | **Create user** modal: 67 fields (personal, KYC, bank, salary, education/experience `Form.List`, photo upload) | `allusers/page.js` |
| `UserEditForm.js` | L | **Edit user** modal: 68 fields, which drift from UserForm (39 required flags, 11 number/text, 13 labels) | `allusers/page.js` |
| `CityForm.js` / `CityEditForm.js` | L | create / edit city (state select) | `cities/page.js` |
| `StateForm.js` / `StateEditForm.js` | L | create / edit state | `states/page.js` |
| `ClientForm.js` | L | create/edit client (9 fields; imports mongoose in a client file) | `clients/page.js` |
| `DepartmentForm.js` | L | create/edit department (name, description, deptCode) | `departments/page.js` |
| `DesignationForm.js` | L | create/edit designation (+ computed slug) | `designations/page.js` |
| `HolidayForm.js` | L | create/edit holiday (user, date, …) | `holidays/page.js` |
| `ExperienceForm.js` | L | create/edit experience-band lookup (name, description) | `experiences/page.js` |
| `FileUploadForm.js` | D | posts to the non-existent `/api/uploads` | — |
| `FirebaseUploadsForm.js` | L* | events-clone form; cannot submit (calls undefined `handleCloudinaryUpload`) | `firebaseuploads/page.js` |
| `EventForm.js` | L | create/edit event with Firebase uploads, client and department audiences | `events/page.js` |
| `EventFormAdmin.js` | D | misnamed copy of the "Add Task" form (Cloudinary) | — |
| `NoticeForm.js` | L | create/edit notice with uploads | `notices/page.js` |
| `NoticeFormAdmin.js` | D | misnamed copy of the "Add Task" form | — |
| `ShowEvent.js` | L | Home events Collapse widget ("View All Events" links to `/notices`) | `app/page.js` |
| `ShowNotice.js` | L | Home notices Collapse widget | `app/page.js` |
| `LeaveRequestForm.js` | L | create/edit leave request; admin-only approval fields | `leave-requests/page.js` |
| `SalesTaskAddForm.js` / `SalesTaskEditForm.js` | L | sales-task create / edit with uploads | `sales-tasks/page.js` |
| `SalesStatusForm.js` | L | sales status master form | `sales-tasks/status/page.js` |
| `StatusForm.js` | L | task status master form (department by name) | `status/page.js` |
| `StatusComponent.js` | D | status-specific Form.Item fragment; imported by taskForm/taskFormEmployee, never rendered, broken (`includeStatusSlugs`) | (taskForm.js, taskFormEmployee.js) |
| `taskForm.js` | L | **Task edit form for every role**: 37 fields, status-driven sub-forms, status-history table, tracker POST | `tasks/page.js` |
| `taskFormEmployee.js` | L | **Employee task create** (37 + upload; near-copy of taskForm) | `tasks/page.js` |
| `TaskFormAdmin.js` | L | admin "Add Task": assignee, remarks, files → one task per file | `tasks/page.js`, `tasks/admin/page.js` (wrong props) |
| `TaskBulkAssigForm.js` | L | bulk reassign the selected tasks (PUT `/api/tasks` `{taskIds,assignedTo}`) | `tasks/page.js` |
| `TaskFormSales.js` | D | old sales task form (Cloudinary) | — |
| `OLD_taskForm.js` | D | old task form | — |
| `TaskCountForEmps/page.js` | L | Home: 51 status counters + total (React Query `["tasks"]`, Flowbite-style Tailwind list). A component despite the `page.js` name | `app/page.js` |
| `TasksStatusCount/page.js` | D | status count table (render commented out) | (`app/page.js` import only) |
| `PayslipForm.js` | L | **Create/update payslip**: 41 fields, salary calculation (earnings, deductions, LOP, PF/ESI/TDS) | `payslips/page.js` |
| `PaySlipEditForm.js` | D | fork of PayslipForm | — |
| `SalaryForm.js` | D | empty stub | — |
| `PayslipRequestForm.js` | L | employee payslip request; admin approve fields | `payslip-requests/page.js` |
| `PayslipViewForm.js` | L | **Payslip template** + PDF + print | `payslips/page.js` |
| `PayslipRequestViewForm.js` | L | same payslip template, fed from a request | `payslip-requests/page.js` |
| `Old_PayslipViewForm.js`, `Old_InterViewForm.js`, `Old_RelievingLetterViewForm.js` | D | Bootstrap payslip viewers (the last two are byte-identical) | — |
| `Old_InvoiceFromatCompleted.js` | D | vendor invoice demo | — |
| `ViewPayslip/page.js` + `style.css` | D | static "Digital Invoica" demo (not a route) | — |
| `InternshipForm.js` / `InternshipEditForm.js` | L | create / edit internship-letter record (both export `InternshipForm`) | `internships/page.js` |
| `InternshipViewForm.js` | D | old internship letter viewer (render commented out) | (`internships/page.js` import only) |
| `ViewInternshipLetter/page.js` | L | **Internship joining / completion letter** + PDF (a component, not a route) | `internships/page.js` |
| `ViewInternshipLetter/payslipTemplate.js` | D | vendor invoice demo | — |
| `ViewInternshipLetter/style.css` | L | global CSS for the internship letter (html/body/* rules leak app-wide) | ViewInternshipLetter/page.js |
| `EmployeeLetterForm.js` | L | create/edit employee letter (offer/relieving) record | `employee-letters/page.js` |
| `EmployeeOfferLetterView.js` | L | **Offer letter + Annexure-1** viewer, 2-page PDF, print | `employee-letters/page.js` |
| `EmployeeRelievingLetterView.js` | L | **Relieving letter** viewer, PDF, print | `employee-letters/page.js` |
| `EmployeeLetterViewForm.js` | D | old combined letter viewer | — |

Dead set (19 JS): SubmitButton, ShowCurrentUserAttendances, FileUploadForm, EventFormAdmin, NoticeFormAdmin, StatusComponent, TaskFormSales, OLD_taskForm, TasksStatusCount/page, PaySlipEditForm, SalaryForm, Old_PayslipViewForm, Old_InterViewForm, Old_RelievingLetterViewForm, Old_InvoiceFromatCompleted, ViewPayslip/page, InternshipViewForm, ViewInternshipLetter/payslipTemplate, EmployeeLetterViewForm. Recommendation: do not port them. Confirm with the owner first.

---

### 2.1 App shell: layout, sidebar/nav, header, auth guard, theme, loader, toasts


- `src/app/layout.js` (server component, but renders NO `<html>`/`<body>` itself): imports `globals.css`, `stylesheets/commonClasses.css`, `antdOverride.css`, `layout.css`, `loader.css`; instantiates `Inter` from `next/font/google` but **never applies `inter.className`** (dead); `metadata` export is commented out (no page title). Tree: `<ReduxStoreProvider><LayoutProvider>{children}</LayoutProvider></ReduxStoreProvider>`.
- `src/components/LayoutProvider.jsx` (client) is the real shell:
  - Renders `<html lang="en"><head><link remixicon@3.2.0 CDN css/></head><body>` itself (lines 210-217).
  - Wraps in `TanstackProvider` → antd `ConfigProvider theme={{token:{color:'#e6494c'}}}` (note: `color` is not a valid antd token, so it has no effect; the brand red comes from `antdOverride.css`).
  - **Auth guard (client side)**: on every pathname change, if path is not `/login`/`/register` and redux `currentUser` is null → `GET /api/users/currentuser` → `SetCurrentUser`. On error → `POST /api/users/logout`, `message.success("Please Login Again")`, push `/login` (lines 67-94).
  - While `currentUser` is null the whole shell renders nothing (`currentUser && (...)`, line 234) — blank screen until the user call returns.
  - `/login` and `/register` render bare `<div>{children}</div>` (no sidebar).
  - **Sidebar**: antd `Layout` + `Menu` (width 230, `mode` inline, `theme` light, `defaultSelectedKeys ['1']`, `defaultOpenKeys ['sub1']`) — selected item does NOT follow the current route. Logo `next/image` `/uploads/windzardtech.png` 130x80 above it. `Switch`/`Divider` imported, `changeMode`/`changeTheme` defined but never wired (no dark-mode toggle in UI).
  - **Role-based menu**: `isAdmin = currentUser?.userType === "employer"` (line 207) → `admin_items` (lines 98-189) vs `employee_items` (lines 192-205). That is THE role mechanism of the whole UI; there is no route-level role guard — any employee can type an admin URL; pages decide per-feature with the same `userType === "employer"` test (see section 1).
  - Admin menu (verbatim labels/keys): Home(1,/) · Users(2,/allusers) · Attendance(16,/attendance) · Clients▸Clients(4,/clients) · Status▸Status(5,/status) · Departments▸Departments(8,/departments) · Designations▸Designations(23,/designations) · Sale Tasks▸Sales Tasks(21,/sales-tasks), Sales Status(22,/sales-tasks/status) · Tasks▸All Tasks(3,/tasks), Experiences(19,/experiences) · Events▸`All Events `(7,/events) · Notices▸`All Notices `(20,/notices) · Locations▸`States `(17,/states), Cities(18,/cities) · Payslips▸`All payslips `(9,/payslips), Requests(10,/payslip-requests) · Internships(12,/internships) · Holidays(13,/holidays) · Leave Requests(14,/leave-requests) · Employee Letters(15,/employee-letters) · Logout (anchor `href="#"` onClick).
  - Employee menu: Home(1,/) · Tasks(2,/tasks) · Leave Request(3,/leave-requests) · Payslip Request(4,/payslip-requests) · Logout.
  - Not in any menu: `/firebaseuploads`, `/tasks/admin`, `/tasks/Search`, `/register` (register only reachable by URL; login's register link is commented out).
  - Navigation mechanics: the `<Link>` is passed as the menu item's *icon* argument (submenu children get an empty `<Link href=.../>`, top-level items wrap `<CalendarOutlined/>`). Clicking the label still navigates only because antd's built-in menu CSS gives any `a` inside `.ant-menu-item` an `a::before {position:absolute; inset:0}` overlay (a commented-out copy of that rule sits in `antdOverride.css:71-77`). A rebuild must make the whole row the link explicitly.
  - Layout CSS: `.layout-parent {display:flex; padding:10px; gap:10px; height:100vh; overflow:scroll}` and `.body {border:1px solid #c6c6c6; border-radius:4px; overflow-y:scroll; padding:20px}` (`stylesheets/layout.css:1-17`). No header bar, no footer, no breadcrumb, no user avatar/name display.
- **Global loader**: redux `loaders.loading` → `<Loader/>` (`Loader.js` and an identical duplicate `Loaders.js`) = full-screen fixed overlay rgba(0,0,0,.7) with a spinning ring (`loader.css`). LayoutProvider does NOT render it — each page/form renders `{loading&&<Loader/>}` itself (42 sites; holidays, employee-letters, login, register render none); 59 files read `useSelector`.
- **Server-side guard**: `src/middleware.js` checks only the `token` cookie and its matcher is only `["/login", "/register", "/"]` → every other page is NOT protected server-side (only by the client-side `currentuser` call + API auth).
- Toasts: antd static `message.*` — 185 `message.error`, 115 `message.success`, 66 `message.info` (comments stripped; 334 in live files). No `notification`, no `Modal.confirm`; confirmations are `Popconfirm` (23 uses / 22 files).


---

## 3. antd usage


82 of 90 frontend JS files import from `antd` (77 if dead `Old_*`/`OLD_*` files are excluded).

Files importing each export (named-import tally): Button 80 · message 69 · Modal 51 · Input 41 · Form 41 · Row 40 · Col 40 · Select 37 · Divider 30 · Table 29 · Popconfirm 28 · Upload 20 · Badge 16 · Space 13 · InputNumber 12 · Descriptions 12 · DatePicker 12 · TimePicker 9 · Radio 9 · Avatar 6 · Switch 3 · AutoComplete 3 · Anchor 3 · Collapse 2 · Tag 1 · Statistic 1 · Menu 1 · Layout 1 · ConfigProvider 1 · Card 1. (Many are imported but unused: InputNumber, Descriptions, TimePicker, Radio, Anchor, Switch, Card have **0 JSX uses**.)

JSX usage counts — comments stripped (`{/* */}`, `/* */`, whole-line `//`). "All" = all 90 frontend files; "Live" = excluding the 18 unused/dead components (EmployeeLetterViewForm, EventFormAdmin, FileUploadForm, NoticeFormAdmin, OLD_taskForm, Old_InterViewForm, Old_InvoiceFromatCompleted, Old_PayslipViewForm, Old_RelievingLetterViewForm, PaySlipEditForm, SalaryForm, ShowCurrentUserAttendances, SubmitButton, TaskFormSales, ViewInternshipLetter/payslipTemplate, ViewPayslip/page, TasksStatusCount/page (render commented out), StatusComponent (imported but never rendered)). Note: `InternshipViewForm` is also dead (imported by internships/page.js but its JSX is commented out) and is counted as live here; it contributes 1 Modal and 0 form controls.

| # | antd component | All uses (files) | Live uses (files) |
|---|---|---|---|
| 1 | `<Option>` (destructured `Select.Option`) | 570 (26) | 543 (21) |
| 2 | `<Col>` | 466 (38) | 382 (32) |
| 3 | `<Form.Item>` | 460 (38) | 381 (31) |
| 4 | `<Input>` | 276 (27) | 223 (24) |
| 5 | `<Select.Option>` | 219 (3) | 146 (2) |
| 6 | `<Button>` | 173 (65) | 156 (56) |
| 7 | `<Row>` | 128 (38) | 96 (32) |
| 8 | `<Select>` | 124 (27) | 106 (21) |
| 9 | `<Modal>` | 51 (49) | 39 (37) |
| 10 | `<Form>` | 37 (37) | 31 (31) |
| 11 | `<Divider>` | 35 (11) | 32 (10) |
| 12 | `<Table>` | 27 (27) | 25 (25) |
| 13 | `<Popconfirm>` | 23 (22) | 23 (22) |
| 14 | `<TextArea>` (`Input.TextArea`) | 17 (13) | 16 (12) |
| 15 | `<AutoComplete>` | 15 (2) | 15 (2) — tasks/Search 12, attendance 3 |
| 16 | `<Upload.Dragger>` | 11 (11) | 9 (9) |
| 17 | `<Avatar>` / `<Avatar.Group>` | 5 / 5 | 5 / 5 |
| 18 | `<Badge>` | 5 (3) | 5 (3) |
| 19 | `<Form.List>` | 4 (2) | 4 (2) — UserForm, UserEditForm |
| 20 | `<Space>` | 4 (2) | 4 (2) |
| 21 | `<Collapse>` / `<Collapse.Panel>` | 2 / 2 | 2 / 2 |
| 22 | `<Input.Password>` / `<Input.Search>` | 1 / 1 | 1 / 1 |
| 23 | `<Menu>`, `<Layout>`, `<ConfigProvider>` | 1 each | 1 each (LayoutProvider) |
| — | `<DatePicker>`, `<RangePicker>`, `<TimePicker>`, `<InputNumber>`, `<Descriptions>`, `<Radio>`, `<Tabs>`, `<Drawer>`, `<Card>`, `<Switch>`, `<Anchor>` | 0 live (imported only, or only inside comments) | 0 |

Static toasts (comments stripped): `message.error` 185 / `message.success` 115 / `message.info` 66 = **366** (live: 172 / 104 / 58 = 334). Other counts (comments stripped, all / live): `type="number"` 86 / 63, `visible={` 21 / 13, `window.location.reload` 48 / 38, `moment(` 43 / 36, axios calls 199 / 178.

Form API: `Form.useForm` ×30, `form.setFieldsValue` ×17, `form.resetFields` ×4; no `validateFields`, `useWatch`, `getFieldValue`.

Date inputs are ALL NATIVE: `type="date"` ×24, `type="datetime-local"` ×15, `type="month"` ×2, `type="time"` ×1 on antd `<Input>`. The only antd `DatePicker`/`RangePicker` JSX (UserForm:559, UserEditForm:711, tasks/Search:198,209, OLD_taskForm:324) is inside comments — **no antd picker is rendered anywhere**, so no picker widget needs replicating; keep native inputs (and their browser-dependent formats).

`type=` attribute tally on inputs (raw grep, includes commented code and dead files; `type="number"` is 63 in live code): `number` ×86 (!), `date` 24, `datetime-local` 15, `text` 12, `file` 10, `password` 5, `email` 3, `month` 2, `checkbox` 2, `time` 1.

### antd behaviour that must be replicated
- **Table**: 27 tables. Almost all `pagination={false}` + `scroll={{y:1200}}` (or similar) + action column `fixed:'right'`; serial-number column via `render:(t,r,index)=>index+1`. Sorting (`sorter`) in allusers(2), attendance(12), clients(11), tasks/admin(5), tasks(6); `defaultSortOrder` in attendance/clients/tasks; column `filters`+`onFilter`+`filterSearch` in attendance (8 filter columns), tasks/admin; plain `onFilter` in allusers, clients. Client-side pagination: clients (`pagination={{...}}`), sales-tasks & tasks/admin (`pagination={true}`), AllAttendanceByUser (`{current,pageSize}`), tasks (`pagination={{...}}` — server pagination via `/api/tasks?page=&limit=`). `rowSelection` + `rowKey` in tasks & tasks/admin (bulk assign). `ellipsis` in sales-tasks/tasks. No expandable rows, no `showSizeChanger`.
- **Modal**: 51 modals (39 live); every create/edit form lives in a Modal with `footer={null}`, many `destroyOnClose`; letter/payslip viewers are modals too. 21 modals (13 live) still use deprecated `visible=` (with a wrong comment "The prop name should be "visible", not "open""), rest use `open=`.
- **Popconfirm** for every delete ("Are you sure you want to delete this record?" style text — quote verbatim per page).
- **Form**: `layout="vertical"`, `initialValues={record}`, `onFinish`; validation = `required` rules only (71 `rules={[` blocks, 32 of them `Please select Assigned By`), `getAntdFormInputRules` from `utils/helpers.js` (`[{required:true,message:"Required"}]`), `antdFieldValidation` ×7. HTML `required` attribute on antd `<Input required/>` is also used (native browser validation). No `pattern` rules are live (two are commented out in taskForm.js:737,773 / taskFormEmployee.js:708,744). `maxLength={10000}` on 5 TextAreas. One `type:'email'` rule exists — only in dead `OLD_taskForm.js:618`.
- **Form.List** dynamic rows (education/experience history) in UserForm/UserEditForm with Plus/MinusCircle icons.
- **Select** with `showSearch`/`optionFilterProp`/`filterOption` and API-fed or long hard-coded option lists (task statuses, CTC bands, sources — byte-exact copies in the task reports below; some values contain U+00A0 no-break spaces and leading/trailing spaces that are stored data); **AutoComplete** (15 live: tasks/Search 12, attendance 3).
- **Upload.Dragger** with `beforeUpload={() => false}` (manual upload) → files sent to Firebase Storage / API.
- **message** static toasts after every call.
- **Badge/Avatar.Group/Statistic** on dashboard widgets.

### Icons
- `@ant-design/icons` (transitive dep only): LayoutProvider (AppstoreOutlined, CalendarOutlined ×11, LinkOutlined, SettingOutlined ×10, LogoutOutlined), `DownloadOutlined` (all letter/payslip viewers), `SearchOutlined` (tasks, tasks/Search), `PlusOutlined`/`MinusCircleOutlined` (UserForm/UserEditForm Form.List), `UploadOutlined` (dead FileUploadForm), `AntDesignOutlined`/`UserOutlined` (events, firebaseuploads — Avatar.Group).
- **Remix Icon 3.2.0 via CDN** `<link>` in LayoutProvider: used as `className` on antd Buttons — `ri-pencil-line` ×26 (edit), `ri-delete-bin-line` ×25 (delete), `ri-external-link-line` ×9, `ri-file-download-line` ×6, `ri-smartphone-line`/`ri-mail-line`/`ri-global-line` ×6 (letter footers), `ri-eye-fill` ×1.
- Inline Ionicons SVGs (`className="ionicon"`) for print/download buttons in 7 viewer components.


---

## 4. Forms and fields (consolidated; per-field tables are in Appendices A–G)

| Area (appendix) | Form surfaces (live) | Field controls (live) | Where the per-field table is |
|---|---|---|---|
| Auth pages (A) | 2 (2) | 5 (5): login email/password; register name/email/password | Appendix A §2-3 |
| Users / attendance / master data (C) | 13 (12) | 170 (169): UserForm 67, UserEditForm 68, AttendanceForm 6, Client 9, Department 3, Designation 2, City 2, CityEdit 2, State 1, StateEdit 1, Holiday 3, FirebaseUploads 5, FileUpload 1 (dead) | Appendix C §1.5, 2.5, 3.5 … |
| Tasks (D) | 6 (4) | 101 (79): taskForm 37, taskFormEmployee 38, TaskFormAdmin 3, TaskBulkAssign 1, OLD 20 (dead), Sales 2 (dead) | Appendix D §1.7, 2.6, 4.4, 6.4 |
| Sales / status / events / notices / leave (E) | 10 (7) | 50 (35) | Appendix E §x.5 |
| Payslips (F) | 3 (2) | 86 (45): PayslipForm 41, PayslipRequestForm 4, PaySlipEditForm 41 (dead) | Appendix F §1.5, 3.5 |
| Letters (G) | 4 (4) | 46 (46): InternshipForm 15, InternshipEditForm 15, EmployeeLetterForm 14, ExperienceForm 2 | Appendix G §1-8 |
| **Total** | **38 (31)** | **458 (379)** | |
| Page-level filters (A, B) | — | 25: attendance 3 AutoCompletes + 4 header filters, clients search, tasks/Search 12 AutoCompletes + 2 dates, row selections (×2), tasks/admin name filter | Appendix A §5, 7; Appendix B §10 |

KIND tallies reported per area: auth/filters (A) email 3, password 2, name 1, code 1, month 1, free text 1, select 4. Tasks live (D): select 40, date 10, free text 8, notes 5, phone 4, integer 4, name 2, email 2, code 2, file 2. Misc (E): select 20, free text 11, date 8, file 6, notes 5. Letters (G): select 17, name 9, date 6, notes 4, email 3, phone 3, code 3, free text 1. Users (C) and payslips (F) assign a KIND row by row in their tables. They cover every FFR kind: phone, pincode, pan, ifsc, aadhaar, account-number, upi, amount, percent, integer, year, date, email, name, code, notes, password, file.

### 4.1 FFR red flags (consolidated)

**`type="number"` on identifiers and codes (FFR rule 2 violation)**
- Phones: `UserForm.js:345` mobileNumber, `:351` altMobileNumber; `ClientForm.js:202` mobile; `taskForm.js:758` candidatePhone, `:783` candidateAlternatePhone; `taskFormEmployee.js:729`, `:754`.
- Pincode: `ClientForm.js:217`.
- Bank account number: `UserForm.js:913`; `UserEditForm.js:1053` and `:1087` (a duplicated input); `PayslipForm.js:394` (dead `PaySlipEditForm.js:352`).
- ESI no. / PF no. / Aadhaar: `PayslipForm.js:409`, `:414`, `:419` (PF numbers are alphanumeric, so they render blank). Dead copies: `PaySlipEditForm.js:367/372/377`.
- Internship register (roll) number: `InternshipForm.js:375`, `InternshipEditForm.js:438`.
- Integers: Age `UserForm.js:571`; `statusExceededAge` `taskForm.js:1504`, `taskFormEmployee.js:1474`.

**`type="number"` on amounts, percents and years with no strict-numeral filter** (accepts `1e5`, `-`, unbounded decimals; about 45 sites). UserForm: `:686` eduMarks, `:699` eduPassYear, `:787`/`:803` empFrom/empUntil, `:830` totWorkedYears, `:854` grossCtc, `:860` grossSalaryPerMonth, `:882` pf%, `:888` tds%, `:893` lopPerDay, `:939-964` six earnings. UserEditForm: `:1032-1065` (four percent/LOP fields), `:1114-1139` (six earnings). PayslipForm: `:429-530` (percents, LOP, earnings, deductions, totals).

**Codes as free text with no filter, cap or upper-casing:** PAN `UserForm.js:617` / `UserEditForm.js:769` / `PayslipForm.js:399`; IFSC `UserForm.js:918` / `UserEditForm.js:1092` / `PayslipForm.js:424`; Aadhaar `UserForm.js:612` / `UserEditForm.js:764`; UPI `UserForm.js:928` / `UserEditForm.js:1102`; ESI/PF numbers `UserForm.js:866`, `:877` / `UserEditForm.js:1026`, `:1037`; userCode `UserForm.js:395` / `UserEditForm.js:542`; deptCode `DepartmentForm.js:97`; Employee Code `taskForm.js:1781` / `taskFormEmployee.js:1751`. UserEditForm phones are `type` text with no filter (`:469`, `:475`), while UserForm makes them number: create and edit disagree.

**Email with no email rule:** `UserForm.js:331`, `:338`; `UserEditForm.js:455`, `:462`; `ClientForm.js:197`; `taskForm.js:801`; `taskFormEmployee.js:772`. Login and register rely on native `type=email` only.

**No length caps** on any Input in any form. The only cap is `maxLength={10000}` (`LeaveRequestForm.js:228`, `PayslipRequestForm.js:282`, `taskForm.js:1839`, `taskFormEmployee.js:1810`).

**No submit normalisation** anywhere: no trim, collapse, upper-casing or lower-casing. Values are posted raw, and the API routes `create` or `findByIdAndUpdate` the raw body (Appendix E).

**No shared rule module.** `getAntdFormInputRules` (`src/utils/helpers.js:3`) and `antdFieldValidation` (`src/helpers/validationHelpers.js`) are both `required`-only. Live `pattern` rules: 0 (two are commented out at `taskForm.js:737,773` and `taskFormEmployee.js:708,744`).

**Required marks shown but not enforced:** about 14 Selects/TextAreas in UserForm (`:305`, `:413`, `:424`, `:434`, `:457`, `:469`, `:486`, `:497`, `:509`, `:526`, `:535`, `:974`, `:993`), HolidayForm `:144`, PayslipForm User `:278`, PayslipRequestForm `:243`, `:259`, and 3 "Assigned To" items without a `name` (Appendix E).

**Dates:** all native `type=date` / `datetime-local` / `month` / `time` inputs, sent as raw local strings with no time zone. `moment(undefined)` renders *today* for missing dates. Edit-mode date inputs are pinned to the record value and cannot be changed (`UserEditForm.js:508`, `:704`; `AttendanceForm.js:231-340`; `SalesTaskEditForm.js:246`; `EventForm.js:352`). `NaN-NaN-NaN` appears for null dates. Follow-up dates are typed as free text (`StatusComponent.js:146-156`, dead).

**Fields outside the form store** (a debug `<p>Selected option: …</p>` sibling unbinds them, and that text is shown in the UI): UserForm `:479`, `:1003`; UserEditForm `:626`, `:1178`; Internship/EmployeeLetter forms; CityForm `:150`; ClientForm `:240`, `:264`; HolidayForm; AttendanceForm; SalesTask forms; StatusForm; LeaveRequestForm (exact lines in Appendices C, E, G). Whether that debug text stays is an ICPR question: it is rendered UI text today.


---

## 5. State management (Redux, React Query, local state)


- `src/redux/store.js`: `configureStore({ reducer: { users, loaders } })` — module-level singleton (shared across SSR requests; harmless today because only client code touches it).
- `usersSlice`: `{ currentUser: null }`, action `SetCurrentUser`. `currentUser` is the full user document from `/api/users/currentuser`; consumers read `userType`, `_id`, names, `role` (AllAttendanceByUser:21 also accepts `currentUser?.role === "admin"`), `isAdmin === "true"` (dead OLD_taskForm only).
- `loadersSlice`: `{ loading: false }`, action `SetLoading`. Dispatched ~400 times across 50+ files; frequently `SetLoading(true)` is dispatched *after* data arrives inside `.then` and immediately reset in `finally` (so the overlay flickers or never shows). Several files never reset on early return.
- `state.users` read in 31 places, `state.loaders` in 52.
- **React Query**: `TanstackProvider.jsx` — `const [queryClient] = useState(new QueryClient())` (constructs a throwaway client every render; should be lazy init), default options, `ReactQueryDevtools` imported but commented out. Only **2 queries in the whole app**: `src/app/clients/page.js:24-26` `useQuery({queryKey:["allClients"]})` and `src/components/TaskCountForEmps/page.js:16-18` `useQuery({queryKey:["tasks"]})`. No mutations, no `invalidateQueries` (clients page mixes useQuery with manual axios refetch).
- **Overlap**: none functionally — Redux holds session+spinner, React Query is a 2-call experiment, and everything else is local `useState` + axios in `useEffect` + `reloadData()` callbacks / `window.location.reload()` (48 files call `window.location.reload`, usually on the form's Cancel button).
- No localStorage/sessionStorage/cookie access on the client (auth is an httpOnly-style `token` cookie set by the API).


---

## 6. Styling


| File | Size | Loaded by | What it styles |
|---|---|---|---|
| `src/app/globals.css` | 27 lines | layout.js | `@tailwind base/components/utilities`; `@import` Google Fonts **Poppins wght 200 + Roboto wght 100** (placed after `@tailwind` directives — invalid position, browser may ignore it); `html, * { font-family: "poppins", sans-serif }`; `table { border:1px solid #a9a9a9 !important; margin-top:20px }` |
| `src/stylesheets/commonClasses.css` | 223 lines / 2.7 KB | layout.js | `:root{--primary:#213555}` + hand-rolled utility classes that **collide with Tailwind names** with different values: `text-sm` 12px (TW 14px), `text-lg` 20px (TW 18), `text-xl` 24px (TW 20), `text-2xl` 32px (TW 24), `text-md` (not TW), `w-100/w-50/w-25/w-450`, `h-100/h-50`, `card`, `divider`, `info`, `bg-primary`. Imported after Tailwind → wins today. |
| `src/stylesheets/customClasses.css` | 2.7 KB | **nobody** | byte-identical copy of commonClasses.css (dead) |
| `src/stylesheets/antdOverride.css` | 97 lines / 2 KB | layout.js | Brand skin of antd: `input, select {height:35px!important; width:100%!important; padding-left:10px!important}` (global!), `.ant-input` border/radius/height, `.ant-input-disabled{color:#e6494c}`, `.ant-btn-default` → dark `#2c2c30` bg + `rgb(247,247,247)` text (so "default" buttons are dark), `.ant-btn-primary.ant-btn-dangerous` → `#e6494c`, Popconfirm buttons `#e6494c`, menu icons/arrows `#e6494c`, menu titles `#4c4c4e`, selected menu item white text (scoped to a dev-only hashed class `:where(.css-dev-only-do-not-override-now1q4)` — does not apply in production), table filter icon `#e6494c`, `.datetime` class (border `rgba(182,14,14,.884)`, 35px) used on 34 native date inputs. |
| `src/stylesheets/layout.css` | 2,752 lines / 55 KB | layout.js | lines 1-87: app shell (`.layout-parent`, `.body`, `.sidebar`, `.menu-item`, `.active-menu-item`, `.user-info` — sidebar classes are leftovers, not used by the antd Menu); line 90 on: the **"tm_" invoice template** (normalize.css, Inter `@import` at line 103 in invalid position, global `body,html{color:#666; font-family:"Inter"; font-size:14px; line-height:1.6em; background:#f5f6fa; overflow-x:hidden}`, `h1-h6{color:#111}`, `.tm_invoice*` grid/width/colour utilities, media queries at 500/767/999/1000px, `@media print` block at 2400 with `-webkit-print-color-adjust:exact`, accent `#d82c2c`). This file styles all the letter/payslip viewers and ALSO leaks body/html/heading/table/normalize rules into the whole app. |
| `src/stylesheets/loader.css` | 84 lines | layout.js | full-screen overlay spinner, border-top `var(--primary)` |
| `src/stylesheets/style.css` | 2,641 lines / 53 KB | **nobody** | older copy of the tm_ invoice template (dead) |
| `src/stylesheets/style.min.css` | 1 line / 12.7 KB | **nobody** | minified invoice template (dead) |
| `src/components/ViewInternshipLetter/style.css` | 593 lines / 10.8 KB | ViewInternshipLetter/page.js (live, on /internships) and payslipTemplate.js (dead) | `html`, `body`, `*` rules + Inter + `invo-*`/`pay-*` classes — global CSS imported from a component; once /internships is visited it stays applied app-wide (Next keeps the chunk). |
| `src/components/ViewPayslip/style.css` | 2,368 lines / 45 KB | ViewPayslip/page.js (**dead**) | Inter-based invoice template with `@media print` |

Usage mix (className tokens across 1,433 `className=` attrs + 256 inline `style={{}}`):
- Tailwind utilities ≈ 1,420 token uses, but ~850 of them come from one file (`TaskCountForEmps/page.js` — a Flowbite-style list: `border-gray-200 dark:border-gray-600 hover:bg-gray-100 focus:ring-2 ...`). Elsewhere Tailwind is used thinly for wrappers: `flex justify-end mb-5`, `grid grid-cols-1`, `w-[1420px]` (27 forms wrap their antd Form in a fixed 1420px div inside a 400-1200px modal), `gap-4`.
- Tailwind-named classes that are ALSO redefined in commonClasses.css ≈ 470 uses (flex, py-2, text-center, justify-*, items-center, my-2, gap-4, text-sm…).
- tm_ invoice-template classes ≈ 857 uses (letters/payslips).
- Bootstrap class names with **no Bootstrap loaded** ≈ 260 uses (`row`, `col-md-6`, `fw-bolder`, `ms-3`, `d-flex`, `mt-4`…); only the dead `Old_*` viewers inject a Bootstrap 5.0.1 CDN `<link>`.
- Custom: `color-light-black`, `datetime`, `color-grey`, `font-md`, `font-sm`, `font-md-grey`, `pay-type`, `invo-*`, `watermark`, `print-btn`, `table-container` (no definition found for several — they are no-ops).
- Layout is antd `Row`/`Col` grid: `<Col span={6}>` ×264, `span={8}` ×88, `span={24}` ×83, `span={12}` ×45 — **no responsive breakpoints** (0 `xs/sm/md/lg` props on Col; only 8 responsive Tailwind prefixes in the whole app). The app is effectively desktop-only (fixed 230px sidebar + 4-column forms + 1420px wrappers + `overflow:scroll`).

Fonts: Poppins 200 (global `*` selector wins everywhere), Roboto 100 (loaded, unused), Inter (letters/payslips via tm_ CSS and component CSS, Inter 300-700 + Lato in dead ViewPayslip), `next/font` Inter (instantiated, unused).

Colour palette actually rendered: brand red `#e6494c` (danger buttons, popconfirm, menu icons, disabled input text), near-black `#2c2c30` (default buttons), navy `--primary #213555` (loader, inline styles ×12), menu text `#4c4c4e`, invoice accent `#d82c2c` (×19 inline), letter dark `#12151c` ×15 / `#111111` ×7, orange `#feae44` (file buttons ×6), antd status colours in Badges/Tags (`#52c41a`, `#ff7875`, `#f6ffed`, `#fff1f0`, `#c6f598`, `#722ed1`, `#87d068`, `#108ee9`, `#13c2c2`), table border `#a9a9a9`, body bg `#f5f6fa` (from tm_ CSS) vs Layout `backgroundColor:"white"`.

Dark mode: none in product. `theme` state in LayoutProvider is never toggled; Tailwind `dark:` classes exist only in TaskCountForEmps (68) and login (3) and would react to the OS setting (Tailwind 3 default `media` strategy) — producing partial dark styling on those two screens only.


---

## 7. Printing and PDF (payslips, internship / offer / relieving letters)

Full pipeline detail with line numbers is in Appendix F §4.6 (payslip) and Appendix G §6, §7, §11 (letters).

| Document | Live component | Opened from | PDF pipeline | Filename | Print |
|---|---|---|---|---|---|
| Payslip | `PayslipViewForm.js` (and the identical template in `PayslipRequestViewForm.js`) | `/payslips` row view; `/payslip-requests` row view (approved only) | `html2canvas(div.tm_container)` with **no options** → PNG → `new jsPDF({orientation:'portrait', unit:'mm', format:'a4'})` → `addImage(img,'PNG',0,0,210,h*210/w)`. One full-bleed page, no margins, no splitting | `getMonthYearFormat(date)`, e.g. `January - 2024`, **with no `.pdf` extension**; falls back to the current month | `<a href="javascript:window.print()">` (line 239), which prints the whole app page |
| Internship joining / completion | `ViewInternshipLetter/page.js` | `/internships` row view | `html2canvas(div.invoice-container)` → PNG → jsPDF portrait A4 mm → `addImage(…,0,0,210,…)`. One page; overflow is cut | literal `internship_completion{month}.pdf` (missing `$`) | `<a href="#" className="print-btn">` has **no handler, so it does nothing** |
| Offer letter + Annexure-1 | `EmployeeOfferLetterView.js` | `/employee-letters` when `letterType` is offer | two captures, `#printpagetopdf1` then `addPage()` and `#printpagetopdf2`, each at (10,10), 190 mm wide (lines 87-120) | literal `internship_completion{month}.pdf` | `javascript:window.print()` (line 379) |
| Relieving letter | `EmployeeRelievingLetterView.js` | `/employee-letters` when `letterType` is relieving | one capture at (10,10), 190 mm (lines 87-108) | literal `internship_completion{month}.pdf` | `javascript:window.print()` (line 243) |
| Experience letter | **does not exist** (ExperienceForm is a lookup list) | — | — | — | — |

Fixed-layout facts a rebuild must reproduce or consciously replace:
- **The PDF is a raster screenshot of the on-screen modal.** So its look depends on the viewport, the device pixel ratio and global CSS. Below 768px the letterhead's red band and company name are hidden (`.tm_mobile_hide`). Below 1000px the button bar lands inside the payslip capture. The width is capped by `.tm_container`/`.invoice-container` at max 880px inside an antd Modal 1200 wide.
- There is **no `@page` rule** and no print-only container. `@media print` in `layout.css:2400-2735` only hides `.tm_hide_print` and forces background colours (`-webkit-print-color-adjust: exact`). `ViewInternshipLetter/style.css:539-543` hides `.d-print-none`.
- **Letterhead and signature:** there is no scanned letterhead and no signature or seal image in any live document. The letterhead is CSS: a red `#d82c2c` skewed `.tm_shape_bg` band plus the white company name, or a dark `#12151C` header bar in the internship letter. The logo is `/uploads/windzardtech.png` (279×201, 8 KB) at width 140; the internship letter uses the relative `assets/windzardtech.png` at a forced 110×110, which distorts it. Watermarks use the same logo at opacity 0.1–0.3 with `z-index:-1`, and are probably invisible under the white content background. The signature is the typed `signedBy` name plus the "Authorised Signatory" line.
- **Body text colour comes from antd**: the Modal resets colour to `rgba(0,0,0,0.88)`. Without antd the text inherits `#666` from layout.css, or **white `#fff`** once `ViewInternshipLetter/style.css` has loaded. Fonts mix Poppins 200 (from the global `*` rule) and Inter (tm_/invo classes). Ordered lists show no numbers (Tailwind preflight plus antd); the visible numbering is typed into the text.
- **Amount in words:** `num-words` is imported by every viewer but used only in the dead `Old_*` files. The live payslip has **no amount-in-words line and no employee name** (Appendix F §4.9).
- **Salary maths** lives in `PayslipForm.js:155-163` (total earnings effect), `:185` (total deductions in `onValuesChange`) and `:189` (net = total earnings − total deductions); see Appendix F §1.6. It is client-only and has bugs. HRA is read from the wrong object path and telephone under the wrong field name (`:157`), so effectively earnings = basic + conveyance + other allowance + stipend. Deductions show `NaN` until all five boxes are touched (no `|| 0` guard). Total earnings resets to 0 in edit mode. LOP, PF, ESI and TDS are not computed from their percentages. The unused route `/api/payslips/CalculatePayslipTotal` exists. The Payslip schema does not persist basic, HRA, conveyance or telephone, so those rows print as a bare `₹`.
- Letter totals: `ViewInternshipLetter/page.js:35` and `EmployeeOfferLetterView.js:137` sum `Number(user.basicSalary|hra|conveyance|telephoneAllowance|otherAllowance|stipend)`. These are String fields. In `src/app/api/internships/route.js:17` a stray `"` probably drops `stipend` from the populate, which would print `Rs.NaN/-` in the joining letter. Verify against real data.
- Letter dates use `formatDateAlphabetic` = `new Date(s).toLocaleDateString(undefined, {year:'numeric', month:'long', day:'numeric'})` (`src/helpers/dateAndTimeFormatting.js:44-47`), so the output depends on the viewer's locale. Pin a locale in the rebuild only with owner sign-off.

Recommended rebuild approach (a decision, not a fact): a dedicated print route or component with fixed A4 mm geometry, `@page { size: A4; margin: … }`, explicit colours and fonts, and `window.print()` via onClick. Server-side PDF (e.g. Playwright/Chromium) if downloadable files are required. The copy must stay byte-for-byte. Before choosing, decide with the owner whether to reproduce today's screenshot output pixel-for-pixel or to define a clean fixed layout.


---

## 8. public/


- `public/next.svg`, `public/vercel.svg` (create-next-app leftovers).
- `public/assets/` — 27 files, 1.2 MB: 16 png, 7 webp, 4 svg.
  - top level: `001-collection.png` 5 KB, `002-pdf.png` 5.5 KB, `003-documentation.png` 9.8 KB, `004-folders.png` 22 KB, `005-file.png` 7.8 KB, `006-paper.png` 4.9 KB, `007-gallery.png` 8 KB, `fallback.png` 10.8 KB, `fileview.png` 14 KB, `logo.png` 105 KB, `windzardtech.png` 8 KB, `wind1.webp` 213 KB, `wind2.webp` 80 KB, `wind4.webp` 92 KB.
  - `images/agency/logo.png` 2.5 KB, `images/bg/windz (4).webp` 98 KB (login background), `images/bg/windz (5).webp` 145 KB, `images/bottom/{download,note,print}.svg` ~1 KB each, `images/ecommerce/{logo.png 3 KB, black-img.png 123 B}`, `images/favicon/icon.png` 1.7 KB, `images/signature/Sign.svg` 19 KB, `images/signature/w-sign.png` 5 KB, `images/wind (1).webp` 213 KB (= wind1.webp), `images/wind (2).webp` 80 KB (= wind2.webp).
- `public/uploads/` — 26 png, 540 KB: icon set (`001…007` minus 005, `default.png`, `docx.png`, `download.png`, `downloadic (1..5).png`, `fallback.png`, `file.png`, `fileview.png`, `folder.png`, `images.png`, `internet.png`, `manual.png`, `pdf.png`, `pdf2.png`), `logo.png` 105 KB, **`windzardtech.png` 8 KB = the letterhead/sidebar logo** (13 references), `windzardlogo.png` 8.6 KB. Also the *target* of user file links `` `/uploads/${record.fileName}` `` (tasks/admin/page.js:519) — runtime-written files in `public/` are not served by `next start` after build.
- Broken / fragile references:
  - `/uploads/005-file.png` (events/page.js:106, firebaseuploads/page.js:101, ShowEvent.js:52, ShowNotice.js:63) — file only exists at `/assets/005-file.png` → broken image today.
  - `assets/images/signature/sign.svg` (ViewInternshipLetter/page.js:309) — actual file is `Sign.svg` (case mismatch → 404 on Linux) and relative path (no leading `/`).
  - `assets/windzardtech.png` (ViewInternshipLetter/page.js:62,143,186 — watermark) — relative path, resolves only from first-level routes.
  - `assets/css/custom.css`, `assets/css/media-query.css`, `assets/images/favicon/icon.png` referenced from dead ViewPayslip/page.js — CSS files don't exist.
  - Static imports of images from `public/` into JS (`import logo from "../../public/assets/logo.png"` in 10 viewer files, `tasks/page.js:7-10`, `tasks/admin/page.js:8-10`) — mostly unused variables.


---

## 9. Next.js 15/16 + React 19 client-side upgrade hazards

### 9.1 Cross-cutting (scripted greps)


1. **Root layout without `<html>/<body>`** — `src/app/layout.js:19-28` returns providers; `<html>/<body>` are rendered inside client `LayoutProvider.jsx:210-217` (plus a manual `<head><link>`). Next requires the root layout to own `<html>`/`<body>`; move them up and put the remixicon link in layout/metadata.
2. **antd 5.11 + React 19** — antd v5 needs `@ant-design/v5-patch-for-react-19` (antd ≥5.22) for static `message`/`Modal`/wave; this app calls static `message.*` 366 times (334 in live files) with no `<App>` context (also triggers "Static function can not consume context" warnings today). Moot if antd is removed, but every toast must be re-implemented.
3. **`experimental_useFormStatus`** — `src/components/SubmitButton.js:3` (removed in React 19; now `useFormStatus`). Component is dead.
4. **`useParams` imported (but unused) in 23 files** from `next/navigation` (e.g. `allusers/page.js:5`, `cities/page.js:8`, `CityForm.js:5` …) — harmless, but no page reads `params`/`searchParams` props, and **no `useSearchParams` anywhere** → no Suspense-boundary or async-params hazards. **No `next/router` imports.**
5. **`moment`** in 16 files / 43 live-code calls (68 incl. comments) (attendance, tasks, tasks/Search, AllAttendanceByUser, EventFormAdmin, NoticeFormAdmin, ShowCurrentUserAttendances, TaskBulkAssigForm, TaskFormAdmin, TaskFormSales, TasksStatusCount, UserForm, UserEditForm, taskForm, taskFormEmployee, OLD_taskForm) + `utils/helpers.js` formatters (`"DD - MMMM - YYYY, h:mm A"`, `"DD - MMMM - YYYY"`, `"MMMM - YYYY"`). Passing moment objects into antd 5 DatePicker (dayjs) is a latent bug in UserForm/UserEditForm. Replace with date-fns/dayjs/Temporal and keep the exact output formats.
6. **No findDOMNode / defaultProps / string refs / propTypes** found (only `href="javascript:window.print()"` anchors — React 19 blocks `javascript:` URLs: `EmployeeLetterViewForm.js:394`, `EmployeeOfferLetterView.js:379`, `EmployeeRelievingLetterView.js:243`, `InternshipViewForm.js:241`, `PayslipRequestViewForm.js:239`, `PayslipViewForm.js:239`, `ViewInternshipLetter/payslipTemplate.js:374`, `ViewPayslip/page.js:274`, `Old_InvoiceFromatCompleted.js:258`). **React 19 blocks `javascript:` URLs** (it swaps in a URL that throws). The Print buttons on the 4 live viewers (PayslipViewForm, PayslipRequestViewForm, EmployeeOfferLetterView, EmployeeRelievingLetterView) will stop working; the other 5 files listed are dead. Replace with `onClick={() => window.print()}`.
7. **`'use client'` boundaries** — 68 files have the directive; 22 don't. Of those, live client-only components without the directive (work today only because they're imported from client pages): `UserForm.js`, `UserEditForm.js`, `LeaveRequestForm.js`, `StatusComponent.js`, `ShowEvent.js`, `ShowNotice.js`, `TaskCountForEmps/page.js` (directive miscased as `"use Client"`), `EmployeeOfferLetterView.js`, `EmployeeRelievingLetterView.js`, `ViewInternshipLetter/page.js`. Every page under `src/app` is `"use client"` (no server components, no metadata). `src/app/layout.js` is the only server component.
8. **Components named `page.js` inside `src/components/`** (`TaskCountForEmps/page.js`, `TasksStatusCount/page.js`, `ViewInternshipLetter/page.js`, `ViewPayslip/page.js`) — not routes today; rename in the rebuild to avoid confusion if `src/components` ever moves under `app/`.
9. **Global CSS imported from components** (`ViewInternshipLetter/style.css`, `ViewPayslip/style.css`) with `html`/`body`/`*` selectors — leaks app-wide; with Tailwind v4 cascade layers, **all unlayered legacy CSS (layout.css, commonClasses.css, antdOverride.css) will beat every Tailwind utility regardless of order**, and `commonClasses.css` redefines `text-sm/lg/xl/2xl`, `flex`, `p-*`, `m-*`, `gap-*` with different values.
10. **Tailwind v3 → v4**: `tailwind.config.js` content globs + `@tailwind` directives → `@import "tailwindcss"`; `postcss.config.js` → `@tailwindcss/postcss`; `dark:` variant default changes nothing (still media); `w-[1420px]` arbitrary values fine; `ring` default width changed 3px→1px (`focus:ring-2` explicit is fine); `border` default colour changed to currentColor (affects `border-b` ×57 in TaskCountForEmps that relies on `border-gray-200` – explicit, ok).
11. **Relative API URLs** without leading slash — `"api/users/register"` (UserForm.js:190, UserEditForm.js:254,300), `"api/internships"` (InternshipForm.js:87, InternshipEditForm.js:108,126), `"api/employee-letters"` (EmployeeLetterForm.js:65,82): they resolve against the current path — only work because the calling pages are one segment deep.
12. **Calls to endpoints that don't exist** — `PUT /api/task-management//update-task-from-csv` (`src/app/tasks/page.js:329`, `src/app/tasks/admin/page.js:251`) sits inside `handleFileUpload`, which is never wired to the UI and uses an undefined `XLSX` — dead feature, no route exists; `POST /api/uploads` (dead FileUploadForm.js:13). Do not rebuild unless the owner asks.
13. **External calls from the browser** — `https://api.ipify.org/?format=json` (AttendanceForm.js:52, AttendanceRegister.js:109) to capture the punch-in IP; Firebase Storage (FirebaseUploadsForm, EventForm, NoticeForm, task forms…); Cloudinary unsigned upload URLs (dead EventFormAdmin/NoticeFormAdmin/TaskFormSales/OLD_taskForm). Needs CSP/connect-src allow-listing in the rebuild.
14. **`next/image`** without `alt` (login/page.js:92) and with `priority` in a list (tasks/page.js:392); Next 15/16 `images.qualities`/`localPatterns` defaults — local images only, fine.
15. **Middleware** — Next 16 renames `middleware.js` → `proxy.js` (deprecation); matcher only covers 3 paths.
16. `TanstackProvider` `useState(new QueryClient())` → use lazy initializer; React Query v5 is React-19 compatible.
17. Redux Toolkit 1.9 / react-redux 8 → upgrade to RTK 2 / react-redux 9 for React 19 (or drop Redux: it only holds `currentUser` + `loading`).
18. `ShowEvent.js:75` passes `Style={{fontColor:"white"}}` (capital S, invalid prop) and links "View All Events" to `/notices` — React 19 will warn on unknown prop.

### 9.2 Additional client hazards found by the per-file readers (file:line)

19. **mongoose imported into client components**: `ClientForm.js:7`, `SalesTaskAddForm.js:9`, `SalesTaskEditForm.js:9`. This pulls a server ODM into the browser bundle, and newer bundlers or Turbopack may fail on it. Remove it.
20. **Hydration mismatches**: `AttendanceRegister.js:292` renders `new Date().toLocaleTimeString()` during render (a live clock). Nested `<a>` elements appear at `ShowEvent.js:47/50` and `ShowNotice.js:58/61`. React 19 reports both more strictly.
21. **Deep antd imports**: `antd/es/input/TextArea` in UserForm:7, UserEditForm:7, FirebaseUploadsForm:6, SalesTaskAddForm:6, SalesTaskEditForm:6, EventForm:6, NoticeForm:6; `antd/es/anchor/AnchorLink` in `tasks/admin/page.js:12`.
22. **Invalid DOM attributes React 19 warns on**: `class=` (AttendanceRegister:315-317, AllAttendanceByUser:268-270, ShowNotice:27-29, TaskCountForEmps/page.js:71-89); `label for=` (AttendanceForm:224, :317; EmployeeLetterForm:283); `Style=` (ShowEvent:75); object `className` (StatusComponent:296/311, taskForm:1514/1770, taskFormEmployee:1484/1740); `label` on `<input>` (LeaveRequestForm:167, :183).
23. **Miscased directive**: `"use Client"` at `TaskCountForEmps/page.js:1`. It works today only because the file is imported from a client page.
24. **`Collapse.Panel` children API** (ShowEvent:32, ShowNotice:40) and `Divider orientation` (ShowEvent:36-44, ShowNotice:46-55) are deprecated or changed in later antd. This is moot if antd is removed.
25. **Error objects passed as toast content**: `message.error(err)` appears at about 25 page sites (Appendix A item 11, Appendix B item 12), and errors are shown with `message.success` in about 12 component sites. A rebuilt toast layer must render `error.response?.data?.message`.
26. **`SetLoading(true)` dispatched after data arrives**, in about 15 files. `/payslip-requests` (admin path, line 55) never resets the flag, so the full-screen overlay can stick on the next route.
27. **Undefined identifiers / latent crashes** (would surface under stricter tooling or TypeScript): `rowSelection` (tasks/admin:592), `alltasks` (sales-tasks:64), `includeStatusSlugs` (StatusComponent:61), `handleCloudinaryUpload` (UserEditForm:283, FirebaseUploadsForm:79/124), `setSelectedRowKeys` (TaskBulkAssigForm:50), `flase` (AttendanceRegister:277), `getAllClients` (clients:74/290, employee-letters:62), and undeclared identifiers in create mode (taskFormEmployee:1259/1274/1289/1547).
28. **Credentials and config in the client**: a Cloudinary cloud name and unsigned preset (allusers:21-22; EventFormAdmin:30-31; NoticeFormAdmin:30-31; TaskFormSales:30-31; OLD_taskForm:26-27; constants also in taskForm:40-41, taskFormEmployee:39-40, TaskFormAdmin:30-31); the Firebase web config (`src/utils/firebaseConfig.js:32-40`). Firebase web keys are public by design. The Cloudinary unsigned preset allows anonymous uploads. Passwords are `console.log`ged at UserForm:150 and UserEditForm:210.


---

## 10. Texts: user content to carry over byte-for-byte (ICPR)

All UI strings are user content: menu labels (`LayoutProvider.jsx:98-205`, several with trailing spaces such as `'All Events '`, `'All Notices '`, `'States '`, `'All payslips '`), table column titles, button labels, Modal titles (e.g. `"Update  Department"` with a double space), Popconfirm texts, toasts, placeholders, and the hard-coded option lists. The option lists are task statuses (41 admin, 33 employee), CTC bands, "sourced from" values, titles and user types, and some of their values contain U+00A0 or leading or trailing spaces. Appendix B Appendix A and Appendix D §1.8 hold byte-exact, script-extracted copies of these lists. Several typos are content and must not be fixed silently, for example `"EndD ate"`, `" Approved By"`, `"Baisc Salary"`, `"AAdhar Number"`, `"notices List Refreshed"`, `ViewIntershipLetter`, and GSTIN `33AACCW5651JIZ7`.

Where the document template copy lives (sha256-verified quotes in Appendices F and G):

| Document | File | Lines | Interpolated data |
|---|---|---|---|
| Payslip (live) | `src/components/PayslipViewForm.js` | 103-251: header 107-117 (company name 112), CIN/GSTIN/period 118-131, employee and account blocks 132-151, earnings/deductions table 152-203, totals 204-228, footer contact line 230-234, buttons 238-251 | record `user.*`, bank, ESI/PF numbers, earnings and deductions, `payslipDateAndTime` |
| Payslip from a request (live, duplicate copy) | `src/components/PayslipRequestViewForm.js` | 103-251 (same text, fed from `viewRecord.payslip`) | same |
| Internship joining letter | `src/components/ViewInternshipLetter/page.js` | letterhead 56-78; date 117-127; body 146-173 ("SUB: INTERNSHIP OFFER OF APPOINTMENT"); signature 306-322; contact bar 326-412; note 469-474 | `user.titles/firstName/lastName`, `registerNumber`, `department.name`, `workingFor`, `user.joinedDate`, `totalSalary`, `createdAt`, `signedBy` |
| Internship completion letter | same file | body 189-210 ("SUB: INTERNSHIP COMPLETION LETTER") | plus `institutionName`, `completionDate` |
| Offer letter + Annexure-1 (compensation) | `src/components/EmployeeOfferLetterView.js` | header 170-185; info 186-215; body 219-262; annexure 274-339 (one TAB after "Total Earnings" at :337); sign-off 347-365; contact 366-370 | `user.userCode/firstName/lastName/designation/workingShift/workLocation/joinedDate`, salary components, `totalSalary`, `signedBy` |
| Relieving letter | `src/components/EmployeeRelievingLetterView.js` | header 157-172; info 173-196; body 200-207; sign-off 213-231; contact 232-236 | `user.userCode/titles/firstName/lastName/designation/joinedDate`, `relievedDate`, `signedBy` |
| Experience letter | — | **none exists** | — |
| Dead templates (do not port unless asked) | InternshipViewForm.js 180-210; EmployeeLetterViewForm.js 217-268, 278-358; Old_PayslipViewForm.js / Old_InterViewForm.js / Old_RelievingLetterViewForm.js 84-287; payslipTemplate.js and ViewPayslip/page.js (vendor demos) | | |

Shared contact and footer copy (phone, email, website, address) appears in each viewer's footer. The `tel:` href does not match the displayed number (`ViewInternshipLetter/page.js:368` vs `:369`).

## 11. Decisions to escalate before the rebuild (do not silently "fix")

1. **Copy and data bugs that change printed documents**:
   - The payslip renders ESI as `₹2{…}` (`PayslipViewForm.js:187`).
   - The "Total Amount Paid" and "Total Earnings" labels are swapped against their values (L213/L222).
   - The GSTIN `33AACCW5651JIZ7` has a likely typo (L120).
   - The live payslip has no employee name and no amount-in-words.
   - The offer and relieving letters print the first name twice (`EmployeeOfferLetterView.js:192`; `EmployeeRelievingLetterView.js:227`).
   - The relieving letter has a literal `(Designation)` (`:228`) and the hard-coded "Windzard Ecommerce Private Limited" (`:203`).
   - The joining letter likely prints `Rs.NaN/-`.
   - Titles render as `mr.John`.
2. **Behaviour parity choices**:
   - Cancel reloads the whole page (38 live sites).
   - "Add" after "Edit" updates the previous record (about 14 pages).
   - Debug `Selected option: {id}` text is rendered.
   - Native `required` on Relieved Date blocks Offer letters.
   - "View All Events" links to `/notices`.
   - Export CSV is header-only.
   - The internship Print button does nothing.
   - The PDF filenames are broken.
3. **Broken or dead routes and features**:
   - `/tasks/admin` crashes on render.
   - `/tasks/Search` doubles as a route.
   - `/firebaseuploads` is an orphan events clone.
   - The CSV/XLSX task update calls a non-existent endpoint and is not wired to the UI.
   - Decide whether to drop or rebuild each.
4. **Data-loss bugs on edit**:
   - The user photo is wiped (`UserEditForm.js:228-242`).
   - Attachments are replaced with the new pick, or `[]`, for events, notices, sales tasks and the employee task form.
   - Event audiences are cleared.
   - A leave-request update stamps the approver with the current user.
   - The sales-task edit never persists (`id` vs `_id`).
   - Employee task edits reassign the task to the current user.
5. **Security and authz**: there is no route-level role guard on the client and middleware covers only 3 paths. Decide whether the rebuild adds admin route guards. That is a behaviour change, but almost certainly intended.
6. **Validation**: FFR requires one rule per field across the input filter, client schema and server schema. Today there is effectively none. Adding rules is new behaviour, so agree the per-field KIND table (Appendices C–G) with the owner.
7. **No experience-letter template exists**: confirm scope.
8. **PDF fidelity target**: reproduce today's screenshot output, or define a fixed A4 layout with identical copy.

---

## Appendix 0. Dependency versions (package-lock.json)


| Package | Locked | Notes |
|---|---|---|
| next | 14.0.2 | App Router only (no `src/pages`). `next.config.js` is empty. |
| react / react-dom | 18.2.0 | |
| antd | 5.11.1 | uses dayjs 1.11.10 + rc-picker 3.14.6 internally |
| @ant-design/icons | 5.2.6 | **NOT in package.json** — only present transitively via antd. Removing antd removes the icons too. |
| @reduxjs/toolkit / react-redux | 1.9.5 / 8.1.2 | |
| @tanstack/react-query (+devtools) | 5.56.2 / 5.58.0 | devtools imported but render commented out |
| axios | 1.5.0 | 199 call sites outside comments (178 in live files), no instance/interceptors, no shared API client |
| moment | 2.29.4 | imported in 16 files; 43 direct `moment(` calls outside comments, plus the shared formatters in `src/utils/helpers.js` and `src/helpers/dateAndTimeFormatting.js` |
| jspdf / html2canvas / num-words | 2.5.1 / 1.4.1 / 1.2.3 | PDF export |
| firebase | 10.7.1 | client SDK (Storage uploads via `src/helpers/fileUploadHandling.js`, path `products/<file.name>`), web config hard-coded in `src/utils/firebaseConfig.js:32-40` and root `firebaseConfig.js` |
| tailwindcss | 3.3.3 | `tailwind.config.js` = create-next-app default (only gradient bg extensions); no `darkMode` key → default `media` |
| typescript | 5.2.2 (dev) | but the codebase is 100% JS (`jsconfig.json` alias `@/* -> ./src/*`) |

Deployment hint: `ecosystem.config.js` runs `npm start` under pm2 as `hrms.windzardtechnologies.in` on PORT 3003.


---

## Appendix A. Pages A: 14 routes (/, login, register, allusers, attendance, cities, clients, departments, designations, employee-letters, events, experiences, firebaseuploads, holidays)

_Source: per-file reader report, included verbatim (headings demoted two levels)._

### Frontend inventory — Pages A (14 route files)

Project: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms`
Method: read every line of each file in full (read-only; no install, no build, no run). Line numbers refer to the original files.
Strings shown in `code` or "quotes" are copied **verbatim** (typos, stray spaces and odd quotes kept on purpose — ICPR). All 14 files use **CRLF** line endings.

Cross-cutting facts that apply to every page below (checked in supporting files):

| Fact | Evidence |
|---|---|
| Field validation helper `antdFieldValidation` = `[{ required: true, message: "Required" }]` (only `required`) | `src/helpers/validationHelpers.js` |
| `getDateFormat(date)` = `moment(date).format("DD - MMMM - YYYY, h:mm A")`. **`moment(undefined)` returns the current time**, so an empty date shows *today's date/time* instead of a blank | `src/helpers/dateAndTimeFormatting.js` |
| `Loader` (`components/Loader.js`) and `Loaders` (`components/Loaders.js`) are identical markup: `<div className="loader-parent"><div className="loader"></div></div>` (CSS in `src/stylesheets/loader.css`) | both files |
| `LayoutProvider` reads `state.loaders.loading` but **does not render** a Loader. Each page has to render `{loading&&<Loader/>}` itself; holidays and employee-letters do not | `LayoutProvider.jsx:37` |
| `LayoutProvider` only renders page children once `currentUser` is set (non-login routes), so `currentUser` is always defined when these pages mount | `LayoutProvider.jsx:231-262` |
| Menu gating only: `items={isAdmin ? admin_items : employee_items}`. Every route in this batch except `/` appears **only** in `admin_items`. `/firebaseuploads` is in **no** menu | `LayoutProvider.jsx:207,255` |
| Middleware matcher is only `["/login","/register","/"]`. **No page in this batch has a page-level role guard**, so an employee who types `/allusers`, `/attendance` etc. gets the full admin UI (create/edit/delete). Any authz is API-side only | `src/middleware.js` |
| Icons are Remix Icon font classes (`ri-pencil-line`, `ri-delete-bin-line`, `ri-external-link-line`) put on antd `Button` `className`, loaded from CDN `remixicon@3.2.0` | `LayoutProvider.jsx:213` |
| TanStack `QueryClientProvider` is mounted inside LayoutProvider (`TanstackProvider`) | `LayoutProvider.jsx:218` |
| Response envelope used everywhere: list = `response.data.data`, toast = `response.data.message` | all pages |
| No `Table` in this batch sets `rowKey`. Records carry `_id`, not `key`, so antd logs a "unique key" warning on every table | all tables |
| `.table-container` wrapper class has no CSS rule anywhere in `src/**/*.css` (it does nothing visually) | grep |

---

#### 1. `src/app/page.js` — Home dashboard

1. **Route** `/` · `"use client"` (line 1) → client · default export `Home` (line 17).
2. **Components rendered**: `Loader` (`components/Loader`, line 136, when `loading`), `AttendanceRegister` (139, no props), `AllAttendanceByUser` (144, no props), `TaskCountForEmps` (`components/TaskCountForEmps/page`, 155, no props), `ShowNotice` (161, prop `allNotices`), `ShowEvents` (default export `ShowEvent` from `components/ShowEvent`, aliased as `ShowEvents`, line 167, prop `allEvents`). Imported but only used in a commented block: `TasksStatusCount` (line 6; JSX commented 148-152). `ShowCurrentUserAttendances` import commented (line 8).
3. **Who sees it**: everyone who is logged in (both employee and admin menus have Home).
   - `isAdmin = currentUser?.userType==="employer"` (line 27).
   - Role branch inside `getAllAttendance` (lines 97-124): admin → `GET /api/attendance/`; employee → `GET /api/attendance/${currentUser._id}`.
   - The `TasksStatusCount` widget, which was admin-only, is commented out (148-152). **The rendered UI is the same for both roles**; the only role difference is which attendance endpoint is called, and its result is never shown (see Quirks).
4. **Data fetching** (all axios inside a single `useEffect(..., [])`, lines 30-131):
   | # | Method + endpoint | Mechanism | Lines | Result |
   |---|---|---|---|---|
   | 1 | `GET /api/events` | axios `.then/.catch/.finally` in useEffect | 33-50 | `setAllEvents(response.data.data.slice(0, 5))` (first 5 only) |
   | 2 | `GET /api/notices` | same | 54-71 | `setAllNotices(response.data.data)` |
   | 3a | `GET /api/attendance/` (admin; trailing slash → Next 308 to `/api/attendance`) | same | 99-111 | `setAllAttendance(...)` |
   | 3b | `GET /api/attendance/${currentUser._id}` (employee; the server route `[attendanceId]` treats the param as a **user id**, current month only) | same | 112-123 | `setAllAttendance(...)` |
   Commented-out: `GET /api/tasks` (75-92).
   Loading: `SetLoading(true)` before events (34) and notices (55); `SetLoading(false)` in catch and finally. Attendance calls do not touch the loader.
5. **Actions**: none on the page itself (children components hold their own actions).
6. **antd**: no antd JSX. `message.info` ×4 (39, 60, 104, 116), `message.error` ×4 (44, 65, 109, 121). No table.
7. **Forms/fields**: none in this file.
8. **Upgrade hazards**:
   - antd static `message` with no `<App>` context (39-121). In React 19 antd v5 static methods need the patch, and in the rebuild every call becomes a toast.
   - The `components/TasksStatusCount/page.js` and `components/TaskCountForEmps/page.js` file names copy the App Router convention but sit under `src/components`, so they are not routes. Rename them in the rebuild to avoid confusion.
   - No `useSearchParams`/`params`/moment/window use in this file.
9. **Quirks**:
   - `allAttendance` is fetched (role-branched) but **never rendered or passed down** (state at 24 is only written). The only visible effect is the toast `message.info(response.data.message)` (104/116).
   - `message.error(err)` at 109 and 121 passes an Axios **Error object** as message content. antd treats a non-`{content}` object as a React node, which most likely triggers "Objects are not valid as a React child" inside antd's message root.
   - Each Home mount fires **3 info toasts** (events, notices, attendance).
   - `useEffect` deps `[]` with `isAdmin`/`currentUser` read inside a closure. Safe today only because LayoutProvider waits for `currentUser`.
10. **UI strings (verbatim)**: heading `<h4>Welcome {currentUser?.firstName} {currentUser?.lastName}</h4>` (138); toasts `"Events List Refreshed"` (39), `"notices List Refreshed"` (60, lower-case n).

---

#### 2. `src/app/login/page.js` — Login

1. **Route** `/login` · `"use client"` (1) → client · default export `Login` (function at 13, `export default Login` at 168).
2. **Components**: antd `Form` + `Form.Item`. `next/image` `Image` (92, `src="/assets/windzardtech.png" width={150} height={150}`, **no `alt`**). `Loader` is imported (10) but used only in commented code. `Link` is imported (5) and unused (the Register link is commented out at 149-158). Imported and unused: `Button`, `Input` (3). Native `<label>`, `<input>`, `<button>`.
   Layout: full-screen split. The left 2/3 panel has background image `url('/assets/images/bg/windz (4).webp')` (72; the file exists and its name contains a space and parentheses), hidden below `lg`. The right panel holds the form. Tailwind `dark:` classes are present (`darkMode` defaults to media, so they follow the OS theme).
3. **Who sees it**: public. Middleware redirects to `/` if a `token` cookie exists. LayoutProvider renders `/login` without the shell.
4. **Data fetching**: `POST /api/users/login` with body `values` = `{ email, password }` (21). axios inside `onFinish` (17-30), plain try/catch/finally. On success: `message.success(response.data.message)` then `router.push("/")` (`next/navigation`, 7).
5. **Actions**: submit (native `<button>` with no `type`, which defaults to submit inside the antd `<form>`) at 144-146.
6. **antd**: `Form` ×1 (102, `layout="vertical"`), `Form.Item` ×2 (110, 133; no `label` prop because the labels are native `<label>` elements outside), `message.success` ×1 (22), `message.error` ×1 (25). No table.
7. **Fields**:

| Form | Label (verbatim) | name | Input component | Validation today | KIND | Red flag |
|---|---|---|---|---|---|---|
| Login | `Email Address` (native `<label htmlFor="email">`, 104-109) | `email` | native `<input type="email" id="email" placeholder="example@example.com">` (111-117) | `antdFieldValidation` → `required`, message `"Required"`. The antd `<form>` has no `noValidate`, so the browser's own `type=email` check probably also runs on submit (verify) | email | Native `<input>` outside a shared library. No `maxLength` cap. No trim/lower-case at submit. No shared rule module |
| Login | `Password` (native `<label htmlFor="password">`, 124-129; the input has no explicit `id`, and the label link relies on antd `Form.Item` injecting `id="password"` into its child) | `password` | native `<input type="password" name="password" placeholder="Your Password">` (134-140) | `required` only | password | Native `<input>`. No cap. The label/id link is implicit, so the rebuild must set `id` explicitly |

8. **Upgrade hazards**:
   - `next/image` without `alt` (92).
   - Tailwind v3 utilities that are removed or renamed in v4: `bg-opacity-40` (76), `focus:ring-opacity-40` (116, 139), `focus:ring-opacity-50` (144). Bare `focus:ring` (3px in v3, 1px in v4). `focus:outline-none` (v4 renamed the old behaviour to `outline-hidden`). `transform` (no-op in v4). `placeholder-gray-400` / `dark:placeholder-gray-600` (verify against v4).
   - antd static `message` (22, 25).
9. **Quirks**:
   - `message.error(error.response.data.message || error.message)` (25). On a network error `error.response` is `undefined`, which throws a TypeError inside `catch`; no toast appears and the rejection is unhandled. Same in register.
   - `spinner` state (16, 19, 27) is set but never rendered. Redux `loading` is dispatched (20, 28), but neither this page nor LayoutProvider renders the Loader on `/login`, so **there is no visible loading state**.
   - There is no link to `/register` (commented out).
10. **UI strings (verbatim)**: `Welcome to Windzard Technologies Private Limited` (79). Tagline `"The Art of Software Development”` (82; opens with a straight `"` and closes with a curly `”` U+201D). `ERP` (98). `Email Address`. `Password`. Placeholders `example@example.com`, `Your Password`. Button `Sign in` (145).

---

#### 3. `src/app/register/page.js` — Register

1. **Route** `/register` · `"use client"` (1) → client · default export `Register` (11 / 64).
2. **Components**: antd `Form`, `Form.Item`, `Input.Password`, `Button`. `next/link` `Link` (56). Native inputs. CSS classes `w-450 card p-5 card` (29, where `card` appears twice) and `divider` (33) come from `src/stylesheets/commonClasses.css`.
3. **Who sees it**: public (middleware matches `/register`; it redirects to `/` if a token exists). Not linked from Login, so it is reachable only by typing the URL.
4. **Data fetching**: `POST /api/users/register` with body `{ name, email, password }` (17). axios in `onFinish` try/catch/finally with `SetLoading` (16, 23). Success → `message.success(response.data.message)`, `router.push("/login")`.
5. **Actions**: submit (`Button type="primary" block htmlType="submit" style={{ color :"white", background:"#213555" }}`, 52).
6. **antd**: `Form` ×1 (30, vertical), `Form.Item` ×3 (36, 40, 44), `Input.Password` ×1 (49), `Button` ×1 (52), `message.success` ×1 (18), `message.error` ×1 (21).
7. **Fields**:

| Form | Label (verbatim) | name | Input component | Validation today | KIND | Red flag |
|---|---|---|---|---|---|---|
| Register | `Name` | `name` | native `<input type="text" style={{ color :"black", background:"#e8f0fe" }}>` (37) | `required` ("Required") | name | Native input, inline style, no cap, no trim/collapse, no character rule |
| Register | `Email` | `email` | native `<input type="email">` (41) | `required` (plus the browser's type=email check) | email | Native input, no cap, no trim/lower-case |
| Register | `Password` | `password` | antd `Input.Password type="password"` (49) | `required` only | password | No min length or cap. The `type="password"` prop is redundant |

8. **Upgrade hazards**: antd static `message`. Nothing else.
9. **Quirks**: the same `error.response.data` crash on network errors as login (21). Redux loader is dispatched but nothing renders it on `/register`. The heading reads `Test- Register`, a test-looking label that the rebuild must keep verbatim.
10. **UI strings (verbatim)**: `Test- Register` (31, `<h1 className="text-xl uppercase">`, rendered upper-case by CSS). Labels `Name`, `Email`, `Password`. Button `Register`. Link `Already have an account? Login`.

---

#### 4. `src/app/allusers/page.js` — Users list

1. **Route** `/allusers` · `"use client"` (1) → client · default export `AllUsers` (15).
2. **Components**: `Loader` (`components/Loader`, 277), `UserForm` (named export, 302-307; props `showUserForm`, `setShowUserForm`, `reloadData={()=> getAllUsers()}`, `allUsers`), `UserEditForm` (named, 309-315; props `showUserEditForm`, `setShowUserEditForm`, `reloadData`, `userRecord`, `allUsers`).
3. **Who sees it**: no role check in the page. Menu shows it to admin only (LayoutProvider). Employees can still reach it by URL.
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/users/allusers` | axios try/catch/finally in `getAllUsers`, called from `useEffect(..., [])` (46-48) | 29-43 |
   | `DELETE /api/users/${userId}` | axios in `handleDelete` then `getAllUsers()` | 53-67 |
5. **Actions**: Add (`Add User`, 279-285 → `setShowUserForm(true)`). Edit (pencil, 238-245 → `setUserRecord(record); setShowUserEditForm(true)`). Delete (Popconfirm 256-265 → `handleDelete(record._id)`). A view button is commented out (246-254).
6. **antd**: `Table` ×1 (290), `Button` ×3 (238, 262, 279), `Popconfirm` ×1 (256), `Badge` ×1 (177), `message.info` ×1 (35), `message.error` ×2 (39, 62), `message.success` ×1 (58). Imported and unused: `Tag`, `Avatar`.
   **Table**: `pagination={false}`, `bordered`, `scroll={{ y: 1200 }}`, no rowKey, no expandable, no search, no sorter/filters.
   **Columns (titles verbatim)**:
   | Title | dataIndex | width | render / notes |
   |---|---|---|---|
   | `S.No` | — | 80 | `index + 1` |
   | `User Code` | `userCode` | 120 | — |
   | `User` | `firstName` | — | `` `${record.firstName} ${record.lastName}` ``. `onFilter` refers to `record.candidateName` but there are no `filters`, so it is dead code |
   | `Phone` | `mobileNumber` | — | — |
   | `Email` | `email` (key `candidateEmail`) | 160 | `text \|\| '-'` |
   | `Department` | `["department","name"]` | 120 | `text \|\| '-'` |
   | `User Type` | `userType` | 120 | `text \|\| '-'` |
   | `Joined Date` | `joinedDate` | 160 | **local** `getDateFormat` (70-79, native `Date`, output `YYYY-MM-DD`, which shadows the imported moment helper). Falsy → `"-"` |
   | `" Status"` (leading space) | `activeStatus` | `"120px"` | `Badge status={'active'?'success':'error'}`, text `'Active'`/`'Inactive'`, inline colours `#52c41a`/`red` and backgrounds `#f6ffed`/`#fff1f0`. Any value other than `'active'` shows `Inactive`. Falsy → `'-'` |
   | `Action` | — | — | `fixed: 'right'`. Edit and delete buttons |
7. **Fields**: none on the page itself (the forms live in UserForm/UserEditForm).
8. **Upgrade hazards**: `useRouter, useParams` imported from `next/navigation` and unused (5). Moment helper imported (6) but shadowed. antd static `message`. Hard-coded Cloudinary constants `CLOUD_NAME = 'dwhhx2vhc'` and `UPLOAD_PRESET = 'test-cloudinary-uploads'` (21-22) and unused `files` state (20). Do not carry these client-side constants over blindly.
9. **Quirks**: `message.error(error)` passes the Error object (39). Two different date formatters exist for "Joined Date" across the app (this page shows `YYYY-MM-DD`, employee-letters shows `DD - MMMM - YYYY, h:mm A`). `Add User` and Edit open two separate modals.
10. **UI strings**: button `Add User`. Toast `"Users List Refreshed"`. Popconfirm `"Are you sure you want to delete this record?"` / `Yes` / `No`.

---

#### 5. `src/app/attendance/page.js` — All attendance (admin)

1. **Route** `/attendance` · `"use client"` (1) → client · default export `Attendance` (13).
2. **Components**: `Loader` (567), `AttendanceForm` (default export, 710-715; props `showForm`, `setShowForm`, `attendanceRecord`, `reloadData={()=>getAllAttendance()}`).
3. **Who sees it**: `isAdmin` is computed at 556 but used only in the commented-out "Add Record" button (570-574). **No role differences.** The menu offers it to admins only.
4. **Data fetching** (both run in `useEffect(..., [])`, 68-74):
   | Method + endpoint | Mechanism | Lines | Use |
   |---|---|---|---|
   | `GET /api/attendance` | axios `.then/.catch/.finally` | 48-65 | table rows |
   | `GET /api/users` | same | 29-46 | options for the email and user-code AutoCompletes and header filters |
   | `DELETE /api/attendance/${attendanceId}` | axios `.then/.catch` inside try/catch, **no loader** | 78-97 | then `setShowForm(false)` and `getAllAttendance()` |
5. **Actions**: Edit (pencil 533-537 → `setAttendanceRecord(record); setShowForm(true)`). Delete (Popconfirm 538-548). Search: three AutoCompletes (Month, Email, User Code). Reset (688). Column header filters (Month, User Code, User, Status) are wired through `Table onChange` (100-127). No Add (commented), export or print.
6. **antd**: `Table` ×1 (695), `Button` ×3 (533, 544, 688), `Popconfirm` ×1 (538), `Row` ×1 (579), `Col` ×4 (581, 617, 650, 686, each `span={6}`), `AutoComplete` ×3 (584, 619, 659), `message.info` ×2 (34, 53), `message.error` ×4 (40, 59, 89, 93), `message.success` ×1 (83). Imported and unused: `Divider`, `Input`.
   **Table props**: `pagination={false}`, `onChange={onChange}`, `bordered`, `size="small"`, `align="left"` (not a Table prop, ignored), `scroll={{ y: 1200 }}`, `loading={Loader}` (a component function, see Quirks). No rowKey.
   **Columns (titles verbatim)**. All time renders guard with `moment(text, moment.ISO_8601, true).isValid() ? … : '-'`.
   | Title | dataIndex | Features |
   |---|---|---|
   | `S.No` | — | `index+1`, width 80, `fixed: "left"` |
   | `Date` | `date` | render `DD-MM-YYYY`. `filteredValue: [searchText]`. `onFilter` = ISO string includes value **or** `MMMM-YYYY` includes value **or** `String(record.email)` includes value. `defaultSortOrder: 'descend'`. moment-based sorter |
   | `Month` | `date` (duplicate key `date`) | render `MMMM-YYYY`. `defaultSortOrder: 'descend'`. `sorter: (a,b)=>a.date - b.date` (string minus string → NaN, so no effective sort). `filters` = one entry **per attendance row** (text `MMMM-YYYY`, value = full ISO date, not deduplicated). `filterSearch: true`, `filterMultiple: false`. `onFilter: record.date.startsWith(value)`. `filteredValue: [searchText]`, shared with Date and the Month search box |
   | `User Code` | `["user","userCode"]` | `filters` from `/api/users` userCodes, `filterSearch`, single-select. `onFilter: record.user?.userCode.startsWith(value)` (case-sensitive). `filteredValue: [userCode]`. sorter `localeCompare` |
   | `User` | `["user","email"]` | `filters` from users' emails, `filterSearch`, single-select. `onFilter: startsWith`. `filteredValue: [searchEmail]`. sorter `localeCompare` |
   | `OfficeIn` | `officeIn` | `hh:mm:ss A` |
   | `Lunch In` | `lunchIn` | `hh:mm:ss A` |
   | `Lunch Out` | `lunchOut` | `hh:mm:ss A`, width 150 |
   | `Break In` | `breakIn` (key `industry`) | `hh:mm:ss A` |
   | `Break Out` | `breakOut` | `hh:mm:ss A` |
   | `OfficeOut` | `officeOut` | `hh:mm:ss A` |
   | `Work Hours` | `totalWorkingHours` | raw |
   | `IP Address` | `ipAddress` | raw |
   | `Status` | `status` | `filters` `[{text:'Present',value:'Present'},{text:'Absent',value:'absent'}]`, `filterMultiple:false`, `filterSearch:true`. `onFilter: record.status.startsWith(value)`. `filteredValue: [searchStatus]` |
   | `Action` | — | `fixed: "right"`, width 150. Edit and delete |
   A ~240-line commented duplicate of the columns array sits at 130-368.
7. **Fields (filter bar + header filters)**:

| Form | Label (verbatim) | name / state | Input component | Validation today | KIND | Red flag |
|---|---|---|---|---|---|---|
| Filter bar | `Search by Month: ` (582) | `searchText` | antd `AutoComplete` (584-613), width 350px, placeholder `Ente your Month here`. Options = `moment(data.date).format("MMMM-YYYY")` per row. `filterOption` = case-insensitive `indexOf` | none | month | Free text, no cap/trim. Options not deduplicated (one per attendance row, index keys). The same value drives the Date **and** Month column filters. Matches the raw ISO string and a non-existent `record.email` field |
| Filter bar | `Search by Email: ` (618) | `searchEmail` | antd `AutoComplete` (619-647), placeholder `Enter email to filter`, options = users' emails | none | email | `onSearch` is a no-op `console.log`. The filter is case-sensitive `startsWith`. No trim/lower-case. No cap |
| Filter bar | `Search by User Code: ` (651) | `userCode` | antd `AutoComplete` (659-683), placeholder `Enter your User Code here`, options = users' userCodes | none | code | Case-sensitive `startsWith`. No trim/upper-case. No cap. Crash risk (see Quirks) |
| Table header | `Month` column filter | `filters.date` → `searchText` | antd Table filter dropdown with `filterSearch` | none | select | Option value is the full ISO date (equal to one row), not a month. Duplicate options |
| Table header | `User Code` column filter | `filters.userCode` → `userCode` | antd filter dropdown | none | select | — |
| Table header | `User` column filter | `filters.email` → `searchEmail` | antd filter dropdown | none | select | — |
| Table header | `Status` column filter | `filters.status` → `searchStatus` | antd filter dropdown (`Present` / `Absent`) | none | select | Values `'Present'` vs `'absent'` differ in case. `Reset` does not clear `searchStatus` |

   The `Reset` button (688) clears `searchText`, `searchEmail` and `userCode` only (559-563).
8. **Upgrade hazards**: `moment` imported directly (5) and used about 20 times (386-470, 601). `Table loading={Loader}` (706). antd static `message`. antd `AutoComplete` and the Table header-filter UI must be rebuilt by hand.
9. **Quirks** (a faithful rebuild must decide whether to keep these):
   - `filteredValue: ['']` is always present. `onFilter` runs with `''` on every row, so any row with `user` present but `userCode` or `email` undefined throws in `startsWith`, as does a row with `status` undefined. Rows whose `user` is null are **silently hidden** (`undefined` is falsy).
   - The Date column's `onFilter` checks `String(record.email)`, which is always `"undefined"`. Typing e.g. `und` matches every row.
   - `loading={Loader}` passes a function. antd only honours boolean or object values, so the table never shows a spinner.
   - `message.error(err)` passes Error objects (40, 59).
   - Delete shows a hard-coded `'Record deleted Successfully'` (not the server message) and sets no loader.
   - `attendanceRecord` initial state is `false`, not `undefined` (16).
10. **UI strings (verbatim)**: labels `Search by Month: `, `Search by Email: `, `Search by User Code: ` (each has a trailing space). Placeholders `Ente your Month here` (typo kept), `Enter email to filter`, `Enter your User Code here`. Button `Reset`. Toasts `"Users List Refreshed"`, `"Attendance List Refreshed"`, `'Record deleted Successfully'`.

---

#### 6. `src/app/cities/page.js` — Cities

1. **Route** `/cities` · `"use client"` → client · default export `City` (14 / 170).
2. **Components**: `Loader` from **`components/Loaders`** (11, rendered at 128). `CityForm` (named, 153-158; props `showForm`, `setShowForm`, `reloadData`). `CityEditForm` (named, 159-165; props `showEditForm`, `setShowEditForm`, `reloadData`, `cityRecord`). Add and Edit use **separate** components.
3. **Who sees it**: no role check. Admin menu only.
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/cities` | axios `.then/.catch` in `useEffect(..., [])` (46-51). `SetLoading(true)` before. `false` in both `then` and `catch` (no finally) | 23-40 |
   | `DELETE /api/cities/${cityId}` | `await axios.delete().then(...)` inside try/catch. No loader | 55-71 |
5. **Actions**: `Add City` (130-136), Edit (102-108 → `CityEditForm`), Delete (Popconfirm 110-119).
6. **antd**: `Table` ×1 (141), `Button` ×3 (102, 116, 130), `Popconfirm` ×1 (110), `message.info` ×1 (30), `message.error` ×2 (36, 67), `message.success` ×1 (60).
   **Table**: `pagination={false}`, `scroll={{y:1200}}`, not bordered, no rowKey or sort.
   **Columns**: `S.No` (index+1). `State Name` (`['state','name']`, key `name`). `City Name` (`name`, key `name`, a **duplicate key**). `Action` (`fixed:'right'`, width 150).
7. **Fields**: none on the page.
8. **Upgrade hazards**: `useRouter, useParams` imported and unused (8). antd static `message`.
9. **Quirks**: `console.log('All cities', allCities)` logs stale state (28). `message.error(err)` passes an object (36). Delete calls `setShowForm(false)` on the Add modal for no reason (61).
10. **UI strings**: `Add City`. `"Cities List Refreshed"`. Popconfirm `"Are you sure you want to delete this record?"` / `Yes` / `No`.

---

#### 7. `src/app/clients/page.js` — Clients (the only TanStack Query page in this batch)

1. **Route** `/clients` · `"use client"` → client · default export `Clients` (13).
2. **Components**: `Loader` from `components/Loaders` (8, rendered at 244). `ClientForm` (default export, 287-292; props `showForm`, `setShowForm`, `reloadData={()=>getAllClients()}`, `clientRecord`). One form serves both Add and Edit.
3. **Who sees it**: no role check. Admin menu only.
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/clients` | **`useQuery({ queryKey: ["allClients"], queryFn: () => axios.get('/api/clients') })`**. Rows are `data?.data?.data` | 24-33 |
   | `DELETE /api/clients/${recordId}` | axios `.then/.catch/.finally` inside try/catch (not `useMutation`). No `invalidateQueries` | 65-94 |
   `useQueryClient` is imported (10) and never used. `isLoading`, `isError` and `error` are destructured (24) but never rendered. A commented-out axios version sits at 42-62.
5. **Actions**: `Add Client` (246-252 → `setShowForm(true)`; does not reset `clientRecord`). Edit (214-223 → `setClientRecord(record); setShowForm(true)`). Delete (Popconfirm 225-234). Search (`Input.Search`, 254-265).
6. **antd**: `Table` ×1 (272, rendered only when `data` is truthy), `Button` ×3 (214, 231, 246), `Popconfirm` ×1 (225), `Input.Search` ×1 (254), `message.success` ×1 (73), `message.error` ×1 (80).
   **Table**: `pagination={{ pageSize:25 }}`, `scroll={{ y:1200 }}`, no rowKey, not bordered.
   **Columns**:
   | Title | dataIndex (key) | Features |
   |---|---|---|
   | `S.No` | — | `index+1` (the index is **per page**, so it restarts at 1 on page 2) |
   | `Company Name` | `clientName` (`clientName`) | `filteredValue:[searchText]`. `onFilter` = clientName **or** clientIndustry includes value (case-insensitive). `defaultSortOrder:'descend'`. sorter `a.clientName.localeCompare(b.clientName)` |
   | `Industry` | `clientIndustry` | sorter `clientIndustry.localeCompare` |
   | `Email` | `email` (key `clientName`, duplicate) | same filter and same **clientName** sorter, `defaultSortOrder:'descend'` |
   | `Mobile` | `mobile` (key `clientName`, duplicate) | same filter, clientName sorter, `defaultSortOrder:'descend'` |
   | `Address` | `address1` | same filter, clientName sorter, `defaultSortOrder:'descend'` |
   | `Location` | `['city','name']` (key `name`) | same filter, clientName sorter, `defaultSortOrder:'descend'` |
   | `Action` | — | `fixed:'right'`, width 150 |
   Effective behaviour: initial sort is clientName descending (Z→A). Clicking sort on Email, Mobile, Address or Location still sorts by **company name**. The search filters on company name and industry only.
7. **Fields**:

| Form | Label | name / state | Input component | Validation today | KIND | Red flag |
|---|---|---|---|---|---|---|
| Search | (no label) | `searchText` | antd `Input.Search` (254), placeholder `Ente your text here`. `onSearch` and `onChange` both set `searchText` | none | free text | No cap or trim. It sits above all columns but matches only clientName/clientIndustry |

8. **Upgrade hazards**: `import { Cagliostro } from 'next/font/google'` unused (9; drop it). antd static `message`. TanStack v5 is already in use, so keep the queryKey `["allClients"]` for parity.
9. **Quirks (important)**:
   - **`getAllClients` is not defined** (only in commented code). After a successful delete the `.then` shows `message.success(...)`, then `getAllClients()` throws a ReferenceError. The `.catch` receives it and calls `message.error(err)` with the Error object. **The table does not refresh** because the query is never invalidated.
   - `reloadData={()=>getAllClients()}` is passed to `ClientForm`, which calls `reloadData()` (ClientForm.js:44, 65), so it throws the same ReferenceError after create or edit. `ClientForm`'s Cancel button calls `window.location.reload()` (ClientForm.js:18-19, 276).
   - `dispatch(SetLoading(true))` is called *after* the delete response (71).
   - `console.log("userRecord", clientRecord)` logs stale state (219).
   - `Add Client` keeps the last edited `clientRecord`, so after an edit the Add button opens prefilled.
   - No loading or error UI for the query. The table is simply absent until data arrives.
10. **UI strings**: `Add Client`. Placeholder `Ente your text here` (typo kept). Popconfirm `"Are you sure you want to delete this record?"` / `Yes` / `No`.

---

#### 8. `src/app/departments/page.js` — Departments

1. **Route** `/departments` · `"use client"` → client · default export `Departments` (11 / 164).
2. **Components**: `Loader` (`components/Loader`, 128). `DepartmentForm` (named, 154-159; props `showForm`, `setShowForm`, `reloadData`, `departmentRecord`). One modal handles Add and Edit.
3. **Who sees it**: no role check. Admin menu only.
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/departments` | axios `.then/.catch/.finally` in `useEffect(..., [])` (39-42) | 20-37 |
   | `DELETE /api/departments/${departmentId}` | `await axios.delete().then()` in try/catch/finally | 46-68 |
5. **Actions**: `Add Department` (130-136), Edit (103-109), Delete (Popconfirm 111-120).
6. **antd**: `Table` ×1 (141), `Button` ×3 (103, 117, 130), `Popconfirm` ×1 (111), `message.info` ×1 (25), `message.error` ×2 (31, 60), `message.success` ×1 (52).
   **Table**: `pagination={false}`, `scroll={{y:1200}}`.
   **Columns**: `S.No`. `Dept Code` (`deptCode`, key `firstName`). `Dept Name` (`name`, key `industry`). `Description` (`description`, key `industry`, **duplicate**). `Action` (`fixed:'right'`, width 150).
7. **Fields**: none.
8. **Upgrade hazards**: antd static `message`.
9. **Quirks**: `SetLoading(true)` is dispatched **after** the list response arrives (23) and immediately cleared in `finally`, so the loader flashes and there is no spinner during the request. Delete has the same pattern (51). `message.error(err)` passes an object (31). `Add Department` does not reset `departmentRecord`, so it opens with the last edited record.
10. **UI strings**: `Add Department`. `"Departments List Refreshed"`. Standard Popconfirm.

---

#### 9. `src/app/designations/page.js` — Designations

1. **Route** `/designations` · `"use client"` → client · default export `Designations` (12 / 160).
2. **Components**: `Loader` from `components/Loaders` (124). `DesignationForm` (named, 150-155; props `showForm`, `setShowForm`, `reloadData`, `designationRecord`).
3. **Who sees it**: no role check. Admin menu only.
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/designations` | axios `.then/.catch/.finally`, `useEffect(..., [])` (37-41) | 20-36 |
   | `DELETE /api/designations/${designationId}` | `await axios.delete().then()` in try/catch/finally | 43-62 |
5. **Actions**: `Add Designation` (126-132), Edit (98-105), Delete (Popconfirm 107-116).
6. **antd**: `Table` ×1 (137), `Button` ×3 (98, 113, 126), `Popconfirm` ×1 (107), `message.info` ×1 (24), `message.error` ×2 (31, 57), `message.success` ×1 (49).
   **Table**: `pagination={false}`, `scroll={{y:1200}}`.
   **Columns**: `S.No`, `Name` (`name`), `Slug` (`slug`), `Description` (`description`), `Action` (`fixed:'right'`, width 150).
7. **Fields**: none.
8. **Upgrade hazards**: antd static `message`.
9. **Quirks**: `SetLoading(true)` after the data arrives (25) and again after delete (48). `message.error(err)` passes an object (31). Add does not reset `designationRecord`.
10. **UI strings**: `Add Designation`. `"Designations List Refreshed"`. Standard Popconfirm.

---

#### 10. `src/app/employee-letters/page.js` — Employee letters (offer / relieving)

1. **Route** `/employee-letters` · `"use client"` → client · default export `EmployeeLetter` (14).
2. **Components**:
   - `EmployeeLetterForm` (default, 207-212; props `showForm`, `setShowForm`, `reloadData={()=>getAllEmployeeLetters()}`, `employeeLetterEditRecord`).
   - `EmployeeOfferLetterView` (default, 214-219; props `showEmployeeOfferLetterViewForm`, `setShowEmployeeOfferLetterViewForm`, `reloadData`, `showRecord`; the component itself does not accept `reloadData`).
   - `EmployeeRelievingLetterView` (default, 220-225; same pattern).
   - `Loader` from `components/Loaders` is imported, but its render is commented out (181).
   - Print/PDF, if any, lives inside the two View components, which are out of this batch.
3. **Who sees it**: no role check. Admin menu only.
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/employee-letters` | axios `.then/.catch`, **not awaited**, inside try/catch. `useEffect(..., [])` (43-47). No loader, no toast | 26-40 |
   | `DELETE /api/employee-letters/${employeeLetterId}` | `await axios.delete().then().catch().finally()` with `SetLoading(true)` before | 54-78 |
5. **Actions**:
   - Add (`Add Record`, 183-191).
   - Edit (139-146).
   - **View Relieving letter**: a `Button` shown when `letterType` is `"relieving"`, `"Relieving"` or `"RELIEVING"` (149-154). The `onClick` is on the inner `<span className='ri-external-link-line'>`, not the Button.
   - **View Offer letter**: `Button type="primary" style={{ background: "#feae44" }}` shown when `letterType` is `"offer"`, `"Offer"` or `"OFFER"` (156-161). Same span-onClick pattern.
   - Delete (Popconfirm 163-172).
6. **antd**: `Table` ×1 (196), `Button` ×5 (139, 149, 156, 169, 183), `Popconfirm` ×1 (163), `message.success` ×2 (61, 68). No `message.error`.
   **Table**: `pagination={false}`, `scroll={{y:1200}}`.
   **Columns**:
   | Title (verbatim) | dataIndex | render |
   |---|---|---|
   | `S.No` | — | index+1 |
   | `" Name"` (leading space) | `["user","firstName"]` | first name only |
   | `Email` | `["user","email"]` | — |
   | `Mobile` | `["user","mobileNumber"]` | — |
   | `Letter type` | `letterType` (key `mobileNumber`, duplicate) | raw |
   | `Joined Date` | `["user","joinedDate"]` | `getDateFormat` → `DD - MMMM - YYYY, h:mm A` |
   | `Relieved Date` | `relievedDate` | `getDateFormat`. **For offer letters with no relievedDate this shows the current date/time** (`moment(undefined)`) |
   | `Relieved Reason` | `reason` | — |
   | `Signed By` | `["signedBy","email"]` | — |
   | `Action` | — | `fixed:'right'`, width 200 |
7. **Fields**: none.
8. **Upgrade hazards**: `window.location.reload()` (51) inside an **unused** `reloadData` function (50-52). moment through `getDateFormat` (4). antd static `message`.
9. **Quirks (important)**:
   - **Delete never refreshes the table.** The `.then` shows `message.success(response.data.message)`, then calls the undefined `getAllClients()` (62), which throws a ReferenceError. The `.catch(error)` then calls `console.log(err)` (67) with `err` undefined, which throws again before `message.success(error.data.message)` (68) can run. `finally` clears the loader and the outer catch logs. **On a real delete failure, no toast appears at all.** The failure branch would also use `message.success` (not error), and `error.data` is the wrong path (it should be `error.response.data`).
   - The outer catch of the list fetch references `erroe.message` (38; typo, which would be a ReferenceError). It is unreachable because the promise is not awaited.
   - The view-button `onClick` sits on the icon `<span>`, so clicking the button padding does nothing.
   - `letterType` is matched against three explicit casings, not case-insensitively. Any other casing shows no view button.
   - The Add button does not reset `employeeLetterEditRecord`.
   - State initialises as `undefined` (15-21).
10. **UI strings**: `Add Record`. Column titles as above. Standard Popconfirm.

---

#### 11. `src/app/events/page.js` — Events

1. **Route** `/events` · `"use client"` → client · default export `Events` (18 / 230).
2. **Components**: `Loader` (`components/Loader`, 193). `EventForm` (named, 220-225; props `showForm`, `setShowForm`, `reloadData={()=>getAllEvents()}`, `eventRecord`). One modal handles Add and Edit.
3. **Who sees it**: no role check. Admin menu (`All Events `).
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/events` | axios `.then/.catch/.finally` with SetLoading, `useEffect(..., [])` (46-51) | 27-44 |
   | `DELETE /api/events/${eventId}` | `await axios.delete().then().catch()` in try/catch/finally. `SetLoading(true)` before **and** again in `.then` | 55-85 |
5. **Actions**:
   - `Add event` (195-201).
   - Edit (166-173).
   - Delete (Popconfirm 175-184).
   - **File download/open**: the Files column renders, per file URL, `<a href={file} target="_blank" rel="noopener noreferrer" download>` wrapping an `Avatar` (100-113).
6. **antd**: `Table` ×1 (206), `Button` ×3 (166, 181, 195), `Popconfirm` ×1 (175), `Avatar.Group` ×1 (103), `Avatar` ×1 (105), `message.info` ×1 (32), `message.error` ×2 (38, 72), `message.success` ×1 (65). Imported and unused: `next/image` `Image` (8), `AntDesignOutlined`, `UserOutlined` (9).
   **Table**: `pagination={false}`, `scroll={{y:1200}}`.
   **Columns**:
   | Title (verbatim) | dataIndex | render |
   |---|---|---|
   | `S.No` | — | index+1 |
   | `Files` | `files` | `files.map(file => <Avatar.Group><a href=file …download><Avatar src="/uploads/005-file.png"/></a></Avatar.Group>)`. One group per file, **no React `key`** |
   | `Name` | `name` | — |
   | `Description` | `description` | — |
   | `Details` | `reason` | — |
   | `Event Date` | `dateAndTime` | `getDateFormat` |
   | `Departments` | `departments` | `departments.map(d => d.name).join(', ')` |
   | `Company` | `clients` | `clients.map(c => c.clientName).join(', ')` |
   | `Action` | — | `fixed:'right'`, width 150 |
7. **Fields**: none.
8. **Upgrade hazards**: moment through the helper. antd static `message`. Missing keys in the `map` (100).
9. **Quirks**:
   - The **`/uploads/005-file.png` asset does not exist** (the file is at `public/assets/005-file.png`), so the avatar image is broken.
   - `files.map`, `departments.map` and `clients.map` throw if a field is missing on any record.
   - `message.error(err)` passes an object (38).
   - The Add button does not reset `eventRecord`.
10. **UI strings**: `Add event` (lower-case e). `"events List Refreshed"` (lower-case e). Standard Popconfirm.

---

#### 12. `src/app/experiences/page.js` — Experiences

1. **Route** `/experiences` · `"use client"` → client · default export `Experience` (15 / 161).
2. **Components**: `Loader` from `components/Loaders` (124). `ExperienceForm` (named, 151-156; props `showForm`, `setShowForm`, `reloadData={getAllExperience}` passed as a direct reference, `experienceRecord`).
3. **Who sees it**: no role check. Admin menu only.
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/experiences` | axios `.then/.catch`. `SetLoading(true)` before, `false` in then/catch. `useEffect(..., [])` (41-45) | 24-40 |
   | `DELETE /api/experiences/${experienceId}` | `await axios.delete().then()` in try/catch. No loader | 49-67 |
5. **Actions**: `Add Experience` (126-132), Edit (98-105), Delete (Popconfirm 107-116).
6. **antd**: `Table` ×1 (137), `Button` ×3 (98, 113, 126), `Popconfirm` ×1 (107), `message.info` ×1 (30), `message.error` ×2 (36, 61), `message.success` ×1 (54).
   **Table**: `pagination={false}`, `scroll={{y:1200}}`.
   **Columns**: `S.No`, `Experience Name` (`name`), `Description` (`description`), `Action` (`fixed:'right'`, width 150).
7. **Fields**: none.
8. **Upgrade hazards**: `useRouter, useParams` imported and unused (7). antd static `message`.
9. **Quirks**: `message.error(err)` passes an object (36). Add does not reset `experienceRecord`.
10. **UI strings**: `Add Experience`. `"Experiences List Refreshed"`. Standard Popconfirm.

---

#### 13. `src/app/firebaseuploads/page.js` — "Firebase uploads" (actually an Events clone)

1. **Route** `/firebaseuploads` · `"use client"` → client · default export `FireUploads` (16 / 214).
2. **Components**: `Loader` (`components/Loader`, 177). `FirebaseUploadsForm` (named, 204-209; props `showForm`, `setShowForm`, **`reloadData={allEvents}`** (an array, not a function), `eventRecord`).
3. **Who sees it**: no role check, and it is **not linked from any menu** (orphan route, URL access only).
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/events` (the same endpoint as `/events`) | axios `.then/.catch/.finally`. The function `getAllEvents` is declared **inside** `useEffect(..., [])` | 24-46 |
   | `DELETE /api/events/${eventId}` (**deletes the real event record**) | `await axios.delete().then().catch()` in try/catch/finally | 50-80 |
5. **Actions**: `Add event` (179-185), Edit (150-157), Delete (Popconfirm 159-168), file open/download links in the Files column (95-108).
6. **antd**: `Table` ×1 (190), `Button` ×3 (150, 165, 179), `Popconfirm` ×1 (159), `Avatar.Group` ×1 (98), `Avatar` ×1 (100), `message.info` ×1 (30), `message.error` ×2 (36, 67), `message.success` ×1 (60). Imported and unused: `Image`, `AntDesignOutlined`, `UserOutlined`.
   **Table**: `pagination={false}`, `scroll={{y:1200}}`.
   **Columns**: `S.No`, `Files` (same Avatar/anchor render as events, broken `/uploads/005-file.png`, no keys), `Name`, `Description`, `Details` (`reason`), `Event Date` (`dateAndTime`, `getDateFormat`), `Action`. There are no Departments/Company columns.
7. **Fields**: none on the page (the Firebase upload form is inside `FirebaseUploadsForm`).
8. **Upgrade hazards**: moment through the helper. antd static `message`. Missing keys.
9. **Quirks (important)**:
   - After a successful delete, `getAllEvents()` (61) is **out of scope**. It throws a ReferenceError, so the `.catch` shows `message.error(err.message)`, i.e. a toast reading `getAllEvents is not defined` right after the success toast. The table does not refresh.
   - `reloadData={allEvents}` is an array. `FirebaseUploadsForm` calls `reloadData()` (FirebaseUploadsForm.js:100, 144), which throws TypeError `reloadData is not a function` after create or edit.
   - The page title and button say "event". It is a test/demo page for Firebase storage uploads against the Events collection.
10. **UI strings**: `Add event`. `"events List Refreshed"`. Standard Popconfirm.

---

#### 14. `src/app/holidays/page.js` — Holidays

1. **Route** `/holidays` · `"use client"` → client · default export `Holidays` (14 / 188).
2. **Components**: `HolidayForm` (named, 178-183; props **`addRecordForm`**, **`setAddRecordForm`**, `reloadData`, `holidayRecord`; the prop names differ from the other pages). `Loader` is imported from `components/Loaders` and `loading` is selected (21), but **neither is rendered**.
3. **Who sees it**: no role check. Admin menu only.
4. **Data fetching**:
   | Method + endpoint | Mechanism | Lines |
   |---|---|---|
   | `GET /api/holidays` | `await axios.get().then().catch().finally()`, `useEffect(..., [])` (47-52) | 27-45 |
   | `DELETE /api/holidays/${holidayId}` | `await axios.delete().then().catch()` in try/catch/finally | 56-85 |
5. **Actions**: `Add Holiday` (151-161) calls `setHolidayRecord(null)`, then `form.resetFields()`, then `setAddRecordForm(true)`. This is the only page in the batch that resets the record before Add. Edit (123-129). Delete (Popconfirm 131-140).
6. **antd**: `Table` ×1 (166), `Button` ×3 (123, 137, 151), `Popconfirm` ×1 (131), `Form.useForm` ×1 (22, hook only, **not connected to any `<Form>`**), `message.info` ×1 (33), `message.error` ×2 (39, 71), `message.success` ×1 (64).
   **Table**: `pagination={false}`, `scroll={{y:1200}}`.
   **Columns**:
   | Title (verbatim) | dataIndex | render |
   |---|---|---|
   | `S.No` | — | index+1 |
   | `Relieved Date` (copy-paste title; this is the holiday date) | `date` | `getDateFormat` → `DD - MMMM - YYYY, h:mm A` (shows a time for a holiday) |
   | `Reason` | `reason` | — |
   | `" Created By"` (leading space) | `["user","email"]` | — |
   | `Action` | — | `fixed:'right'`, width 150 |
7. **Fields**: none rendered on the page.
8. **Upgrade hazards**: an unconnected `Form.useForm()` plus `form.resetFields()` (22, 155) makes antd warn "Instance created by `useForm` is not connected to any Form element". moment through the helper. antd static `message`.
9. **Quirks**: `SetLoading(true)` fires after the response (31, 62). The Loader is never rendered on this page anyway. `message.error(err)` passes an object (39, 71). The column title "Relieved Date" is wrong but must stay verbatim unless the owner says otherwise.
10. **UI strings**: `Add Holiday`. `"Holidays List Refreshed"`. Standard Popconfirm.

---

#### Summary

##### Counts
- **Route files**: 14, all `"use client"`. None uses `params`, `searchParams`, `useSearchParams` or `next/router`.
- **Forms defined directly in pages**: **2** (Login, Register). There are also **2 filter surfaces** (the Attendance filter bar with 3 AutoCompletes and 4 header filters, and the Clients search box).
- **Fields inventoried**: **13**. 5 form fields: login email and password, register name, email and password. 8 filter/search fields: 3 attendance AutoCompletes, 4 attendance header filters, 1 clients `Input.Search`.
  - KIND breakdown: email 3 (login, register, attendance email filter), password 2, name 1, code 1, month 1, free text 1, select 4.
- **Tables**: 11. All have no `rowKey`. 10 use `pagination={false}`; clients uses `pageSize:25`. All use `scroll={{y:1200}}`. Only allusers and attendance are `bordered`.

##### Red flags (FFR and functional)
1. Login and register use **native `<input>`** elements inside `Form.Item`, outside any shared input library (login:111,134; register:37,41).
2. **No length cap** on any field (email, password, name, every search box).
3. **No submit normalisation**: no trim or lower-case on emails, no trim/collapse on name, no upper-case/trim on user-code filter (login:21, register:17).
4. Validation is **only `required`** (`antdFieldValidation`). There is no email pattern rule beyond the browser's native type=email, and no password policy.
5. The attendance filters use **case-sensitive `startsWith`** for email and user code. The Status filter values differ in case (`'Present'` vs `'absent'`). `Reset` skips the status filter.
6. The attendance Month search and header filter feed one `searchText` shared by two columns. Month options are not deduplicated. The Date `onFilter` matches a non-existent `record.email`.
7. Attendance `filteredValue:['']` makes `onFilter` run on every row, so a row with `user` but no `userCode`/`email`, or with no `status`, **throws**. Rows with `user` null are silently hidden.
8. The clients search box sits above every column but only matches clientName/clientIndustry. The Email, Mobile, Address and Location sorters all sort by clientName.
9. **Undefined refresh functions**: clients (`getAllClients`, page:74, 290), employee-letters (`getAllClients`, page:62), firebaseuploads (`getAllEvents` out of scope, page:61). `reloadData={allEvents}` passes an array (firebaseuploads:207). After delete or save these pages **do not refresh** and/or show an error toast.
10. Employee-letters delete failures show **no toast**: `console.log(err)` throws a ReferenceError (67), and the code uses `message.success` for the error plus the wrong path `error.data`.
11. `message.error(<Error object>)` in **14 places**: page.js:109, 121; allusers:39; attendance:40, 59; cities:36; clients:80; departments:31; designations:31; events:38; experiences:36; firebaseuploads:36; holidays:39, 71.
12. `SetLoading(true)` is dispatched **after** the data arrives: departments:23, 51; designations:25, 48; clients:71; holidays:31, 62; events:63; firebaseuploads:58.
13. No Loader is rendered on holidays, employee-letters, login or register. Attendance passes `loading={Loader}` (a function), so its table never spins.
14. `moment(undefined)` renders the **current date** for missing dates (employee-letters "Relieved Date" on offer letters, "Joined Date"; events and holidays dates).
15. Missing asset `/uploads/005-file.png` (events, firebaseuploads). Missing `alt` on login `Image`. Missing `key` in Files `map`.
16. **No page-level authorization**. Every admin page is reachable by URL for employees (menu-only gating). `/firebaseuploads` is an orphan route that can delete real events.
17. Hard-coded Cloudinary cloud name and upload preset in client code (allusers:21-22, unused).
18. Duplicate column `key`s: cities (`name`), clients (`clientName` ×3, `name`), departments (`industry` ×2), employee-letters (`mobileNumber` ×2), attendance (`date` ×2).
19. Login and register crash inside `catch` on network errors (`error.response.data`, login:25, register:21).
20. The "Add" buttons do not clear the previous edit record (clients, departments, designations, events, experiences, employee-letters, firebaseuploads). Only holidays resets it.

##### API endpoints called (from these 14 files)
| Method | Endpoint | Files |
|---|---|---|
| GET | `/api/events` | page.js:36, events:29, firebaseuploads:27 |
| GET | `/api/notices` | page.js:57 |
| GET | `/api/attendance/` (admin, trailing slash) | page.js:101 |
| GET | `/api/attendance/${currentUser._id}` (employee; the param is a user id, current month) | page.js:113 |
| GET | `/api/attendance` | attendance:50 |
| DELETE | `/api/attendance/${attendanceId}` | attendance:80 |
| GET | `/api/users` | attendance:31 |
| POST | `/api/users/login` body `{email,password}` | login:21 |
| POST | `/api/users/register` body `{name,email,password}` | register:17 |
| GET | `/api/users/allusers` | allusers:32 |
| DELETE | `/api/users/${userId}` | allusers:57 |
| GET | `/api/cities` | cities:25 |
| DELETE | `/api/cities/${cityId}` | cities:58 |
| GET | `/api/clients` (useQuery `["allClients"]`) | clients:28 |
| DELETE | `/api/clients/${recordId}` | clients:69 |
| GET | `/api/departments` | departments:21 |
| DELETE | `/api/departments/${departmentId}` | departments:49 |
| GET | `/api/designations` | designations:21 |
| DELETE | `/api/designations/${designationId}` | designations:46 |
| GET | `/api/employee-letters` | employee-letters:28 |
| DELETE | `/api/employee-letters/${employeeLetterId}` | employee-letters:59 |
| DELETE | `/api/events/${eventId}` | events:61, firebaseuploads:56 |
| GET | `/api/experiences` | experiences:26 |
| DELETE | `/api/experiences/${experienceId}` | experiences:52 |
| GET | `/api/holidays` | holidays:29 |
| DELETE | `/api/holidays/${holidayId}` | holidays:60 |

All are axios calls. Only `/api/clients` GET goes through TanStack `useQuery`; there are no `useMutation`s. Create and update calls live in the child form components, not in these pages.

##### antd component totals (JSX sites in these 14 files)
| Component | Count |
|---|---|
| Table | 11 |
| Button | 36 (register 1, employee-letters 5, the other 10 table pages 3 each) |
| Popconfirm | 11 |
| Form | 2 |
| Form.Item | 5 |
| Form.useForm (hook) | 1 (unconnected) |
| Input.Password | 1 |
| Input.Search | 1 |
| AutoComplete | 3 |
| Row / Col | 1 / 4 |
| Badge | 1 |
| Avatar.Group / Avatar | 2 / 2 |
| `message.info` / `message.error` / `message.success` | 14 / 27 / 14 (55 static calls) |
| Imported but unused | Tag, Avatar (allusers); Divider, Input (attendance); Button, Input (login); AntDesignOutlined, UserOutlined (events, firebaseuploads) |

Non-antd libraries in these files: `moment` (direct in attendance; through `getDateFormat` in employee-letters, events, firebaseuploads, holidays), `next/image` (login, plus unused imports in events and firebaseuploads), `next/font/google` (unused import in clients), `@tanstack/react-query` (clients), `react-redux` (all except login/register, which only dispatch).


---

## Appendix B. Pages B: 12 routes (internships, leave-requests, notices, payslip-requests, payslips, sales-tasks, sales-tasks/status, states, status, tasks/Search, tasks/admin, tasks)

_Source: per-file reader report, included verbatim (headings demoted two levels)._

### Frontend inventory — Pages B (Windzard-hrms)

Scope: 12 route files under `src/app/` (read in full, every line). Read-only extraction; nothing executed.
Project root: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms`

Conventions used below
- `file:line` refers to the route file of the section unless another path is given.
- UI strings are quoted byte-for-byte inside backticks, including leading/trailing spaces and typos (ICPR). Example: `" Approved By"` has a leading space; `"EndD ate"` is the real column title.
- "Gate" = `LayoutProvider` (`src/components/LayoutProvider.jsx:231-262`) renders `children` only when `currentUser` is truthy, so every page below can (and does) assume `currentUser` is non-null (e.g. `currentUser._id` without `?.`).
- Sidebar menus (`LayoutProvider.jsx:255` → `items={isAdmin ? admin_items : employee_items}`):
  - admin_items contain `/status` (113), `/sales-tasks` (128), `/sales-tasks/status` (129), `/tasks` (134, label `'All Tasks'`), `/notices` (149), `/states` (154), `/payslips` (160), `/payslip-requests` (161, label `'Requests'`), `/internships` (171), `/leave-requests` (177).
  - employee_items contain only `/tasks` (194), `/leave-requests` (195), `/payslip-requests` (196).
  - `/tasks/admin` and `/tasks/Search` are linked from nowhere (grep of `src/` finds no link; `tasks/Search/page.js` is only *imported* as a component by `tasks/page.js:19`).
  - There is NO client-side route guard: any logged-in user can open any of these URLs directly; menu hiding is the only role gating on most pages.
- Shared helpers (both files use `moment`): `src/helpers/dateAndTimeFormatting.js` and `src/utils/helpers.js` export identical formatters:
  - `getDateFormat(d)` → `moment(d).format("DD - MMMM - YYYY, h:mm A")`
  - `getDateMonthYearFormat(d)` → `moment(d).format("DD - MMMM - YYYY")`
  - `getMonthYearFormat(d)` → `moment(d).format("MMMM - YYYY")`
  - NOTE: `moment(undefined)` = *now*, so a missing date renders today's date wherever the page does not guard with `text ? … : …`.
- Global loader: `state.loaders.loading` (`src/redux/loadersSlice.js`); `Loader`/`Loaders` components render `.loader-parent` = `position: fixed; inset: 0; z-index: 99999` full-screen overlay (`src/stylesheets/loader.css:1-9`). `LayoutProvider` reads `loading` but does not render the loader; each page renders `{loading&&<Loader/>}` itself (or not).
- CSS classes `table-container` and `custom-row` used by these pages have NO CSS rule anywhere in `src/` (no-op class names).
- Icons are Remix Icon CSS classes (`ri-pencil-line`, `ri-delete-bin-line`, `ri-external-link-line`) loaded from `https://cdn.jsdelivr.net/npm/remixicon@3.2.0/fonts/remixicon.css` in `LayoutProvider.jsx` `<head>`.
- No page in this set uses TanStack Query, `fetch`, or redux thunks. All data access is `axios` called from `useEffect` or event handlers; redux is used only for `state.users.currentUser` and `state.loaders.loading`.
- No `rowKey` on 9 of 11 tables (only `tasks/page.js` and `tasks/admin/page.js` set `rowKey="_id"`); records carry `_id`, not `key` → antd "unique key" warning. Rebuild should key rows by `_id`.

---

#### 1. `src/app/internships/page.js` (233 lines)

##### 1.1 Route / type / export
- Route: `/internships`
- `"use client"` at line 1 → client component.
- Default export: `export default function Internships()` (line 14).

##### 1.2 Components rendered
- Imported from `src/components`:
  - `InternshipForm` (`../../components/InternshipForm`, line 4) — rendered lines 205-209, props `showForm`, `setShowForm`, `reloadData={()=>getAllInternships()}`. Signature `InternshipForm({ showForm,setShowForm, reloadData})` matches.
  - `InternshipEditForm` (line 5) — rendered 210-215, props `showEditRecord`, `setShowEditRecord`, `reloadData`, `editInternshipRecord`. Signature matches.
  - `ViewInternshipLetter` from `../../components/ViewInternshipLetter/page` (line 6) — rendered 224-230 with `showViewForm`, `setShowViewForm`, `showRecord`. (Component file is named `page.js` inside `src/components/ViewInternshipLetter/`; not a route because it is outside `app/`.)
  - `InternshipViewForm` (line 9) — imported, usage commented out (216-223). Dead import.
  - `Loader` from `../../components/Loaders` (line 12) — rendered `{loading&&<Loader/>}` line 179.
- antd: `Table`, `Button`, `Popconfirm`, `message` (line 3).

##### 1.3 Who sees it
- No role checks in the file (`currentUser` not read).
- Sidebar: admin only (`LayoutProvider.jsx:171`). Employees can still reach it by URL; the page behaves identically for them.

##### 1.4 Data fetching
| # | Method + endpoint | Payload | Mechanism | Lines |
|---|---|---|---|---|
| 1 | `GET /api/internships` | — | axios in `getAllInternships`, called from `useEffect(..., [])` | 26-44, 46-50 |
| 2 | `DELETE /api/internships/${internshipId}` | — | axios in `handleDelete` | 54-76 |

- Load: `SetLoading(true)` (28) → on success `setAllInternships(response.data.data)` + `message.success(response.data.message)` (31-32) → `finally` `SetLoading(false)` (42).
- Delete: no `SetLoading(true)`; on success `message.success(response?.data?.message)` (59) and refetch (60).

##### 1.5 Actions
- Create: `Button` `Add Record` (181-189) → `setShowForm(true)` → `InternshipForm`.
- Edit: row `Button className="ri-pencil-line"` (143-150) → `setEditInternshipRecord(record)`, `setShowEditRecord(true)` → `InternshipEditForm`.
- View/print letter: row `Button type="primary" style={{ background: "#feae44" }}` with inner `<span className='ri-external-link-line' onClick=…>` (151-156) → `setShowRecord(record)`, `setShowViewForm(true)` → `ViewInternshipLetter` (letter view; any print/PDF lives in that component, not here). The click handler is on the inner span, not the Button.
- Delete: `Popconfirm` (158-167) title `Are you sure you want to delete this record?`, okText `Yes`, cancelText `No` → `handleDelete(record._id)`.
- No search / filter / export / upload on this page.

##### 1.6 antd components & table
- Counts (rendered JSX): `Table` ×1, `Button` ×4, `Popconfirm` ×1; `message.success` ×2, `message.error` ×4.
- Table (194-201): `columns`, `dataSource={allInternships}`, `pagination={false}`, `scroll={{ y: 1200 }}`; no `rowKey`, no sorter/filters, no expandable.
- Columns (titles verbatim):
  | Title | dataIndex | key | render |
  |---|---|---|---|
  | `'S.No'` | — | — | `index + 1` |
  | `" Name"` | `["user","firstName"]` | `firstName` | raw |
  | `"Email"` | `["user","email"]` | `user` | raw |
  | `"Mobile"` | `["user","mobileNumber"]` | `mobileNumber` | raw |
  | `"Letter type"` | `internshipLetterType` | `mobileNumber` (DUPLICATE key) | raw |
  | `"Completion Date"` | `completionDate` | `''` | local `getDateFormat` → `YYYY-MM-DD` |
  | `"Remarks"` | `remarks` | `remarks` | raw |
  | `"Signed By"` | `["signedBy","email"]` | `signedBy` | raw |
  | `'Action'` | — | `operation` | fixed `'right'`, width 200; edit / view / delete buttons |
- Commented-out column `"Joined Date"` (109-114).

##### 1.7 Forms & fields in page
None. All inputs live in `InternshipForm` / `InternshipEditForm` (other inventory part).

##### 1.8 Upgrade hazards
- `getDateFormat` is imported from helpers (line 7) AND redeclared as a local function inside the component (78-81) using `new Date()`; the local one wins. Not a moment usage at runtime for this page.
- antd static `message` without `<App>` context (lines 32, 36, 40, 59, 65, 70).
- None of: useSearchParams, useParams, page props, next/router, findDOMNode, defaultProps, string refs, window/document/localStorage.

##### 1.9 Quirks a faithful rebuild must know
- "Completion Date" shows `YYYY-MM-DD` (local formatter, 78-81), unlike other pages' moment formats; an empty/invalid date renders `NaN-NaN-NaN`.
- `message.success(response.data.message)` toast fires on EVERY list load (32), including after each delete/save.
- Duplicate column key `'mobileNumber'` (102, 107).
- View click target is the inner `<span>` only (153-155); clicking the button padding does nothing.
- `try/catch` around a `.then().catch()` chain — outer `catch` effectively unreachable; harmless.

##### 1.10 UI strings (verbatim)
- Button: `Add Record`
- Popconfirm: `Are you sure you want to delete this record?` / `Yes` / `No`
- Toasts: server-provided `response.data.message`, `error.message`.

---

#### 2. `src/app/leave-requests/page.js` (379 lines)

##### 2.1 Route / type / export
- Route: `/leave-requests`
- `"use client"` line 1 → client.
- Component `function LeaveRequests()` (line 13); `export default LeaveRequests` (line 380).

##### 2.2 Components rendered
- `LeaveRequestForm` (`../../components/LeaveRequestForm`, line 4) — rendered 370-375 with `showForm`, `setShowForm`, `reloadData={()=>getAllLeaveRequests()}`, `leaveRequestRecord`. Signature matches. The form decides create vs edit by `if (leaveRequestRecord)` (`LeaveRequestForm.js:48,60`) → PUT `/api/leave-requests` else POST; it also holds the `"Approval Status "` field (`LeaveRequestForm.js:205`) — i.e. approve/reject happens inside the edit form, not on this page.
- `Loader` from `../../components/Loaders` (line 9) — `{loading&&<Loader/>}` line 343.
- antd: `Table`, `Button`, `Popconfirm`, `message`, `Badge` (line 3).

##### 2.3 Who sees it
- `isAdmin = currentUser?.userType==="employer"` (line 20).
- Branch 1 — endpoint (30 vs 47): admin → all requests; employee → own requests.
- Branch 2 — columns (357): `isAdmin ? adminColumns : staffColumns`.
- Differences:
  | | Admin (`adminColumns` 106-223) | Employee (`staffColumns` 226-336) |
  |---|---|---|
  | "Requested User" render | `isAdmin ? text : '***'` (116) → always the email in practice | raw email (235) |
  | " Approved By" | `["approvedBy","email"]` (139) | `["approvedBy","firstName"]` (260) |
  | Action | edit + delete (Popconfirm) | edit only (no delete) |
- Both roles see `Add Leave Request`.
- Sidebar: admin (`LayoutProvider.jsx:177`, label `'Leave Requests'`) and employee (`:195`, label `'Leave Request'`).

##### 2.4 Data fetching
| # | Method + endpoint | Who | Mechanism | Lines |
|---|---|---|---|---|
| 1 | `GET /api/leave-requests` | admin | axios in `getAllLeaveRequests`, `useEffect([])` | 26-46, 67-74 |
| 2 | `GET /api/leave-requests/${currentUser._id}` | employee | same function | 47-62 |
| 3 | `DELETE /api/leave-requests/${leaveRequestId}` | admin (button only rendered for admin) | axios in `handleDelete` | 78-103 |

- Note the same path shape `/api/leave-requests/{id}` is used with a USER id for GET (line 28 `const leaveRequestId =currentUser._id`) and a RECORD id for DELETE.
- On success: `setAllLeaveRequests(response.data.data)`, `message.info(response.data.message)`.

##### 2.5 Actions
- Create: `Add Leave Request` (345-351) → `setShowForm(true)` (does NOT clear `leaveRequestRecord`).
- Edit / approve: pencil `Button` (200-207 admin, 320-327 staff) → `setLeaveRequestRecord(record)`, `setShowForm(true)`.
- Delete (admin only): `Popconfirm` (209-218) `Are you sure you want to delete this record?` / `Yes` / `No` → `handleDelete(record._id)`.
- No search/filter/export.

##### 2.6 antd components & table
- Counts: `Table` ×1, `Button` ×4 (2 admin col, 1 staff col, 1 toolbar), `Popconfirm` ×1, `Badge` ×2 (one per column set); `message.info` ×2, `message.error` ×3, `message.success` ×1.
- Table (356-364): `columns` per role, `dataSource={allLeaveRequests}`, `pagination={false}`, `scroll={{ y: 1200 }}`; no rowKey/sorter/filter.
- Admin columns (titles verbatim): `'S.No'`; `"Requested User"`; `"Start Date "`; `"EndD ate"`; `"Reason"`; `" Approved By"` (render `text || 'Nil'`); `" Approval Remarks"` (`text || 'Nil'`); `"Approval Status"` (Badge); `'Action'` (fixed right, width 150).
- Staff columns: same titles in same order, with the differences listed in 2.3.
- Dates: `getDateMonthYearFormat` (moment) for start/end.
- Approval Status render (168-188 / 289-309): `'yes'` → `Badge status="success" text="Approved"`; `'no'` → `status="error" text="Not Approved"`; anything else → `status="processing" text="In Processing"`. (`backgroundColor` computed but unused.)

##### 2.7 Forms & fields in page
None (form is `LeaveRequestForm`).

##### 2.8 Upgrade hazards
- moment via `getDateMonthYearFormat` (6, 122, 129, 243, 250).
- Static `message` without `<App>` (36, 42, 52, 58, 85, 92).
- None of: useSearchParams/useParams/page props/next/router/window/document/localStorage/defaultProps/refs.

##### 2.9 Quirks
- `SetLoading(true)` is dispatched INSIDE `.then` after data arrives (34, 50, 84), then `finally` sets false → loader is a flash after the response, never during the request.
- `message.error(err)` passes the axios Error OBJECT as toast content (42, 58, 92).
- "Add" does not reset `leaveRequestRecord`: after editing a row, `Add Leave Request` reopens the form with that record → it becomes an UPDATE (PUT) of the last-edited record (form keys off `leaveRequestRecord` truthiness).
- Missing start/end date renders today (moment(undefined)).
- Delete success refetch happens before `finally` resets loading (harmless flash).
- Commented-out `allLeaveRequestsByUser` path (19, 72, 358) is dead.

##### 2.10 UI strings (verbatim)
- Button `Add Leave Request`; Popconfirm `Are you sure you want to delete this record?` `Yes` `No`.
- Column titles listed above (keep `"Start Date "`, `"EndD ate"`, `" Approved By"`, `" Approval Remarks"`).
- Badge texts `Approved`, `Not Approved`, `In Processing`; fallback `'Nil'`; mask `'***'`.

---

#### 3. `src/app/notices/page.js` (220 lines)

##### 3.1 Route / type / export
- Route: `/notices`; `"use client"` line 1; `function Notices()` (13); `export default Notices` (221).

##### 3.2 Components rendered
- `{NoticeForm}` named import from `../../components/NoticeForm` (line 4) — rendered 211-216 with `showForm`, `setShowForm`, `reloadData={()=>getallNotices()}`, `noticeRecord`. Signature `NoticeForm = ({showForm, setShowForm, noticeRecord, reloadData})` matches; it decides PUT vs POST by `if(noticeRecord)` (`NoticeForm.js:131`).
- `Loader` from `../../components/Loader` (line 8) — NOTE singular `Loader.js` (all other pages use `Loaders.js`; markup identical). Rendered 184.
- antd: `Table`, `Button`, `Popconfirm`, `message`, `Avatar` (line 3).

##### 3.3 Who sees it
- No role checks. Sidebar admin only (`LayoutProvider.jsx:149`, label `'All Notices '`).

##### 3.4 Data fetching
| # | Method + endpoint | Mechanism | Lines |
|---|---|---|---|
| 1 | `GET /api/notices` | axios in `getallNotices`, `useEffect([])` | 23-36, 38-43 |
| 2 | `DELETE /api/notices/${noticeId}` | axios in `handleDelete` | 50-90 |

- Load success: `setAllNotices(response.data.data)`, `message.info("notices List Refreshed")`.
- Delete success: `setShowForm(false)`, `message.success(response.data.message)`, refetch.
- No `SetLoading` dispatch anywhere in this page (`dispatch` created line 18 but unused).

##### 3.5 Actions
- Create: `Add Notice` (186-192) → `setShowForm(true)` (does NOT clear `noticeRecord`).
- Edit: pencil (158-165) → `setNoticeRecord(record)`, `setShowForm(true)`.
- Delete: Popconfirm (167-176) `Are you sure you want to delete this record?` / `Yes` / `No`.
- Download/open file: "Files" column renders, per file URL, `<a href={file} target="_blank" rel="noopener noreferrer" download>` wrapping `Avatar src="/uploads/fileview.png"` (103-116).

##### 3.6 antd components & table
- Counts: `Table` ×1, `Button` ×3, `Popconfirm` ×1, `Avatar.Group` ×1 (rendered once PER FILE inside the map), `Avatar` ×1 (per file); `message.info` ×1, `message.error` ×2, `message.success` ×1.
- Table (197-205): `dataSource={allNotices}`, `pagination={false}`, `scroll={{ y: 1200 }}`; no rowKey/sorter/filter.
- Columns: `'S.No'`; `'Files'` (`files`, map → avatar links); `"Name"` (`name`); `"Description"` (`description`); `'Departments'` (`departments?.map(department => department.name).join(', ')`); `'Company'` (`clients?.map(client => client.clientName).join(', ')`); `'Action'` (fixed right, width 150).

##### 3.7 Forms & fields in page
None (form is `NoticeForm`).

##### 3.8 Upgrade hazards
- `files.map(...)` children have no `key` (103-116) → React key warning.
- `getDateFormat` imported (7) but unused.
- Static `message` (28, 33, 58, 64).

##### 3.9 Quirks
- `render: files => files.map(...)` has no optional chaining → a notice without `files` array crashes the table render (TypeError).
- Each file gets its OWN `Avatar.Group` wrapper (group-per-item, not one group per row).
- `message.error(err)` with Error object on load failure (33); `err.message` on delete failure (64).
- `download` attribute on cross-origin URLs is ignored by browsers → effectively "open in new tab".
- Add does not reset `noticeRecord` → after an edit, "Add Notice" turns into an UPDATE of the last-edited notice.
- This page never resets `state.loaders.loading`; if another page left it `true` (see payslip-requests 4.9), the full-screen loader overlay stays up here.

##### 3.10 UI strings (verbatim)
- `Add Notice`; toast `notices List Refreshed`; Popconfirm `Are you sure you want to delete this record?` `Yes` `No`; column titles above; separator `', '`.

---

#### 4. `src/app/payslip-requests/page.js` (464 lines)

##### 4.1 Route / type / export
- Route: `/payslip-requests`; `"use client"` line 1; `export default function PayslipRequests()` (14).

##### 4.2 Components rendered
- `PayslipRequestForm` (line 6) — 450-455: `showForm`, `setShowForm`, `reloadData={()=>GetAllPayslipRequests()}`, `editRecord`. Signature matches; PUT vs POST by `if (editRecord)` (`PayslipRequestForm.js:90`).
- `PayslipRequestViewForm` (line 8) — 456-461: `showViewForm`, `setShowViewForm`, `viewRecord={showRecord}`, `isOwner={isAdmin}`. Component signature `({ showViewForm, setShowViewForm, viewRecord })` → `isOwner` is IGNORED.
- `Loader` imported (12) but NEVER rendered (no `{loading&&<Loader/>}` in JSX). `loading` selected (24) but unused.
- antd: `Table`, `Button`, `Popconfirm`, `message`, `Badge` (line 3).

##### 4.3 Who sees it
- `isAdmin = currentUser?.userType==="employer"` (22).
- Branch: endpoint (51 admin / 66 employee); columns (439) `isAdmin ? adminColumns:staffColumns` — but the two arrays are byte-identical in content (133-272 vs 276-415); both contain `{ isAdmin && <Popconfirm…> }` (256, 399) so delete shows only for admin either way.
- Admin: all requests, view/edit/delete. Employee: own requests, view/edit (edit pencil is shown to employees too).
- Sidebar: admin (`:161`, `'Requests'`), employee (`:196`, `'Payslip Request'`).

##### 4.4 Data fetching
| # | Method + endpoint | Who | Mechanism | Lines |
|---|---|---|---|---|
| 1 | `GET /api/payslip-requests` | admin | axios in `GetAllPayslipRequests`, `useEffect([])` | 47-65, 89-95 |
| 2 | `GET /api/payslip-requests/${currentUser?._id}` | employee | same | 66-83 |
| 3 | `DELETE /api/payslip-requests/${payslipreqId}` | admin | axios in `handleDelete` | 100-130 |

- Success: `setAllRecords(response.data.data)`, `message.info(response.data.message)`.

##### 4.5 Actions
- Create: `Add Request` (425-433) → `setShowForm(true)` (does not clear `editRecord`).
- View payslip (approved only): status `"yes"` → orange `Button type="primary" style={{ background: "#feae44" }}` with inner span `ri-external-link-line` → `setShowRecord(record)`, `setShowViewForm(true)` (236-243 / 379-386). Status `"no"` → same button `disabled={true}` (228-235 / 371-378). Any other status → no view button.
- Edit: `Button style={{ background: "#213555" }} className="ri-pencil-line"` (244-253 / 387-396) → `setEditRecord(record)`, `setShowForm(true)` — shown to everyone.
- Delete (admin): Popconfirm `Are you sure you want to delete this record?` `Yes` `No`.

##### 4.6 antd components & table
- Counts: `Table` ×1, `Button` ×9 (4 per column set ×2 + toolbar), `Popconfirm` ×2, `Badge` ×2; `message.info` ×2, `message.error` ×4, `message.success` ×1.
- Table (438-446): `dataSource={allRecords}`, `pagination={false}`, `scroll={{ y: 1200 }}`; no rowKey/sorter/filter.
- Columns (both sets, verbatim): `'S.No'` (width `"80px"`); `"Requested User"` (`["requestedBy","email"]`, width `"180px"`, `text || 'Nil'`); `"Period"` (`payslipPeriod`, `getDateMonthYearFormat(text) || "Nil"`, `"180px"`); `"Remarks"` (`"180px"`, `|| 'Nil'`); `" Approved By"` (`["approvedBy","firstName"]`, `"180px"`, `|| 'Nil'`); `" Status"` (`status`, `"250px"`, Badge yes/no/else → `Approved`/`Not Approved`/`In Processing`, `text={statusText || "Nil"}`); `'Action'` (fixed right, width 150).

##### 4.7 Forms & fields in page
None (forms in `PayslipRequestForm`; view in `PayslipRequestViewForm`).

##### 4.8 Upgrade hazards
- `window.location.reload()` inside unused `reloadData` (96-98).
- moment via `getDateMonthYearFormat` (154, 297).
- Static `message` (57, 62, 71, 77, 109, 115, 122).

##### 4.9 Quirks
- ADMIN LOAD LEAVES THE GLOBAL LOADER ON: admin branch dispatches `SetLoading(true)` in `.then` (55) and has no `finally`/false → `state.loaders.loading` stays `true`. This page doesn't render the loader, so nothing shows here, but the next page that renders `{loading&&<Loader/>}` shows the full-screen overlay until it dispatches `SetLoading(false)` (e.g. `/notices` never does → stuck overlay). Admin delete does the same (106 true, then refetch re-sets true after `finally`).
- Employee branch dispatches `SetLoading(false)` in `.then` (69) — inverse of the admin branch.
- `"Period"`: `getDateMonthYearFormat(undefined)` returns today, so `|| "Nil"` never triggers for missing values.
- `PayslipRequestViewForm` receives `isOwner` that it ignores.
- Admin and staff column arrays are duplicates; the rebuild can use one set with `isAdmin` gating delete.
- View click handler is on the inner span; disabled view button for `"no"` status.
- Add does not reset `editRecord` → becomes an UPDATE after any edit.

##### 4.10 UI strings (verbatim)
- `Add Request`; column titles above (keep `" Approved By"`, `" Status"`); badge `Approved`/`Not Approved`/`In Processing`; fallbacks `'Nil'`, `"Nil"`; Popconfirm text.

---

#### 5. `src/app/payslips/page.js` (237 lines)

##### 5.1 Route / type / export
- Route: `/payslips`; line 1 is blank, `"use client"` on line 2 (still a valid directive prologue) → client.
- `export default function Payslips()` (14).

##### 5.2 Components rendered
- `{PayslipForm}` named import (line 5) — 221-226: `showForm`, `setShowForm`, `reloadData={()=>GetAllPayslips()}`, `payslipRecord`. Signature matches; PUT vs POST by `if (payslipRecord)` (`PayslipForm.js:57`).
- `PayslipViewForm` default import (6) — 228-233: `showViewForm`, `setShowViewForm`, `reloadData` (IGNORED by component), `viewRecord={showRecord}`.
- `Loader` from `../../components/Loaders` (11) — rendered 195.
- antd: `Table`, `Button`, `Popconfirm`, `message`, `Badge` (Badge unused — column commented out 116-141).

##### 5.3 Who sees it
- No role checks. Sidebar admin only (`:160`, `'All payslips '`).

##### 5.4 Data fetching
| # | Method + endpoint | Mechanism | Lines |
|---|---|---|---|
| 1 | `GET /api/payslips` | axios in `GetAllPayslips`, `useEffect(..., [showRecord])` | 25-39, 41-47 |
| 2 | `DELETE /api/payslips/${payslipId}` | axios in `handleDelete` | 54-74 |

- Load success: `SetLoading(true)` in `.then` (28), `console.log(response)`, `setAllPayslips(response.data.data)`; `finally` false. No success toast; failure only `console.log(error.message)` (no toast).
- Delete success: `setShowForm(false)`, `message.success(response.data.message)`, refetch; failure `message.error(err)` (object).

##### 5.5 Actions
- Create: `Add Payslip` (197-205) (does not clear `payslipRecord`).
- Edit: pencil (158-165) → `setPayslipRecord(record)`, `setShowForm(true)`.
- View (payslip view/print lives in `PayslipViewForm`): orange `Button type="primary" style={{ background: "#feae44" }}` with inner span `ri-external-link-line` (169-174) → `setShowRecord(record)`, `setShowViewForm(true)`.
- Delete: Popconfirm (177-186) `Are you sure you want to delete this record?` `Yes` `No`.

##### 5.6 antd components & table
- Counts: `Table` ×1, `Button` ×4, `Popconfirm` ×1; `message.success` ×1, `message.error` ×1.
- Table (210-217): `dataSource={allPayslips}`, `pagination={false}`, `scroll={{ y: 1200 }}`; no rowKey/sorter/filter.
- Columns (verbatim): `'S.No'`; `" Name"` (`["user","firstName"]`); `"Email"` (`["user","email"]`, key `user`); `"Mobile"` (`["user","mobileNumber"]`); `"Total Earnings"` (`totalEarnings`, key `joinedDate`); `" Total Deductions"` (`totalDeductions`); `" Net Earnings"` (`netEarnings`, key `joinedDate` — DUPLICATE); `"Payslip Period"` (`payslipDateAndTime`, `getMonthYearFormat`); `'Action'` (fixed right, width 230).
- Amounts rendered raw (no currency/number formatting).

##### 5.7 Forms & fields in page
None.

##### 5.8 Upgrade hazards
- `window.location.reload()` in unused `reloadData` (50-52).
- moment via `getMonthYearFormat` (146).
- Static `message` (61, 67).

##### 5.9 Quirks
- `useEffect` depends on `[showRecord]` (47) → clicking View on a row REFETCHES the whole list each time (plus `console.log('showRecord', …)`).
- Load failure is silent (console only).
- `SetLoading(true)` after data arrives (flash).
- Duplicate column key `'joinedDate'`.
- Add does not reset `payslipRecord` → becomes UPDATE after an edit.

##### 5.10 UI strings (verbatim)
- `Add Payslip`; titles above (keep `" Name"`, `" Total Deductions"`, `" Net Earnings"`); Popconfirm text.

---

#### 6. `src/app/sales-tasks/page.js` (349 lines)

##### 6.1 Route / type / export
- Route: `/sales-tasks`; `"use client"` line 1; `function SaleTasks()` (14); `export default SaleTasks` (350).

##### 6.2 Components rendered
- `{SalesTaskAddForm}` (line 4) — 330-336: `showForm`, `setShowForm`, `reloadData={()=>getAllSalesTasks()}`, `allStatus`, `allClients`. Signature matches.
- `{SalesTaskEditForm}` (line 5) — 338-345: `showEditForm`, `setShowEditForm`, `reloadData`, `taskRecord`, `allStatus`, `allClients`. Signature matches.
- `next/image` `Image` (line 8) — "File" column icon `src="/uploads/004-folders.png"` `alt="Folder Logo"` 40×40 `priority` (195-202).
- `Loader` from `Loaders` (11) — rendered 305.
- antd: `Table`, `Button`, `Popconfirm`, `message` (3).

##### 6.3 Who sees it
- `isAdmin = currentUser?.userType==="employer"` (24); branch only on endpoint (57 vs 75). Columns/actions identical for both roles (edit + delete for all).
- Sidebar: admin only (`:128`, `'Sales Tasks'`). Employees could reach it via URL and would get their own tasks.

##### 6.4 Data fetching
| # | Method + endpoint | Who | Mechanism | Lines |
|---|---|---|---|---|
| 1 | `GET /api/sales-tasks` | admin | axios in `getAllSalesTasks`, `useEffect(..., [taskRecord])` | 53-74, 130-139 |
| 2 | `GET /api/sales-tasks/${currentUser._id}` | employee | same | 75-93 |
| 3 | `GET /api/clients` | all | axios in `getAllClients`, same effect | 98-112 |
| 4 | `GET /api/sales-tasks/status/` (TRAILING SLASH) | all | axios in `getAllStatus`, same effect | 114-129 |
| 5 | `DELETE /api/sales-tasks/${salesTaskId}` | all | axios in `handleDelete` | 142-172 |

- `allClients`/`allStatus` are passed down to the add/edit forms (not used for filtering here).

##### 6.5 Actions
- Create: `Add Task` (307-313) → `SalesTaskAddForm`.
- Edit: pencil (276-283) → `setTaskRecord(record)`, `setShowEditForm(true)` → `SalesTaskEditForm`.
- Delete: Popconfirm (285-294) → `handleDelete(record._id)`; success `setShowForm(false)`, `message.success(response.data.message)`, refetch.
- File open/download: "File" column `<a href={record.files} target="_blank" rel="noopener noreferrer" download>` (193).

##### 6.6 antd components & table
- Counts: `Table` ×1, `Button` ×3, `Popconfirm` ×1; `message.info` ×4, `message.error` ×7, `message.success` ×1. Plus `next/image` ×1.
- Table (318-325): `dataSource={allTasks}`, `pagination={true}` (antd default: 10 per page, size changer auto when >50 rows, client-side), `scroll={{ y: 1200 }}`; no rowKey/sorter/filter.
- Columns (verbatim): `'No'` (width 80, fixed `'left'`, `index + 1` — restarts at 1 on each page); `"File"` (fixed left, folder icon link); `"Date"` (`date`, `getDateFormat`); `"Client Name"` (`["client","clientName"]`); `"Client Email"` (`["client","email"]`); `"Client Mobile"` (`["client","mobile"]`); `"Assigned To"` (`["assignedTo","firstName"]`); `"Assigned By"` (`["assignedBy","firstName"]`); `"Status"` (`["salesStatus","name"]`); `"Remarks"` (key `'15'`, ellipsis div `width:'75%'`); `'Action'` (fixed right, width 150).

##### 6.7 Forms & fields in page
| Form | Label | name | Input component | Validation today | KIND | Red flag |
|---|---|---|---|---|---|---|
| (table) | (pagination size changer, antd default) | — | antd Pagination Select (implicit, appears when total > 50) | n/a | select | implicit control; client-side only |

##### 6.8 Upgrade hazards
- `next/image` with `priority` inside every table row (195-202) — many preloads.
- moment via `getDateFormat` (213).
- Static `message` (63, 70, 82, 87, 103, 107, 110, 120, 124, 127, 153, 160).

##### 6.9 Quirks
- ADMIN LOAD THROWS: line 64 `console.log(alltasks, 'AllTasks');` references undefined `alltasks` (state is `allTasks`) → `ReferenceError` inside `.then` AFTER `setAllTasks` and `message.info` → falls into `.catch` → `message.error(err)` with the ReferenceError object. Net effect for admin: table populates, an info toast AND an error toast appear on every load.
- `useEffect` keyed on `[taskRecord]` (139) → clicking Edit refetches clients, statuses and tasks (3 requests, 3+ toasts) every time.
- On mount: toasts `Got All The Clients`, `Got All The Status`, plus `response.data.message`.
- `SetLoading(true)` dispatched after the response (61, 80, 150).
- `message.error(err)` with Error object (70, 87).
- Unused `taskId` (55).
- Missing date shows today (moment).

##### 6.10 UI strings (verbatim)
- `Add Task`; toasts `Got All The Clients`, `Got All The Status`; alt `Folder Logo`; column titles above; Popconfirm text.

---

#### 7. `src/app/sales-tasks/status/page.js` (176 lines)

##### 7.1 Route / type / export
- Route: `/sales-tasks/status`; `"use client"` line 1; `function Status()` (14); `export default Status` (177).

##### 7.2 Components rendered
- `{SalesStatusForm}` (`../../../components/SalesStatusForm`, line 4) — 167-172: `showForm`, `setShowForm`, `reloadData={()=>getAllStatus()}`, `statusRecord`. Signature matches; PUT `/api/sales-tasks/status` vs POST by `if (statusRecord)` (`SalesStatusForm.js:32`).
- `Loader` from `Loaders` (9) — rendered 140.
- antd: `Table`, `Button`, `Popconfirm`, `message`.

##### 7.3 Who sees it
- No role checks. Sidebar admin only (`:129`, `'Sales Status'`).

##### 7.4 Data fetching
| # | Method + endpoint | Mechanism | Lines |
|---|---|---|---|
| 1 | `GET /api/sales-tasks/status` | axios in `getAllStatus`, `useEffect([])` | 25-41, 42-48 |
| 2 | `DELETE /api/sales-tasks/status/${statusId}` | axios in `handleDelete` | 52-74 |

##### 7.5 Actions
- Create `Add status` (142-148); Edit pencil (114-121) → `setStatusRecord(record)`, `setShowForm(true)`; Delete Popconfirm (123-132).

##### 7.6 antd components & table
- Counts: `Table` ×1, `Button` ×3, `Popconfirm` ×1; `message.info` ×1, `message.error` ×2, `message.success` ×1.
- Table (153-161): `dataSource={allStatus}`, `pagination={false}`, `scroll={{ y: 1200 }}`.
- Columns: `'S.No'`; `"Status Name"` (`name`, render `text?.toUpperCase()` in a span); `"Slug"`; `"Description"`; `'Action'` (fixed right, width 150).

##### 7.7 Forms & fields in page
None.

##### 7.8 Upgrade hazards
- Static `message` (30, 36, 58, 66). Nothing else.

##### 7.9 Quirks
- Status names displayed UPPER-CASED (88) — display-only transform; stored value unchanged.
- `SetLoading(true)` after response (28, 57).
- `message.error(err)` with object on load failure (36).
- Delete has no `.catch`; rejection goes to the outer `try/catch` → `message.error(error?.message)`.
- Add does not reset `statusRecord` → UPDATE after an edit.

##### 7.10 UI strings (verbatim)
- `Add status` (lower-case s); toast `Status List Refreshed`; titles `"Status Name"`, `"Slug"`, `"Description"`.

---

#### 8. `src/app/states/page.js` (163 lines)

##### 8.1 Route / type / export
- Route: `/states`; `"use client"` line 1; `function State()` (16); `export default State` (164).

##### 8.2 Components rendered
- `{StateForm}` (4) — 148-152: `showForm`, `setShowForm`, `reloadData`. Signature matches.
- `{StateEditForm}` (5) — 154-159: `showEditForm`, `setShowEditForm`, `reloadData`, `stateRecord`. Signature matches.
- `Loader` from `Loaders` (12) — rendered 121.
- antd: `Table`, `Button`, `Popconfirm`, `message`.

##### 8.3 Who sees it
- No role checks. Sidebar admin only (`:154`, `'States '`).

##### 8.4 Data fetching
| # | Method + endpoint | Mechanism | Lines |
|---|---|---|---|
| 1 | `GET /api/states` | axios in `getAllStates`, `useEffect([])` | 26-42, 43-47 |
| 2 | `DELETE /api/states/${stateId}` | axios in `handleDelete` | 51-69 |

- This is the one page here that sets `SetLoading(true)` BEFORE the request (27) and false in `.then`/`.catch` (31, 36). Delete does not touch loading.

##### 8.5 Actions
- Create `Add State` (123-129) → `StateForm`; Edit pencil (96-102) → `StateEditForm`; Delete Popconfirm (104-113).

##### 8.6 antd components & table
- Counts: `Table` ×1, `Button` ×3, `Popconfirm` ×1; `message.info` ×1, `message.error` ×2, `message.success` ×1.
- Table (134-142): `dataSource={allStates}`, `pagination={false}`, `scroll={{ y: 1200 }}`.
- Columns: `'S.No'`; `"State Name"` (`name`); `'Action'` (fixed right, width 150).

##### 8.7 Forms & fields in page
None.

##### 8.8 Upgrade hazards
- `import { useRouter, useParams } from "next/navigation"` (8) — both UNUSED (drop in rebuild).
- Static `message` (32, 38, 56, 63).

##### 8.9 Quirks
- `message.error(err)` with object (38).
- Delete success calls `setShowForm(false)` (57) though delete is unrelated to the add form.

##### 8.10 UI strings (verbatim)
- `Add State`; toast `States List Refreshed`; title `"State Name"`; Popconfirm text.

---

#### 9. `src/app/status/page.js` (175 lines)

##### 9.1 Route / type / export
- Route: `/status`; `"use client"` line 1; `function Status()` (11); `export default Status` (176).

##### 9.2 Components rendered
- `{StatusForm}` (4) — 166-171: `showForm`, `setShowForm`, `reloadData`, `statusRecord`. Signature matches; PUT `/api/status` vs POST by `if (statusRecord)` (`StatusForm.js:32`).
- `Loader` from `Loaders` (9) — rendered 139.
- antd: `Table`, `Button`, `Popconfirm`, `message`.

##### 9.3 Who sees it
- No role checks. Sidebar admin only (`:113`).

##### 9.4 Data fetching
| # | Method + endpoint | Mechanism | Lines |
|---|---|---|---|
| 1 | `GET /api/status` | axios in `getAllStatus`, `useEffect([])` | 20-36, 40-43 |
| 2 | `DELETE /api/status/${statusId}` | axios in `handleDelete` | 47-70 |

##### 9.5 Actions
- Create `Add status` (141-147); Edit pencil (114-120); Delete Popconfirm (122-131).

##### 9.6 antd components & table
- Counts: `Table` ×1, `Button` ×3, `Popconfirm` ×1; `message.info` ×1, `message.error` ×2, `message.success` ×1.
- Table (152-160): `dataSource={allStatus}`, `pagination={false}`, `scroll={{ y: 1200 }}`.
- Columns: `'S.No'`; `"Status Name"` (raw — NOT upper-cased here, unlike sales status); `"Slug"`; `'Departments'` (`dataIndex: 'department'`, raw string — model `src/models/Status.js:17-19` is `type: String`); `"Description"`; `'Action'` (fixed right, width 150).

##### 9.7 Forms & fields in page
None.

##### 9.8 Upgrade hazards
- Static `message` (25, 31, 53, 61).

##### 9.9 Quirks
- `SetLoading(true)` after response (23, 52).
- `message.error(err)` object (31).
- Add does not reset `statusRecord` → UPDATE after an edit.
- These statuses are also merged into the Tasks status filter (see 12.4 #6).

##### 9.10 UI strings (verbatim)
- `Add status`; toast `Status List Refreshed`; titles `"Status Name"`, `"Slug"`, `'Departments'`, `"Description"`.

---

#### 10. `src/app/tasks/Search/page.js` (723 lines)

##### 10.1 Route / type / export
- Route: `/tasks/Search` (capital S) — exists as a route because the file is `page.js`, but it is designed as a CHILD COMPONENT imported by `src/app/tasks/page.js:19` (`import Search from "./Search/page"`).
- `"use client"` line 1; `function Search({...props})` (10); `export default Search` (724).
- Props destructured (line 10, verbatim order): `allTasks, users, allStatus, setSearchEmail, searchEmail, setSearchName, searchName, setSearchPhone, searchPhone, setSelectedExperienceIn, setSearchSourcedFrom, searchSourcedFrom, handleReset, setSearchAssignedTo, searchAssignedTo, setSearchAssignedBy, searchAssignedBy, setSearchStatus, searchStatus, setSearchClients, searchClients, setSearchLocation, searchLocation, selectedExperienceIn, selectedCurrentOrganisation, setSelectedCreatedDate, setSelectedUpdatedDate, selectedCreatedDate, selectedUpdatedDate, setSelectedCurrentOrganisation, setSelectedCurrentCtc, selectedCurrentCtc, selectedCreatedDateRange, setSelectedCreatedDateRange, selectedUpdatedDateRange, setSelectedUpdatedDateRange`.
- When opened directly as the `/tasks/Search` route, Next passes only `params`/`searchParams`; every setter prop is `undefined` → typing in any box throws `TypeError: setX is not a function`; Reset does nothing.

##### 10.2 Components rendered
- antd only: `Row`, `Col`, `Input` (type="date"), `AutoComplete`, `Button`. No src/components.
- Imported but unused: `Divider`, `Modal`, `Table`, `Anchor`, `Popconfirm`, `Upload`, `Space`, `SearchOutlined` (`@ant-design/icons`), `getDateFormat`, `getDateMonthYearFormat`, `getMonthYearFormat` (`../../../utils/helpers`). `DatePicker` used only for `const { RangePicker } = DatePicker` (20); the RangePicker JSX is commented out (194-219).

##### 10.3 Who sees it
- No role checks in the component itself; rendered by `/tasks` for both roles.
- Option lists are role-filtered: "Assigned By" options = users with `userType === "employer"` (332); "Assigned To" options = users with `userType === "employee" && activeStatus === "active"` (364).

##### 10.4 Data fetching
| # | Method + endpoint | Mechanism | Lines |
|---|---|---|---|
| 1 | `GET /api/cities` | `Promise.all` in `useEffect([])` | 115-137 |
| 2 | `GET /api/states` | same | 121 |
| 3 | `GET /api/clients` | same | 122 |
| 4 | `GET /api/experiences` | same | 123 |

- Success sets `allCities`, `allStates`, `allClients`, `allExperiences` from `.data.data`; failure `console.log(err)` + `message.error(err.message)` (any one failure drops all four).
- Filtering itself is NOT fetched here — each control calls a parent setter; the parent (`tasks/page.js:156-158`) refetches on every change.

##### 10.5 Actions
- Filter by: created date, updated date, name, email, phone, assigned by, assigned to, client, location, status, sourced from, experience-in, current organisation, current CTC.
- `Reset` button (717) → parent `handleReset`.
- No create/edit/delete/export.

##### 10.6 antd components
- Counts (rendered): `Row` ×3, `Col` ×15, `Input` ×2, `AutoComplete` ×12, `Button` ×1; `message.error` ×1. (Commented-out JSX holds 1 Row, 6 Col, 4 AutoComplete, 2 RangePicker — not rendered.)
- Layout: `<Row> <h4>Filters:</h4></Row>`, then a Row of 2 date Cols (`span={4}`, `className="mx-2"`), then one Row of 13 Cols (`span={4}`) each with an AutoComplete `style={{width:'350px', margin:'0 8px 8px 0',}}` and finally the Reset Col. Note `span={4}` cols with 350px-wide inputs overflow their grid cells (visual overlap/wrapping in current UI).
- Every AutoComplete uses the same `filterOption`: case-insensitive substring on `option.value` when it is a string (except CTC — see quirks — and Experience In which calls `option.value.toUpperCase()` without the type guard).

##### 10.7 Forms & fields (filter panel; no antd `<Form>` element — plain controlled inputs)
| Form | Label (verbatim JSX text) | name / bound state | Input component | Validation today | KIND | Red flag |
|---|---|---|---|---|---|---|
| Task filters | `<span> Created Date:</span>` | `selectedCreatedDate` → query `selectedCreatedDate` | antd `Input type="date"` (167-174) | none (no min/max) | date | native date input outside a shared library; sends raw `YYYY-MM-DD`; refetch on every change; console.log shows stale value |
| Task filters | `<span> Updated Date:</span>` | `selectedUpdatedDate` → query `selectedUpdatedDate` | antd `Input type="date"` (180-189) | none | date | same; also `moment(selectedUpdatedDate)` console.log with stale value |
| Task filters | `<label> Name: </label>` | `searchName` → `searchName` | `AutoComplete` (230-253), placeholder `'Ente your Month here'`, options = distinct-ish `allTasks[].candidateName` excluding `"nil"`/`"NIL"`/`"Nil"` | none | name | no length cap; no trim/collapse; refetch per keystroke (no debounce); options only from CURRENT page of tasks; placeholder text is misleading (keep verbatim) |
| Task filters | `<label> Email: </label>` | `searchEmail` | `AutoComplete` (259-286), placeholder `"Enter email to filter"`, options `allTasks[].candidateEmail` | none | email | no cap; no lower-casing; per-keystroke fetch |
| Task filters | `<label> Phone: </label>` | `searchPhone` | `AutoComplete` (293-317), placeholder `"Enter phone to filter"`, options `allTasks[].candidatePhone` | none | phone | NO digit typing filter, no cap, no separator stripping; per-keystroke fetch |
| Task filters | `<label>Assigned By: </label>` | `searchAssignedBy` | `AutoComplete` (323-345), placeholder `"Enter assigned by to filter"`, options = employer users' `email` | none | email | free text accepted (not restricted to options); no cap |
| Task filters | `<label>Assigned To : </label>` | `searchAssignedTo` | `AutoComplete` (351-374), placeholder `"Enter assigned to to filter"`, options = active employees' `email` | none | email | free text accepted; no cap |
| Task filters | `<label> Clients: </label>` | `searchClients` | `AutoComplete` (380-404), placeholder `'Enterclient name to filter'`, options `allClients[].clientName` | none | name | no cap; free text |
| Task filters | `<label> Location: </label>` | `searchLocation` | `AutoComplete` (411-433), placeholder `'Enter the location to filter'`, options = `allStates.concat(allCities)[].name` | none | free text | no cap; duplicate names (state vs city) possible |
| Task filters | `<label> Status: </label>` | `searchStatus` | `AutoComplete` (440-464), placeholder `'Enter the status to filter'`, options `allStatus[].name` (API statuses + 41 hard-coded labels from `tasks/page.js:206-248`) | none | select | option `key: status._id` is `undefined` for the 41 hard-coded entries → duplicate React keys; free text accepted |
| Task filters | `<label> Sourced From: </label>` | `searchSourcedFrom` | `AutoComplete` (469-493), placeholder `"Enter Sourced From name to filter"`, options = `sourcedFrom[].name`; `onSelect` maps name → slug `value`; NO `onChange` | none | select | typed text sends the raw label, a chosen option sends the slug (two shapes for one param); after selection the box shows the slug (e.g. `hirect`), not the label; `"Phifer Database"` maps to `" phifer_database"` (leading space) |
| Task filters | `<label> Experience In: </label>` | `selectedExperienceIn` = `{id, name}` → query `selectedExperienceIn` = `id` | `AutoComplete` (557-578), placeholder `"Enter Experience name to filter"`, options `allExperiences[]` (`value: name`, `key: _id`) | none | select | typing sets `{id:'', name}` → sends empty id (no filtering) but still triggers a refetch per keystroke; `filterOption` calls `option.value.toUpperCase()` without a string guard (crash if an experience has no name) |
| Task filters | `<label>Current Organisation: </label>` | `selectedCurrentOrganisation` | `AutoComplete` (584-608), placeholder `"Enter Sourced Fron name to filter"`, options `allTasks[].CurrentOrganisation` | none | name | no cap; placeholder copy-pasted (keep verbatim); per-keystroke fetch |
| Task filters | `<label> Current CTC: </label>` | `selectedCurrentCtc` | `AutoComplete` (615-637), placeholder `"Enter CTC to filter"`, options = `ctc[].value` (`nil`, `fresher`, `1`…`30`, `thirtyLakhsPlus`) | none | select | options DISPLAY the raw codes, not the `name` labels; `filterOption` reads `option.name` (undefined) → expression is always `true` → no filtering; free text accepted; amount-like value with no numeric rule |

Field count: 14 (2 date, 12 autocomplete). All hard-coded option arrays are reproduced byte-exact in Appendix A.

##### 10.8 Upgrade hazards
- A `page.js` default export used as a reusable component with custom props (imported by `tasks/page.js:19`). In Next 15/16 page props are `{ params: Promise, searchParams: Promise }`; this file must move to `src/components/…` in the rebuild.
- `moment` direct import (7) used only in a console.log (185).
- `const { RangePicker } = DatePicker` (20) and `handleCreatedDateChange`/`handleUpdatedDateChange` (139-157) call `.format('DD-MM-YY')` on dayjs values — dead code (RangePicker commented out).
- Static `message` (132).
- Option objects carry a non-standard `width: 80` property (passed through to DOM option props).

##### 10.9 Quirks
- Every keystroke in any box triggers a full `/api/tasks` refetch in the parent (no debounce, no abort → out-of-order responses can win).
- Changing a filter does NOT reset the parent `currentPage` → filtering while on page N can show an empty page.
- Name/Email/Phone/Current Organisation suggestions come from the currently loaded page of tasks only (≤ pageSize rows), with duplicates.
- Parent passes `setSearchMonth` and `setSearchLastOrganisation` — not destructured here, so `searchMonth` is never set from the UI (always `''`) and there is no "last organisation" filter.
- Date inputs bind single dates; range state (`selectedCreatedDateRange` etc.) is wired but no UI sets it.

##### 10.10 UI strings (verbatim)
- Heading `Filters:`; button `Reset`.
- Labels: use the verbatim JSX in the "Label" column of 10.7 (leading/trailing spaces inside `<label>`/`<span>` are part of the source text, e.g. `<label>Assigned To : </label>`).
- Placeholders exactly as in the table (including `'Ente your Month here'`, `'Enterclient name to filter'`, `"Enter Sourced Fron name to filter"`).

---

#### 11. `src/app/tasks/admin/page.js` (656 lines) — BROKEN ROUTE

##### 11.1 Route / type / export
- Route: `/tasks/admin`; `"use client"` line 1; `export default function Tasks()` (15). Not linked from any menu.

##### 11.2 Components rendered
- `TaskFormAdmin` (`../../../components/TaskFormAdmin`, line 4) — rendered 604-612 when `showTaskForm`, props `showTaskForm`, `setShowTaskForm`, `task={updateTask}`, `reloadData={getAllTasks}`. PROP MISMATCH: component signature is `TaskFormAdmin({ showAdminTaskForm, setAdminShowTaskForm, reloadData})` (`TaskFormAdmin.js:13`) with `open={showAdminTaskForm}` (`:224`) → the modal is never visible from this page; `task` is ignored.
- Native `<img>` for file thumbnails and image modal.
- Static image imports (8-10): `fileview` (`public/assets/fileview.png`), `fallback` (`public/assets/fallback.png`), `folders` (`public/assets/004-folders.png`) — all files exist; only `fallback` is used.
- `AnchorLink` deep import `antd/es/anchor/AnchorLink` (12) — unused.
- antd: `Button`, `Divider`, `Modal`, `Table`, `message`, `Anchor`, `Popconfirm`, `Upload` (3).

##### 11.3 Who sees it
- Reads `const { currentuser } = useSelector((state) => state.users)` (19) — LOWER-CASE `currentuser`, but the slice field is `currentUser` → always `undefined`.
- `itsAdmin = currentuser?.role==="owner"` (35) → always `false`; `isEmployee = currentuser?.role === "employee"` (545) → always `false`. (Also: the user model elsewhere uses `userType`, not `role`.)
- Effect: toolbar `{!isEmployee && …}` (552) always shows; `dataSource={itsAdmin? allTasks: allTasksByUser}` (594) always picks `allTasksByUser` (never loaded → empty).

##### 11.4 Data fetching
| # | Method + endpoint | Payload | Mechanism | Lines | Reached? |
|---|---|---|---|---|---|
| 1 | `GET /api/tasks` | — | axios in `getAllTasks`, `useEffect([])` | 80-98, 118-122 | yes (result unused by table) |
| 2 | `GET /api/tasks` | — | axios in `getAllTasksByUser` | 99-117 | never called |
| 3 | `DELETE /api/tasks/${taskId}` | — | axios in `handleDelete` | 124-144 | via Popconfirm |
| 4 | `PUT /api/task-management//update-task-from-csv` (double slash) | `{ parsedData }` (XLSX rows) | axios in `handleFileUpload` | 240-263 | never (UI commented 564-568; `XLSX` not imported, `xlsx` not in package.json) |

##### 11.5 Actions
- `Add Task` (554-561) → `setShowTaskForm(true)` → TaskFormAdmin (never opens, see 11.2).
- `Export as CSV` (562) → `handleExportCSV` (268-285): builds CSV from `tasks` state (never set → header-only file `Name,Email`), downloads `exported-data.csv` via `document.createElement('a')` + `URL.createObjectURL`.
- Row edit `Button type="primary" style={{ background: "#4588fb" }}` (510-517) → `setUpdateTask(record)`, `setShowTaskForm(true)`.
- Row view `Button type="primary" style={{ background: "#feae44" }} href={`/uploads/${record?.fileName}`} target="_blank"` (519-521).
- Row delete Popconfirm (525-534) `Are you sure you want to delete this record?` `Yes` `No`.
- File thumbnail click → `handleImageClick(record.files)` → image `Modal` (614-619).
- `TASK DETAILS` modal (622-652) — `showViewTaskDesc` is never set true (dead).
- Upload CSV/XLSX — commented out.

##### 11.6 antd components & table
- Counts (rendered): `Table` ×1, `Button` ×5, `Popconfirm` ×1, `Modal` ×2, `Divider` ×1; `message.info` ×2, `message.error` ×5, `message.success` ×2. (Commented JSX holds 3 more Buttons + 1 Upload.)
- Table (590-602): `rowClassName="custom-row"`, `rowSelection={rowSelection}` (UNDEFINED identifier), `columns`, `dataSource={itsAdmin? allTasks: allTasksByUser}`, `pagination={true}`, `rowKey="_id"`, `scroll={{ y: 450 }}`, `onChange={tableOnChange}` (console.log only).
- Columns (verbatim):
  | Title | dataIndex | features |
  |---|---|---|
  | `'No'` | — | width 80, fixed left, `index + 1` |
  | `"File"` | `files` | fixed left; `<img src={record? record.files : fallback} alt={record.name} style={{ width: '50px', cursor: 'pointer' }}>` click → image modal |
  | `"Name"` | `candidateName` | `filters: [{ text: 'Joe', value: 'Joe' }]`, `filterMode: 'tree'`, `filterSearch: true` (declared twice), `filterMultiple: false`, `onFilter: record.candidateName.startsWith(value)`, `sorter` by `.length` |
  | `"C-Email"` | `candidateEmail` | `sorter` localeCompare |
  | `"Interview Date"` | `interviewDate` | `sorter` by Date; `getDateFormat` |
  | `"C-Phone"` | `candidatePhone` | key `'2'` |
  | `"Clients"` | `["clientName","clientName"]` | — |
  | `"Remarks"` | `remarks` | ellipsis div width 75% |
  | `"Assigned By"` | `["assignedBy","email"]` | key `'email'` |
  | `"Assigned To"` | `["assignedTo","email"]` | key `'email'` (DUPLICATE) |
  | `"Created At"` | `createdAt` | `getDateFormat` |
  | `'Action'` | — | fixed right, width `'200px'`; edit / view / delete |

##### 11.7 Forms & fields in page
| Form | Label | name | Input component | Validation today | KIND | Red flag |
|---|---|---|---|---|---|---|
| (table) | Row selection checkbox | `rowSelection` | antd Table rowSelection | — | checkbox | references an undefined variable → crashes the page |
| (table) | `"Name"` column filter | `candidateName` filter | antd Table filter dropdown (tree, with search box) | — | name | hard-coded single option `'Joe'`; `startsWith` is case-sensitive; client-side only |
| (table) | (pagination size changer, antd default) | — | antd Pagination Select (implicit) | — | select | implicit |

##### 11.8 Upgrade hazards
- `antd/es/anchor/AnchorLink` deep import (12) — internal path; breaks when antd is removed (and is fragile across antd minors).
- Static image imports of `public/` files via relative path `../../../../public/...` (8-10).
- `<img src={fallback}>` passes a `StaticImageData` OBJECT as `src` (310, 618) → renders `src="[object Object]"`; should be `fallback.src`.
- `document.createElement` / `URL.createObjectURL` (280-281) — client handler only (fine) but object URL never revoked.
- `FileReader` + undeclared `XLSX` global (242-248).
- `const { Link } = Anchor` (22) unused.
- Static `message` throughout; `message.error(err)` with object (137).
- `.map` without `key` in TASK DETAILS modal (640-648).

##### 11.9 Quirks (this route cannot be rebuilt "faithfully" without a decision)
- RENDER CRASH: `rowSelection={rowSelection}` (592) — no `rowSelection` identifier exists in the file (grep confirms single occurrence) → `ReferenceError: rowSelection is not defined` during render → the route shows the Next error screen. Everything below is what the code *would* do if that line were fixed.
- `currentuser` typo → role logic dead; table always empty.
- `handleDelete` success path calls `setShowForm(false)` (130) — `setShowForm` is not defined in this file → ReferenceError inside `.then` → `.catch` → `message.error(err)` (object); the list is not refreshed although the server delete succeeded.
- TaskFormAdmin prop mismatch → Add/Edit modals never open.
- Export CSV always header-only.
- RECOMMENDATION FOR PLAN: escalate — this route is unreachable from the UI and non-functional; propose dropping it (or folding into `/tasks`) rather than reproducing the crash.

##### 11.10 UI strings (verbatim)
- Buttons `Add Task`, `Export as CSV`; Modal title `TASK DETAILS`; toasts `Tasks List Refreshed`, `An error occurred while updating the database.`, `No file selected.`; column titles above; filter option `Joe`; CSV header `Name`,`Email`; download filename `exported-data.csv`.

---

#### 12. `src/app/tasks/page.js` (768 lines) — main Tasks screen (both roles)

##### 12.1 Route / type / export
- Route: `/tasks`; `"use client"` line 1; `export default function Tasks()` (22).

##### 12.2 Components rendered
- `Search` from `./Search/page` (19) — rendered 628-667 inside `<div className="py-5">` with ~38 props (see 10.1). Passes `setSearchMonth` (629) and `setSearchLastOrganisation` (646) which Search does not accept.
- `TaskForm` from `../../components/taskForm` (5) — rendered when `showTaskForm` (701-708): `showTaskForm`, `setShowTaskForm`, `task={updateTask}`, `reloadData={fetchFilteredTasks}`. Signature matches (`taskForm.js:16`). This is the EDIT form for every role.
- `TaskFormEmployee` from `../../components/taskFormEmployee` (18) — rendered when `showEmployeeTaskForm` (710-717): `showEmployeeTaskForm`, `setShowEmployeeTaskForm`, `task={updateTask}`, `reloadData`. Signature matches.
- `TaskFormAdmin` (13) — always mounted (719-723): `showAdminTaskForm`, `setAdminShowTaskForm`, `reloadData`. Signature matches.
- `TaskBulkAssignForm` from `../../components/TaskBulkAssigForm` (20; file name typo `Assig`) — always mounted (725-731): `showBulkAssignTaskForm`, `setShowBulkTaskAssignForm`, `rowBulkSelectedIds`, `users`, `reloadData`. Component also accepts `getAllTasks` (not passed).
- `next/image` `Image` (12) — File column icons.
- `Loaders` imported (17) but NEVER rendered; `loading` selected (52) but unused.
- Static image imports (7-10): `fileview` (`public/assets/fileview.png`), `fallback` (`public/assets/fallback.png`), `folders` (`public/uploads/004-folders.png`), `docs` (`public/assets/003-documentation.png`) — only `fallback` is used.
- antd (3): `Button, Divider, Modal, Table, message, Anchor, Popconfirm, Upload, Row, Col, AutoComplete, Input, Space, Form, Select` — used: Button, Divider, Modal, Table, message, Popconfirm, (Anchor only destructured). Unused: Upload, Row, Col, AutoComplete, Input, Space, Form, Select; `SearchOutlined` (4) unused.

##### 12.3 Who sees it
- `isAdmin = currentUser?.userType === "employer"` (76). `isEmployee` (77) and `isSalesDept` (79-84: department in `sales|marketing|telesales|telemarketing|bpo`) are computed but UNUSED.
- Role branches (file:line):
  | Line | Admin | Non-admin |
  |---|---|---|
  | 95-99, 139-143 | `GET /api/tasks?…` (all tasks) | `GET /api/tasks/${currentUser._id}?…` (own tasks) |
  | 542-551 | delete Popconfirm per row | no delete |
  | 579-588 | `Add Task` → TaskFormAdmin | — |
  | 590-599 | — | `Add Task emp` → TaskFormEmployee |
  | 601-605 | `Export as CSV` | — |
  | 607-618 | `Edit Selected` (when ≥1 row selected) → TaskBulkAssignForm | — |
  | 620-624 | `Delete Selected` (when ≥1 row selected) | — |
- Both roles: Search filter panel, edit pencil per row (→ TaskForm), row-selection checkboxes (shown to non-admins too but no bulk buttons for them).
- Sidebar: admin `'All Tasks'` (`:134`), employee `'Tasks'` (`:194`).

##### 12.4 Data fetching
| # | Method + endpoint | Query / body | Mechanism | Lines |
|---|---|---|---|---|
| 1 | `GET /api/tasks?page=${page}&limit=${limit}` (admin) / `GET /api/tasks/${taskId}?page=…&limit=…` (non-admin; `taskId = currentUser._id`, line 86) | `page`=currentPage (1), `limit`=pageSize (50) | axios `getAllTasks`, mount `useEffect([])` | 88-111, 265-270 |
| 2 | `GET /api/tasks?${params}` (admin) / `GET /api/tasks/${taskId}?${params}` | `URLSearchParams`: `page, limit, searchName, searchEmail, searchPhone, searchAssignedTo, searchAssignedBy, searchStatus, searchLocation, searchClients, searchMonth, searchSourcedFrom, selectedExperienceIn (=selectedExperienceIn?.id), selectedCurrentOrganisation, selectedCurrentCtc, selectedCreatedDate, selectedUpdatedDate` (empty string when unset) | axios `fetchFilteredTasks`, `useEffect` with 21 deps (158) | 113-158 |
| 3 | `GET /api/users/allusers` | — | axios `getAllUsers`, mount effect | 193-204 |
| 4 | `GET /api/status` | — | axios `getAllStatus`, mount effect; result merged with hard-coded `allAdminStatus` (41 labels, `.trim()`ed) → `allStatus` | 206-263 |
| 5 | `GET /api/states` | — | axios `getAllStates`, mount effect (result `allStates` never used) | 180-191 |
| 6 | `DELETE /api/tasks/${taskId}` | — | axios `handleDelete` via Popconfirm | 272-283 |
| 7 | `DELETE /api/tasks` | body `{ taskIds }` (= selected row `_id`s) | `axios.request({ method: 'DELETE', url: '/api/tasks', data: { taskIds } })` in `handleBulkDelete` after native `confirm()` | 285-303 |
| 8 | `PUT /api/tasks` | `{ taskIds, assignedTo: selectedAssignedTo, taskStatus: 'pending' }` | `handleBulkAssign` — NEVER CALLED (dead; bulk assign is done inside TaskBulkAssignForm) | 558-574 |
| 9 | `PUT /api/task-management//update-task-from-csv` | `{ parsedData }` | `handleFileUpload` — NEVER CALLED; `XLSX` undefined | 318-339 |
| + | (via Search child) `GET /api/cities`, `/api/states`, `/api/clients`, `/api/experiences` | — | see 10.4 | — |

- Server response shape consumed: `{ data, total, page, totalPages, message }` (100-105, 145-147). `/api/tasks` route parses `page` with `parseInt` (`src/app/api/tasks/route.js:158`), so `setCurrentPage(response.data.page)` stays numeric.

##### 12.5 Actions
- Create: `Add Task` (admin → TaskFormAdmin) / `Add Task emp` (non-admin → TaskFormEmployee with `task={updateTask}`, i.e. last-edited task if any).
- Edit: per-row `Button` with `<span className="ri-pencil-line">` (534-541) → `setUpdateTask(record)`, `setShowTaskForm(true)` → TaskForm.
- Delete (admin): Popconfirm (543-550) `Are you sure you want to delete this record?` `Yes` `No`.
- Bulk select: `rowSelection.onChange` → `setRowBulkSelectedIds(keys)`, `setShowBulkAssign(keys.length >= 1)` (688-692).
- Bulk edit/assign (admin): `Edit Selected` `type="primary" style={{ background: '#ffbc08' }} className="ri-pencil-line"` → TaskBulkAssignForm.
- Bulk delete (admin): `Delete Selected` `type="primary" danger className="ri-delete-bin-line"` → native `confirm('Delete Selected Data Are You Sure?')` → `DELETE /api/tasks`.
- Export (admin): `Export as CSV` `type="primary" style={{ background: '#178048' }}` → `handleExportCSV` (341-354) builds from `tasks` state (NEVER set → header-only `Name,Email`) → downloads `exported-data.csv`.
- Filter/search: Search panel (section 10) + server pagination; `Reset` → `handleReset` (160-178).
- Open/download file: File column `<a href={record?.files} target="_blank" rel="noopener noreferrer" download>`.
- Image modal (733-735) and `TASK DETAILS` modal (737-765) are never opened (`handleImageClick` unused; `showViewTaskDesc` never set true).

##### 12.6 antd components & table
- Counts (rendered): `Table` ×1, `Button` ×7, `Popconfirm` ×1, `Modal` ×2, `Divider` ×1; `message.info` ×5, `message.error` ×10, `message.success` ×4. Plus `next/image` ×1, native `<img>` ×2.
- Table (672-697): `rowClassName="custom-row"`, `columns`, `dataSource={allTasks}`, `onChange={handleTableSearchAndPageSize}` (sets `currentPage`, `pageSize` from pagination), `bordered`, `size="small"`, `align="left"` (not a Table prop), `pagination={{ current: currentPage, pageSize: pageSize, total: totalTasks }}` (SERVER-SIDE; default pageSize 50; antd shows the size changer because total > 50), `scroll={{ y: 1200, x: 'max-content' }}`, `loading={tableLoader}`, `rowKey="_id"`, `rowSelection={{ onChange, getCheckboxProps: record => ({ name: record.name }) }}` (uncontrolled; `selectedRowKeys` state exists but is not passed).
- Columns (titles verbatim):
  | Title | dataIndex | width | features / render |
  |---|---|---|---|
  | `'No'` | — | 80, fixed left | `((currentPage - 1) * pageSize) + index + 1` |
  | `"File"` | `files` | 80, fixed left | icon by extension of `text.split('?')[0]`: `record.manualTask` → `/uploads/manual.png`; `pdf` → `/uploads/pdf.png`; `doc`/`docx` → `/uploads/default.png`; `jpg,jpeg,png,gif,webp,avif` → `/uploads/images.png`; else `/uploads/folder.png`; `<Image … alt="Folder Logo" width={40} height={40} priority />` inside download link |
  | `"Name"` | `candidateName` | 80 | `text \|\| '-'`; sorter `localeCompare` |
  | `"Email"` | `candidateEmail` | 80 | `\|\| '-'`; sorter `localeCompare` |
  | `"Phone"` | `candidatePhone` | 80 | `\|\| '-'`; sorter by string LENGTH |
  | `"Interview Date"` | `statusInterviewDate` | 80 | sorter by Date; `text ? getDateMonthYearFormat(text) : '-'` |
  | `"Clients"` | `['client','clientName']` | 80 | `\|\| '-'` |
  | `"Location"` | `candidateLocation` | 80 | `\|\| '-'` |
  | `"Current Ctc"` | `currentCtc` | 80 | `\|\| '-'` |
  | `"Experienced In"` | `['experienceIn','name']` | 80 | `\|\| '-'` |
  | `"Current Organisation"` | `CurrentOrganisation` (capital C) | 80 | `\|\| '-'` |
  | `"Sourced From"` | `sourcedFrom` | 80 | `\|\| '-'` |
  | `"Status"` | `taskStatus` | 80 | ellipsis div (75%) or `'-'` |
  | `"Assigned By"` | `["assignedBy","email"]` | 80 | `\|\| '-'` |
  | `"Assigned To"` | `["assignedTo","email"]` | 80 | `\|\| '-'` |
  | `"Created At"` | `createdAt` | — | `text ? getDateFormat(text) : "-"` |
  | `"Updated At"` | `updatedAt` | — | `getDateFormat`; sorter by Date; `onFilter` (en-GB date compare) but NO `filters` → inert |
  | `'Action'` | — | `width: 80` then `width: '150px'` (duplicate key; `'150px'` wins), fixed right | edit (all) + delete Popconfirm (admin) |
- All sorters are client-side over the current server page only.

##### 12.7 Forms & fields in page
No antd `<Form>` (Form/Input/Select/AutoComplete imported but unused). Filter fields are in the Search child (section 10.7 — 14 fields). Page-owned controls:
| Form | Label | name | Input component | Validation today | KIND | Red flag |
|---|---|---|---|---|---|---|
| (table) | Row selection checkbox (header + per row) | `rowBulkSelectedIds` | antd Table `rowSelection` | — | checkbox | uncontrolled; selection not cleared after bulk delete/assign; visible to non-admins who cannot act on it |
| (table) | Pagination page-size changer (antd default) | `pageSize` → API `limit` | antd Pagination Select (implicit) | antd defaults (10/20/50/100) | select | drives server `limit`; no cap beyond antd options |

##### 12.8 Upgrade hazards
- `moment` imported (14) but unused directly; moment used via `utils/helpers` formatters (6).
- Imports a sibling route file as a component (`./Search/page`, 19).
- `Router.push('/tasks')` (570) — `Router` never imported (would be a ReferenceError; dead path).
- `XLSX` global (323-326) never imported; `xlsx` not in package.json.
- `confirm(...)` native dialog (288).
- `document.createElement('a')`, `URL.createObjectURL` (349-350) — object URL never revoked.
- `<img src={selectedImage ? selectedImage : fallback}>` with `StaticImageData` object (734).
- `.map` without `key` (755-761).
- Static `message` everywhere (no `<App>` context).
- `next/image` with `priority` in every row (392).
- useEffect dependency list includes state setters (`setSelectedCreatedDateRange`, `setSelectedUpdatedDateRange`) (158) — harmless but lint-noisy.

##### 12.9 Quirks
- Double initial fetch: mount effect runs `getAllTasks()` (266) AND the deps effect runs `fetchFilteredTasks()` (157) → two `GET /api/tasks` on load, two info toasts (`response.data.message` and `Filtered tasks fetched successfully.`); whichever resolves last wins.
- Mount also toasts `Users List Refreshed`, `All Status received`, `States List Refreshed` → ~5 info toasts on every visit.
- Every filter keystroke refetches (no debounce/abort) and toasts `Filtered tasks fetched successfully.`
- `handleReset` (160-178) calls `fetchFilteredTasks()` synchronously with the OLD closure values, then the effect refetches with the reset values → two requests; does not reset the date-range states or `searchLastOrganisation`.
- `tableLoader` is never set `true` (initial `undefined`, then `false`) → table spinner never shows; the global `Loaders` overlay is not rendered on this page even though `SetLoading` is dispatched.
- `handleBulkDelete` dispatches `SetLoading(true)` BEFORE the native confirm (286-288).
- Export CSV is header-only (`tasks` never populated) — a faithful rebuild must decide whether to preserve or fix (escalate).
- File column: `text.split('?')` with no guard → a task with no `files` crashes the table render.
- Sorters `a.candidateName.localeCompare(...)` crash on null names.
- "Phone" sorter compares string length, not value.
- `Add Task emp` passes `task={updateTask}` → after an edit, the employee "add" form receives the last-edited task.
- `allTasks && <div>` (577): if the API ever returns `data: undefined`, the whole page renders nothing.
- `isEmployee`, `isSalesDept`, `allStates`, `searchQuery`, `selectedRowKeys`, `selectedRowKeysId`, `totalPages`, `task`, `file` states are unused.
- Hard-coded `allAdminStatus` list (206-248) is merged into status filter options for BOTH roles (name says admin). Reproduced byte-exact in Appendix A.

##### 12.10 UI strings (verbatim)
- Buttons: `Add Task`, `Add Task emp`, `Export as CSV`, `Edit Selected`, `Delete Selected`.
- Confirm: `Delete Selected Data Are You Sure?`; Popconfirm `Are you sure you want to delete this record?` `Yes` `No`.
- Toasts: `Filtered tasks fetched successfully.`; `Error fetching tasks: ` + message; `States List Refreshed`; `Users List Refreshed`; `All Status received`; `Error fetching status: ` + (statusText|message); `An error occurred while updating the database.`; `No file selected.`; `An error occurred during bulk assignment.`; server `response.data.message`.
- Modal title `TASK DETAILS`; image alt `Folder Logo` / `Image`; CSV header `Name`,`Email`; filename `exported-data.csv`; empty-cell placeholder `'-'`.

---

#### Summary

##### Counts
- Route files: 12 (all `"use client"`, all default exports; 0 server components).
- antd `<Form>` elements defined directly in these pages: **0**. Filter panels without `<Form>`: **1** (`tasks/Search`). Create/edit forms are all delegated to `src/components/*` (InternshipForm, InternshipEditForm, LeaveRequestForm, NoticeForm, PayslipRequestForm, PayslipForm, SalesTaskAddForm, SalesTaskEditForm, SalesStatusForm, StateForm, StateEditForm, StatusForm, TaskForm, TaskFormEmployee, TaskFormAdmin, TaskBulkAssignForm) — inventoried elsewhere.
- Fields defined in these pages: **17 explicit** (14 Search filters + `/tasks` row-selection + `/tasks/admin` row-selection + `/tasks/admin` Name column filter) + **3 implicit** antd pagination size-changers (`/tasks`, `/sales-tasks`, `/tasks/admin`).

##### Red flags (FFR + correctness)
1. Phone filter (`tasks/Search:293-317`) — no digit typing filter, no cap, no separator strip.
2. No length cap on ANY of the 12 AutoComplete filters; no trim/collapse; no email lower-casing.
3. Date filters use antd `Input type="date"` (native input outside a shared library) — single date, no min/max.
4. Current CTC filter: options show raw codes; `filterOption` reads `option.name` → never filters (`Search:635`).
5. Sourced From filter sends label when typed vs slug when selected; `" phifer_database"` value has a leading space (`Search:107`).
6. Experience In filter sends empty id on typing; unguarded `option.value.toUpperCase()` (`Search:576`).
7. Every filter keystroke refetches `/api/tasks` with no debounce/abort and does not reset page to 1.
8. `/tasks/admin` crashes on render (`rowSelection` undefined, line 592); also `currentuser` typo, `setShowForm` undefined, TaskFormAdmin prop mismatch.
9. `/sales-tasks` admin load throws `ReferenceError: alltasks` (line 64) → error toast on every load.
10. `/payslip-requests` admin path leaves `state.loaders.loading = true` (line 55, no finally) → full-screen overlay can stick on the next page (e.g. `/notices`, which never resets it).
11. "Add" buttons never clear the edit record on leave-requests, notices, payslip-requests, payslips, sales-tasks/status, status (+ `Add Task emp` on tasks) → "Add" after an edit becomes an UPDATE of the previous record.
12. `message.error(err)` with an Error object as content: leave-requests 42/58/92, notices 33, payslips 67, sales-tasks 70/87, sales-tasks/status 36, states 38, status 31, tasks 187/200, tasks/admin 137.
13. `SetLoading(true)` dispatched after the response arrives (loader flash, not request-time): leave-requests, payslip-requests, payslips, sales-tasks, sales-tasks/status, status.
14. Export CSV (tasks 341-354, tasks/admin 268-285) always header-only (`tasks` state never set).
15. Crash-on-missing-data renders: notices `files.map` (103), tasks `text.split` (375), tasks name/email sorters on null.
16. `moment(undefined)` → today's date shown for missing dates (leave-requests, payslip-requests "Period", payslips, sales-tasks, tasks/admin).
17. No `rowKey` on 9 tables; duplicate column keys (internships `mobileNumber`, payslips `joinedDate`, tasks/admin `email`).
18. `<img src={fallback}>` with a StaticImageData object (tasks 734, tasks/admin 310/618).
19. A `page.js` file (`tasks/Search/page.js`) doubles as a component; the `/tasks/Search` route is reachable and throws on typing.
20. Dead/undefined code paths: `XLSX` (tasks 323, admin 245), `Router` (tasks 570), `handleBulkAssign`, `handleFileUpload`, image/details modals.
21. No route-level role guard: admin-only pages (internships, notices, payslips, sales-tasks, sales-tasks/status, states, status) are hidden only by the sidebar.

##### All API endpoints called from these 12 files
| Method | Endpoint | Caller(s) |
|---|---|---|
| GET | `/api/internships` | internships |
| DELETE | `/api/internships/{id}` | internships |
| GET | `/api/leave-requests` | leave-requests (admin) |
| GET | `/api/leave-requests/{currentUser._id}` | leave-requests (employee) |
| DELETE | `/api/leave-requests/{id}` | leave-requests (admin) |
| GET | `/api/notices` | notices |
| DELETE | `/api/notices/{id}` | notices |
| GET | `/api/payslip-requests` | payslip-requests (admin) |
| GET | `/api/payslip-requests/{currentUser._id}` | payslip-requests (employee) |
| DELETE | `/api/payslip-requests/{id}` | payslip-requests (admin) |
| GET | `/api/payslips` | payslips |
| DELETE | `/api/payslips/{id}` | payslips |
| GET | `/api/sales-tasks` | sales-tasks (admin) |
| GET | `/api/sales-tasks/{currentUser._id}` | sales-tasks (employee) |
| DELETE | `/api/sales-tasks/{id}` | sales-tasks |
| GET | `/api/sales-tasks/status` and `/api/sales-tasks/status/` (trailing slash) | sales-tasks/status, sales-tasks |
| DELETE | `/api/sales-tasks/status/{id}` | sales-tasks/status |
| GET | `/api/clients` | sales-tasks, tasks/Search |
| GET | `/api/states` | states, tasks, tasks/Search |
| DELETE | `/api/states/{id}` | states |
| GET | `/api/status` | status, tasks |
| DELETE | `/api/status/{id}` | status |
| GET | `/api/cities` | tasks/Search |
| GET | `/api/experiences` | tasks/Search |
| GET | `/api/users/allusers` | tasks |
| GET | `/api/tasks?page&limit[&filters…]` | tasks (admin), tasks/admin (no params) |
| GET | `/api/tasks/{currentUser._id}?page&limit[&filters…]` | tasks (non-admin) |
| DELETE | `/api/tasks/{id}` | tasks, tasks/admin |
| DELETE | `/api/tasks` body `{ taskIds }` | tasks (bulk) |
| PUT | `/api/tasks` body `{ taskIds, assignedTo, taskStatus: 'pending' }` | tasks — dead code |
| PUT | `/api/task-management//update-task-from-csv` body `{ parsedData }` | tasks, tasks/admin — dead code |

Note: `/api/{resource}/{id}` is overloaded — GET with a USER id (list by user) vs DELETE with a RECORD id — for leave-requests, payslip-requests, sales-tasks and tasks.

##### antd component totals (rendered JSX in these 12 files; commented-out JSX excluded)
| Component | Count | Files |
|---|---|---|
| `Table` | 11 | all except tasks/Search |
| `Button` | 49 | internships 4, leave-requests 4, notices 3, payslip-requests 9, payslips 4, sales-tasks 3, sales-tasks/status 3, states 3, status 3, tasks/Search 1, tasks/admin 5, tasks 7 |
| `Popconfirm` | 12 | 1 each, payslip-requests 2, tasks/Search 0 |
| `Badge` | 4 | leave-requests 2, payslip-requests 2 |
| `Avatar` / `Avatar.Group` | 1 / 1 | notices (per file) |
| `Modal` | 4 | tasks 2, tasks/admin 2 |
| `Divider` | 2 | tasks 1, tasks/admin 1 |
| `Row` | 3 | tasks/Search |
| `Col` | 15 | tasks/Search |
| `Input` (type="date") | 2 | tasks/Search |
| `AutoComplete` | 12 | tasks/Search |
| `DatePicker.RangePicker` | 0 rendered (destructured only) | tasks/Search |
| `Anchor` | 0 rendered (`const { Link } = Anchor` only) | tasks, tasks/admin |
| `message.success` | 16 | |
| `message.error` | 43 | |
| `message.info` | 19 | |
| Imported but unused antd | `Upload` (tasks, tasks/admin, Search), `Row/Col/AutoComplete/Input/Space/Form/Select` (tasks), `Divider/Modal/Table/Anchor/Popconfirm/Upload/Space` (Search), `Badge` (payslips), `AnchorLink` deep import (tasks/admin), `SearchOutlined` (tasks, Search) | |
| Non-antd | `next/image` ×2 (sales-tasks, tasks); native `<img>` ×5 (tasks 2, tasks/admin 3) | |

No antd deprecated props (`visible`, `dropdownClassName`, `Tabs.TabPane`, `bodyStyle`, `destroyOnClose`) and no `Modal.confirm` appear in these 12 files; no `useSearchParams`, `next/router`, `localStorage`, `findDOMNode`, `defaultProps` or string refs. `useParams`/`useRouter` are imported only in `states/page.js:8` (unused).

---

#### Appendix A — hard-coded option lists (byte-exact extracts from source)

The blocks below are appended mechanically with `sed -n` from the source files so that spacing/typos are preserved exactly.

##### A.1 `src/app/tasks/page.js:206-248` — `allAdminStatus` (merged into status filter options after `.trim()`)

```js
    const allAdminStatus = [
        'Call Unanswered ',
        'Call Back Later',
        'Number Incorrect Or Not In Use ',
        'Already Working',
        'No Response',
        'Followup',
        '2nd Followup',
        '3rd And Final Followup',
        'Switched Off',
        'Not Interested',
        'Expecting High Package',
        'No Openings In The Location',
        'Age Limit Exceeded',
        'Looking For Higher Role',
        'Interview Scheduled',
        'Interview Not Attended',
        'Interview Rescheduled',
        'Interview Needs To Be Scheduled',
        'Interview Feedback Pending',
        'Selected',
        'Rejected',
        'Abscond',
        'Assessment Link Shared ',
        'Assessment Completed',
        'Assessment Not Cleared',
        'Assessment Not Completed',
        'Assessment Status Pending',
        'Assessment Cleared',
        'Document Requested',
        'Document Shared',
        'Offer Released ',
        'Offer Pending',
        'Salary Discussion Pending',
        'Onboarding Processing',
        'Onboarding Completed',
        'Employee Code Pending',
        'Joined Organisation',
        'Scheduled For Different Company',
        'Interview Not Scheduled',
        'Profile Not Suitable for the Job Role',
        'Pending'
    ];
```

##### A.2 `src/app/tasks/Search/page.js:24-91` — `ctc` (Current CTC filter; options display `value`)

```js
  const ctc=[
 {"name": "Nil",
 "value": "nil"},
  {"name": "Fresher"  ,
  "value": "fresher"},
  {"name": "1 lakh"   ,
  "value": "1"},
  {"name": "2 Lakhs"  ,
  "value": "2"},
  {"name": "3 Lakhs"  ,
  "value": "3"},
  {"name": "4 Lakhs"  ,
  "value": "4"},
  {"name": "5 Lakhs"  ,
  "value": "5"},
  {"name": "6 Lakhs"  ,
  "value": "6"},
  {"name": "7 Lakhs"  ,
  "value": "7"},
  {"name": "8 Lakhs"  ,
  "value": "8"},
  {"name": "9 Lakhs " ,
  "value": "9"},
  {"name": "10 Lakhs " ,
  "value": "10"},
  {"name": "11 Lakhs " ,
  "value": "11"},
  {"name": "12 Lakhs " ,
  "value": "12"},
  {"name": "13 Lakhs " ,
  "value": "13"},
  {"name": "14 Lakhs " ,
  "value": "14"},
  {"name": "15 Lakhs " ,
  "value": "15"},
  {"name": "16 Lakhs " ,
  "value": "16"},
  {"name": "17 Lakhs " ,
  "value": "17"},
  {"name": "18 Lakhs " ,
  "value": "18"},
  {"name": "19 Lakhs " ,
  "value": "19"},
  {"name": "20 Lakhs " ,
  "value": "20"},
  {"name": "21 Lakhs " ,
  "value": "21"},
  {"name": "22 Lakhs " ,
  "value": "22"},
  {"name": "23 Lakhs " ,
  "value": "23"},
  {"name": "24 Lakhs " ,
  "value": "24"},
  {"name": "25 Lakhs " ,
  "value": "25"},
  {"name": "26 Lakhs " ,
  "value": "26"},
  {"name": "27 Lakhs " ,
  "value": "27"},
  {"name": "28 Lakhs " ,
  "value": "28"},
  {"name": "29 Lakhs " ,
  "value": "29"},
  {"name": "30 Lakhs " ,
  "value": "30"},
  {"name": "30 Lakhs Plus" ,
  "value": "thirtyLakhsPlus"},
  ]
```

##### A.3 `src/app/tasks/Search/page.js:94-110` — `sourcedFrom` (Sourced From filter; note `" phifer_database"`)

```js
  const sourcedFrom =[

    {"name":"Nil"            , "value": "nil",},
    {"name":"Hirect"         , "value": "hirect" },
    {"name":"Quiker"         , "value": "quiker" },
    {"name":"Expertai"       , "value": "expertai" },
    {"name":"Nakuri"         , "value": "nakuri" },
    {"name":"Screenshot"     , "value": "screenshot" },
    {"name":"Direct Resumes" , "value": "direct_resumes" },
    {"name":"Referral"       , "value": "referral" },
    {"name":"Telegram"       , "value": "telegram" },
    {"name":"Social Media"   , "value": "social_media" },
    {"name":"Linkedin"       , "value": "linkedin" },
    {"name":"Phifer Database", "value":" phifer_database" },
    {"name":"Others"         , "value": "others" },

  ]
```

##### A.4 `src/app/tasks/page.js:79-84` — `isSalesDept` (computed, unused)

```js
    const isSalesDept =
        currentUser?.department === "sales" ||
        currentUser?.department === "marketing" ||
        currentUser?.department === "telesales" ||
        currentUser?.department === "telemarketing" ||
        currentUser?.department === "bpo";
```


---

## Appendix C. Components: users, attendance, master data, uploads (16 files)

_Source: per-file reader report, included verbatim (headings demoted two levels)._

### Frontend inventory: users, attendance, master-data and upload components

Project: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms`. Read-only extraction. Every line of all 16 assigned files was read.
Stack seen in these files: antd `^5.11.1`, axios `^1.5.0`, moment `^2.29.4`, firebase `^10.7.1`, next `^14.0.2`, react `^18.2.0`.

How to read this file
- Line numbers refer to `src/components/<File>.js` unless another path is given.
- UI strings are quoted byte for byte inside backticks. Leading and trailing spaces, double spaces and typos are kept as they appear in the source. Option labels are written as `value→"label"`.
- **How "required" behaves today (applies to every form here).** On an antd `<Form.Item required>`, the `required` prop only draws the red asterisk. It enforces nothing. Real enforcement comes from one of two places:
  - an antd `rules=[{required:true…}]` array; or
  - the native HTML `required` attribute on an `<Input required>` or `<input required>`. antd renders a native `<form>` without `noValidate`, so the browser's constraint validation blocks submit.

  A `Select` or `TextArea` with only `Form.Item required` is therefore **not enforced**.
- **`defaultValue` on a `Select` inside a named `Form.Item` is ignored by antd** (it logs the warning "defaultValue will not work on controlled Field"). An untouched select submits `undefined`, and `JSON.stringify` drops that key. The string `"null"` is sent only if the user explicitly picks "Select One".
- antd `<Input type="number">` still yields **strings** (`e.target.value`). Nothing is coerced to a number anywhere on the client.
- None of these 16 files uses TanStack Query or `fetch`. Every call is a direct `axios` call, usually `await axios.x().then().catch()` wrapped in try/catch.

---

#### 1. UserForm.js

##### 1.1 Overview
- **Purpose:** Modal form that creates a new user or employee. It holds the full HR profile: basic, personal, education, experience, salary, bank, earnings, document checklist, signer and photo.
- **"use client":** NO. It works only because the importing page `src/app/allusers/page.js` has `"use client"`.
- **Export:** named `export const UserForm` (L16).
- **Props:** `{ setShowUserForm, reloadData, showUserForm, allUsers }`.
  - `allUsers` is the page's user list from `GET /api/users/allusers`, which selects `-password`. It feeds the "DIGITALLY SIGNED BY" options.
- **Imported by:** `src/app/allusers/page.js:10`, rendered at `:302` with props `showUserForm`, `setShowUserForm`, `reloadData={()=> getAllUsers()}` and `allUsers`.
  - The page renders it **unconditionally**, so its three master-data GETs fire on page load even when the modal is closed.

##### 1.2 Components and libraries
- **antd (JSX counts, comments stripped):**

  | Component | Count |
  |---|---|
  | Modal | 1 |
  | Form | 1 |
  | Form.Item | 67 (64 fields + 2 "Add Details" wrappers + 1 submit wrapper) |
  | Form.List | 2 |
  | Input | 50 |
  | TextArea | 2 (deep import `antd/es/input/TextArea`, L7) |
  | Select | 12 |
  | Option | 41 |
  | Row | 8 |
  | Col | 56 |
  | Divider | 9 |
  | Space | 2 |
  | Button | 4 |
  | Upload.Dragger | 1 |
  | `message` static calls | 14 |

  `DatePicker` is imported but unused; it appears only in commented code.
- **Icons (`@ant-design/icons`):** `MinusCircleOutlined` ×2, `PlusOutlined` ×2. No remixicon.
- **Other libraries:**
  - `moment` is imported (L11) but used only in commented code.
  - `{ current } from '@reduxjs/toolkit'` (L12) is unused.
  - `uploadImagesAndReturnUrls` (L13) is a Firebase Storage helper.
  - `CloudinaryUploadHandling` (L14) is imported but unused. That helper is itself broken: it references `dispatch` and `axios` without importing them.
  - Redux: `SetLoading` and `state.loaders.loading`.
  - Local `Loader` from `./Loaders`.

##### 1.3 API calls and upload handling

| # | Line | Method | Endpoint | Body | Mechanism | UX |
|---|---|---|---|---|---|---|
| 1 | 48 | GET | `/api/departments` | – | axios on mount (`useEffect []`, L112-118) | `message.info("Got All The departments")`; on error `message.error(err)` (an object) |
| 2 | 71 | GET | `/api/cities` | – | axios on mount | `message.info("Got All The Locations")` |
| 3 | 91 | GET | `/api/designations` | – | axios on mount | `message.info("Got All The designations")` |
| 4 | 167 | upload | Firebase Storage `products/${file.name}` (`src/helpers/fileUploadHandling.js:10`) | the selected image File | `uploadBytes` then `getDownloadURL` | the URLs become `photo: string[]` |
| 5 | 190 | POST | `api/users/register` (**relative, no leading slash**) | `{...values, password: updatePassword, dob, joinedDate, relievedDate, workLocation: selectedLocation, designation: selectedDesignation, department: selectedDepartment, signedBy: selectedSignedBy \|\| currentUser?._id, photo: fileUrls}` | axios JSON | success: `message.success(response.data.message)` (server sends "User created successfully"), then close and `reloadData()`. Error: `message.error(error.response.data.message \|\| "Something went wrong")` |

**Upload handling (L251-285)**
- Component: `Upload.Dragger` with `listType='picture-card'` and `showUploadList={{showPreviewIcon:false, showRemoveIcon:true, showDownloadIcon:false}}`.
- `beforeUpload`:
  - rejects anything that is not `file.type.startsWith('image/')`, with `message.error('You can only upload image files.')`;
  - rejects a second file, with `message.error('You can only upload 1 file.')`;
  - otherwise **returns `true`**, so antd also runs its own XHR upload to the default (empty) action. That upload is a side effect to drop in the rebuild.
- `fileList` is controlled from `files` state: `{uid: index, name: \`image-${index + 1}.png\`, status:'done', originFileObj: file}`.
- `onChange` stores `fileList.map(f => f.originFileObj)`.
- The Dragger sits **outside** the `<Form>`. The photo is optional: if no file is chosen, `photo: []` is sent.

##### 1.4 Actions
- Create user (POST).
- Upload a photo to Firebase.
- Cancel reloads the whole page (`window.location.reload()`, L121-123 and L1019).
- The modal's X button (`onCancel`) closes it.
- No edit, delete or print.

##### 1.5 Form and fields
There is one antd `<Form layout="vertical" onFinish={handleSubmit} autoComplete="off" name={form}>` (L295-300).
- **Bug:** the `FormInstance` is passed as the **`name`** prop (it should be `form=`). The instance is unused, and field ids become `"[object Object]_<field>"`.
- There are no `initialValues`.

**Basic Details** (Divider `Basic Details :-`)

| Label (verbatim) | name | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|
| `Title` | `titles` | Select, static: `null→"Select One"`, `Mr→" Mr"`, `Mrs→" Mrs"`, `Miss→" Miss"`, `Ms→" Ms"`; `defaultValue="Mr"` (ignored) | Form.Item `required` (asterisk only) | select | not enforced; "Select One" sends the string `"null"` |
| `First Name` | `firstName` | Input | native `required` | name | no cap, no trim, no character filter |
| `Last Name` | `lastName` | Input | native `required` | name | no cap |
| `Email` | `email` | Input (text), `autoComplete="off"` | native `required` | email | **no `type:'email'` rule**, no lowercase or trim on the client (the model has `trim`), no cap |
| `Work Email` | `workEmail` | Input | none | email | no email rule; the model has it `unique`+`sparse` |
| `Mobile` | `mobileNumber` | Input `type ='number'` | native `required` | phone | **`type="number"` on a phone**; no 10-digit rule; accepts `e`, `+`, `-`, `.`; scroll-wheel changes it; no cap |
| `Alternate Mobile` | `altMobileNumber` | Input `type ='number'` | none | phone | **`type="number"` on a phone**; no filter or cap |
| `Password` | `password` | Input `type="password"`, `value={updatePassword}`, `onChange={handlePasswordChange}` (also mirrored to state) | native `required` | password | no minimum length or strength; `placeholder="Enter Your Password"` sits on the Form.Item, so it never renders; L150 `console.log`s the password |
| `Joined Date` + red `*` (native `<p>`) | `joinedDate` (native, outside antd state) | native `<input type="date" className="datetime" id="joinedDate" required>`, value is `joinedDate` state | native `required` | date | lives outside Form state; sent as the raw `"YYYY-MM-DD"` string; no range check |
| `Relieved Reason` | `relievedReason` | Input | native `required` | free text | **required on a create-new-hire form**; there is no matching Relieved Date input, so `relievedDate` is always `undefined` |
| `Employee Code` | `userCode` | Input | native `required` | code | **the server ignores it**: `api/users/register` POST overwrites `userCode` with a uuid slice. No format or cap |
| `Work Location` | `workLocation` | Select from API `/api/cities` (`_id→name`), placeholder `Select a Location` | Form.Item `required` (asterisk only) | select | not enforced; value is duplicated into `selectedLocation` state |
| `Status` | `activeStatus` | Select, static: `null→"Select One"`, `active→" Active"`, `inactive→" Inactive"`; `defaultValue="null"` | asterisk only | select | not enforced; the model default is `true`, stored as a String |
| `User Type` | `userType` | Select, static: `null→"Select One"`, `employer→" Employer"`, `employee→" Employee"` | asterisk only | select | not enforced; this field decides admin access (`userType === "employer"`) |
| `Department` | `department` | Select from API `/api/departments`, placeholder `Select a Department` | asterisk only | select | not enforced |
| `Designation` | `designation` | Select from API `/api/designations`, placeholder `Select a Designation`; renders debug `<p>Selected option: {selectedDesignation}</p>` inside the Form.Item | asterisk only | select | not enforced; debug text is visible |
| `Job type` | `jobType` | Select, static: `null→"Select One"`, `fullTime→" FULL TIME"`, `partTime→" PART TIME"`, `internship→" INTERNSHIP"`, `workFromHome→" WORK FROM HOME"` | asterisk only | select | not enforced |
| `Working Shift ` | `workingShift` | Select, static: `null→"Select One"`, `"Day Shift"→" DAY SHIFT"`, `"Mid Shift"→" MID SHIFT"`, `"Night Shift"→" NIGHT SHIFT"`, `"Weekend Shift"→" WEEKEND SHIFT"` | asterisk only | select | values contain spaces |
| `Working For` | `workingFor` | Select, static: `null→"Select One"`, `windzardTech→" WINDZARD TECHNOLOGIES PRIVATE LIMITED"`, `windzardEcommerce→" WINDZARD ECOMMERCE PRIVATE LIMITED"`, `ternateSouls→" TERNATE SOULS"` | asterisk only | select | – |

**Personal Details** (Divider `Personal Details :-`)

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Permanent Location` | `permanenetAddress` (typo in key) | TextArea `placeholder="Permanent Location"`, `autoSize={{minRows:3,maxRows:5}}` | asterisk only | free text | **not enforced**; no cap; the key is misspelled and must be kept for API compatibility |
| `Residential Location` | `residentLocation` | TextArea `placeholder="Residential Location"`, same autoSize | asterisk only | free text | not enforced; no cap |
| ` Date Of Birth` + red `*` (`<p>`) | `dob` (native) | `<input type="date" className="datetime" id="dob" required name="dob">` | native `required` | date | outside Form state; no min or max (future dates allowed); not cross-checked with `age` |
| `Age` | `age` | Input `type='number'` | native `required` | integer | `type="number"`; manual entry not derived from dob (inconsistency possible); no range |
| `Father's Name` | `fatherName` | Input | native `required` | name | no cap or filter |
| `Mother's Name` | `motherName` | Input | native `required` | name | – |
| `Religion` | `religion` | Input | native `required` | free text | free text where an enum is likely; mandatory sensitive data |
| `Gender` | `gender` | Input | native `required` | free text | **free text for gender** (no select) |
| `Marital Status` | `maritalStatus` | Input | native `required` | free text | free text, no select |
| `Spouse Name` | `spouseName` | Input | native `required` | name | **required even for unmarried staff** |
| `Blood Group` | `bloodGroup` | Input | native `required` | code | free text, no enum |
| `AAdhar Number` | `aadhar` | Input | native `required` | aadhaar | **no 12-digit rule, no digit filter, no cap**; stored as plain String |
| `PAN Number` | `panNumber` | Input | native `required` | pan | **no `[A-Z]{5}[0-9]{4}[A-Z]` pattern, no uppercase, no cap** |

**Education Details** (Divider `Education Details:- `): `Form.List name="education"`, starting with 0 rows.
- Each row is an antd `Space` holding 6 Form.Items plus a `MinusCircleOutlined` remove icon.
- The add button is `Button type="dashed" block icon={<PlusOutlined/>}` with text `Add Details`.

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `" Institution Name"` | `['education', i, 'institutionName']` | Input `required placeholder=" Institution Name"` | `rules=[{required:true, message:'Missing Institution Name'}]` + native required | free text | no cap |
| `BOARD` | `[…,'eduBoard']` | Input `placeholder=""` | `[{required:true, message:'Missing Board'}]` | free text | – |
| `Grade` | `[…,'eduGrade']` | Input | `[{required:true, message:'Missing Grade'}]` | free text | – |
| `Marks` | `[…,'eduMarks']` | Input `type='number'` | `[{required:true, message:'Missing Marks'}]` | percent | `type="number"`; marks versus percentage is unclear; no 0-100 range |
| `Passed Year` | `[…,'eduPassYear']` | Input `type='number'` | `[{required:true, message:'Missing Passed Year'}]` | year | `type="number"` for a year; no 4-digit or range rule |
| `Stream` | `[…,'eduStream']` | Input | `[{required:true, message:'Missing Stream'}]` | free text | – |

**Employment experience** (Divider ` EMPLOYEMENT  EXPERIENCE DETAILS:-`)

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `<p> <span red>*</span>Employement Status</p>` (no Form.Item label) | `empExpDetails` | Select, static: `nil→"Select One"`, `fresher→" FRESHER"`, `experienced→"  EXPERIENCED"`; `defaultValue="null"` (ignored); `onChange` sets `selectedEmpDetails` | `rules=[{required:true, message:"Please select a Employement status!"}]` | select | "Select One" (`nil`) **satisfies** required |

When `selectedEmpDetails === "experienced"`, `Form.List name="exEmployement"` renders (L746-845). Rows behave like education rows: `Add Details` button and a remove icon.

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `" Employer name"` | `[…,'exEmployerName']` | Input `placeholder="Employer name"` | `[{required:true, message:'Missing Employer name'}]` | free text | – |
| `From` | `[…,'empFrom']` | Input `type='number' placeholder="From"` | `[{required:true, message:'Missing From'}]` | year | `type="number"`; From/To are not cross-validated |
| `To` | `[…,'empUntil']` | Input `type='number' placeholder="To"` | `[{required:true, message:'Missing To'}]` | year | `type="number"` |
| `Designation` | `[…,'empDesignation']` | Input `placeholder="Designation"` | `[{required:true, message:'Missing  Designation'}]` (two spaces) | free text | – |
| `Total years Of Experience` | `[…,'totWorkedYears']` | Input `type='number' placeholder="Total years Of Experience"` | `[{required:true, message:'Missing Total years Of Experience'}]` | integer | `type="number"`; not derived from From/To |

If the user switches back to fresher, rows already entered stay in the form store, because antd's default is `preserve: true`. Whether they reach `onFinish` depends on rc-field-form internals, so the rebuild should explicitly clear `exEmployement` when the status is not "experienced".

**Salary Details** (Divider `Salary Details :-`)

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Total CTC` | `grossCtc` | Input `type='number'` | native `required` | amount | `type="number"`; no 2-decimal rule; stored as a String |
| `Gross Salary(Per Month)` | `grossSalaryPerMonth` | Input `type='number'` | native `required` | amount | `type="number"`; not cross-checked with CTC/12 |
| `ESI Number` | `esiNumber` | Input | native `required` | code | no digit filter or cap |
| `ESI Percentage` | `esiPercentage` | Input (**text**) | native `required` | percent | **no numeric filter at all** (inconsistent with PF/TDS); no 0-100 rule |
| `PF Number` | `pfNumber` | Input | native `required` | code | no format |
| `PF Percentage` | `pfPercentage` | Input `type="number"` | native `required` | percent | `type="number"`; no range |
| `TDS Percentage` | `tdsPercentage` | Input `type="number"` | native `required` | percent | `type="number"`; no range |
| `LOP Per Day` | `lopPerDay` | Input `type="number"` | native `required` | amount | `type="number"`; this is the only `Number` field in the model, so the server casts it |

**Bank Details** (Divider `Bank Details :-`)

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Bank Name` | `bankName` | Input `type="text"` | native `required` | free text | – |
| `Account Name` | `accountHolderName` | Input `type="text"` | native `required` | name | – |
| `Account Number` | `accountNumber` | Input `type="number"` | native `required` | account-number | **`type="number"` on an account number** (allows `e`; scroll-wheel can change it); no 9-18 digit rule |
| `IFSC Number` | `ifscCode` | Input `type="text"` | native `required` | ifsc | **no `^[A-Z]{4}0[A-Z0-9]{6}$` pattern, no uppercase, no cap** |
| `Branch Name` | `bankBranch` | Input `type="text"` | native `required` | free text | – |
| `UPI Number` | `upiNumber` | Input `type="text"` | native `required` | upi | no VPA (`x@y`) format; the label says "Number"; required even if the employee has no UPI |

**Earning Per Month Details** (Divider `Earning Per Month Details:-`). Every field here is Input `type="number"` with native `required`, KIND amount, and the same red flag: `type="number"`, no decimal rule, and the parts are not summed against gross.

| Label | name |
|---|---|
| `Baisc Salary` (typo kept) | `basicSalary` |
| `HRA` | `hra` |
| `Conveyance` | `conveyance` |
| `Telephone Allowance` | `telephoneAllowance` |
| `Other Allowance` | `otherAllowance` |
| `Stipend` | `stipend` |

**Document checklist and signer** (Divider ` DOCUMENT CHECKLIST:-`)

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Select Checklist` | `documentChecklist` | Select `mode='multiple'`, `defaultValue=""` (ignored). Static: `null→"Select One"`, `aadharCardXerox→" AADHAR CARD XEROX"`, `panCardXerox→" PAN CARD XEROX"`, `drivingLicenceXerox→" DRIVING LICENCE XEROX"`, `voterIdXerox→" VOTER ID XEROX"`, `tenthMarkSheet→" 10TH MARKSHEET"`, `twelthMarkSheet→" 12TH MARKSHEET"`, `degreCertificate→" DEGREE CERTIFICATE"`, `passportSizePhoto→" PASSPORT SIZE PHOTO"` | asterisk only | select | "Select One" (`"null"`) can be picked **as a checklist item** in multi mode; not enforced |
| `DIGITALLY SIGNED BY` | `signedBy` | Select from **prop** `allUsers` (`_id→email`), placeholder `Select a User`; debug `<p>Selected option: {selectedSignedBy}</p>` | asterisk only | select | if untouched, `selectedSignedBy` is still its initial `[]`, which is truthy, so **`signedBy: []` is sent**. The model has `signedBy` as an ObjectId, so a Mongoose CastError (create fails) is likely. The fallback `currentUser?._id` points to an **undeclared variable** (L178) |

**Photo upload** (outside the Form, Divider `Upload Your Passport Size Photo :-`)

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| Dragger text `Click To Upload or Drag Your Files Here` | `photo` (sent as `string[]`) | Upload.Dragger (picture-card) | image/* only and at most 1 file (in `beforeUpload`) | file | no size limit; Firebase path `products/${file.name}` **overwrites same-named files**; optional |

**Submit and transforms (`handleSubmit`, L161-215)**
- Order of operations: `SetLoading(true)`, then upload the photo, then build `createValues`.
- `createValues` spreads `values`, then **overrides** `password`, `dob`, `joinedDate`, `relievedDate`, `workLocation`, `designation`, `department`, `signedBy` and `photo` from React state.
- `relievedDate` is always `undefined`.
- Dates go out as raw native-input strings `"YYYY-MM-DD"`. The server stores `joinedDate` and `dob` as Date.
- Nothing is computed client-side. Age is not derived from DOB.

**Buttons:** `Submit` (`htmlType="submit"`, `style={{margin:"50px"}}`) and `Cancel` (`type="primary" danger`, reloads the page).

**Other UI strings:** modal title `Add User`. `formatDate()` (L217-226) is defined but unused.

##### 1.6 Next.js 15/16 and React 19 upgrade hazards
- No `"use client"` directive (L1). The file relies on its parent.
- `window.location.reload()` (L122) is used as Cancel.
- Deep import `antd/es/input/TextArea` (L7).
- `Modal destroyOnClose` (L240): deprecated in later antd 5.x in favour of `destroyOnHidden`.
- Static `message.*` (14 calls) does not consume context and needs the antd React-19 patch.
- `moment` import (L11) is unused.
- `{loading && <Loader/>}` / `{!loading && <Modal>}` (L232-233): any global loading flip **unmounts the whole modal and its form state**.
- `Form name={form}` (L299) passes an object as `name`.
- `Select defaultValue` inside Form.Item produces warnings.

##### 1.7 Quirks a faithful rebuild must know
1. `currentUser` is undeclared (L178). It is only reached if `selectedSignedBy` is falsy, but it is a latent ReferenceError.
2. The three master GETs each fire a `message.info` toast on page load, even with the modal closed: "Got All The departments", "Got All The Locations" and "Got All The designations".
3. Loader flicker: `getAllDepartments` dispatches `SetLoading(true)` three times (L46, L47, L50).
4. On error, `message.error(err)` receives an AxiosError object, not a string.
5. Cancel reloads the whole page instead of closing the modal.
6. The relative URL `api/users/register` only works because the page path is a single segment (`/allusers`).
7. The Employee Code a user types is silently discarded by the server.
8. The modal width is 1200 while the content wrapper is fixed at `w-[1420px]`, so the content overflows horizontally.
9. Two debug "Selected option:" paragraphs are visible in the UI.

---

#### 2. UserEditForm.js

##### 2.1 Overview
- **Purpose:** Modal form that updates an existing user. It mirrors UserForm with drift (see the diff table below). It also contains a dead "create" branch.
- **"use client":** NO.
- **Export:** named `export const UserEditForm` (L15).
- **Props:** `{ userRecord, setShowUserEditForm, reloadData, showUserEditForm, allUsers }`.
- **Imported by:** `src/app/allusers/page.js:11`, rendered at `:309`.
  - It is opened from the row action `Button className="ri-pencil-line"`, which calls `setUserRecord(record); setShowUserEditForm(true)` (page L238-244).
  - It is mounted unconditionally, so its GETs fire on page load.

##### 2.2 Components and libraries
- **antd JSX counts:**

  | Component | Count |
  |---|---|
  | Modal | 1 |
  | Form | 1 |
  | Form.Item | 68 (65 fields incl. 2 duplicate names + 3 wrappers) |
  | Form.List | 2 |
  | Input | 51 |
  | TextArea | 2 (deep import L7) |
  | Select | 12 |
  | Option | 41 |
  | Row | 8 |
  | Col | 57 |
  | Divider | 9 |
  | Space | 2 |
  | Button | 4 |
  | Upload.Dragger | 1 |
  | native `<img>` | 1 |
  | native `<input type=date>` | 2 |
  | `message` static calls | 18 |

  `DatePicker` is imported but unused.
- **Icons:** `MinusCircleOutlined` ×2, `PlusOutlined` ×2.
- **Other libraries:**
  - `moment` is imported, but only commented code uses it.
  - `current` from `@reduxjs/toolkit` is unused.
  - `uploadImagesAndReturnUrls` (Firebase).
  - Hard-coded Cloudinary constants `CLOUD_NAME = 'dwhhx2vhc'` and `UPLOAD_PRESET = 'test-cloudinary-uploads'` (L29-30) are unused. They are public config committed to source.

##### 2.3 API calls

| # | Line | Method | Endpoint | Body | Mechanism | UX |
|---|---|---|---|---|---|---|
| 1 | 47 | GET | `/api/departments` | – | axios, `useEffect [userRecord]` (L153-178), so it **re-fetches every time a record is picked** | `message.info("Got All The departments")` |
| 2 | 70 | GET | `/api/cities` | – | same | `message.info("Got All The Locations")` |
| 3 | 90 | GET | `/api/designations` | – | same | `message.info("Got All The designations")` |
| 4 | 228 | upload | Firebase `products/${file.name}` | the new photo File(s) | helper | – |
| 5 | 254 | PUT | `api/users/register` (relative), header `'Content-Type': 'application/json'` | `{...values, _id: userRecord._id, dob, joinedDate, relievedDate, workLocation: selectedLocation, designation: selectedDesignation, department: selectedDepartment, signedBy: selectedSignedBy \|\| currentUser?._id, photo: fileUrls}` | axios | success: `message.success(response.data.message)` ("User data updated successfully"), close, `reloadData()`. Error: `message.error(error.response.data.message \|\| "Something went wrong")` |
| 6 | 283/300 | (dead) POST | `api/users/register` | createValues | axios | unreachable in practice. It also calls the undefined `handleCloudinaryUpload` (L283), which would throw a ReferenceError |

**Upload (L363-398):** the same Dragger as UserForm, plus `multiple={false}`.
- An existing photo preview, `<img src={userRecord?.photo[0]} alt="User" style={{width:'100%',height:'auto'}}/>`, renders at L360.
- `files` state is never seeded from `userRecord.photo`. **If no new photo is chosen, `photo: []` is sent, and the server's `findByIdAndUpdate` wipes the stored photo.**

##### 2.4 Actions
- Update user (PUT) and upload a photo.
- Cancel reloads the page.
- A dead create path exists.

##### 2.5 Form and fields
`<Form layout="vertical" onFinish={handleSubmit} autoComplete="off" name={form} initialValues={{...userRecord, workLocation: userRecord?.workLocation?._id, department: userRecord?.department?._id, designation: userRecord?.designation?._id, empExpDetails: userRecord?.empExpDetails, photo: userRecord?.photo}}>` (L408-424).
- `signedBy` is **not** mapped to `_id`; that line is commented out. The Select therefore receives the populated `signedBy` object, while `selectedSignedBy` state is set to `signedBy?._id` in the effect (L173). Form.Item injects `value`, which overrides the Select's own `value` prop, so the Select displays the object.
- `initialValues` includes the populated `user`-like nested objects and every other model key (`_id`, `createdAt`, …). `values` from onFinish only contains registered fields.
- **No field has any validation.** There are no `required` attributes and no rules, except inside the Form.List rows.

**Basic Details**

| Label (verbatim) | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Title` | `titles` | Select (same 5 options as UserForm); `defaultValue="mr"` (lowercase, ignored) | none | select | the model default is `"mr"`, which matches no option, so legacy records show the raw `mr` |
| `First Name` | `firstName` | Input | none | name | could be blanked to `""` and saved |
| `Last Name` | `lastName` | Input | none | name | – |
| `Email` | `email` | Input `autoComplete="off"` | none | email | no email rule; can be emptied; unique in the model |
| `Work Email` | `workEmail` | Input | none | email | no rule |
| `Mobile` | `mobileNumber` | Input (**text**) | none | phone | **inconsistent with UserForm** (`type=number`); no filter at all |
| `Alternate Mobile` | `altMobileNumber` | Input (text) | none | phone | no filter |
| `Password` | `password` | Input `type="password"`, `onChange={handlePasswordChange}` | none | password | blank leaves the password unchanged (the server deletes an empty password); no strength rule; `console.log`s the password (L210) |
| `" Joined Date "` (`<p>`) | `joinedDate` (native) | `<input type="date" value={userRecord? formatDate(userRecord?.joinedDate) : joinedDate}>` | none | date | **value is pinned to the record**: typing fires onChange but the input snaps back. `formatDate` uses `new Date()` with local getters (TZ shift possible) and shows `NaN-NaN-NaN` when the date is missing |
| `Employee Code` | `userCode` | Input | none | code | editable here; the model has it `unique`+`required`; can be blanked |
| `Work Location` | `workLocation` | Select from `/api/cities` | none | select | submit **overrides** with `selectedLocation` state, which is undefined unless changed. JSON drops `undefined`, so an unchanged value is kept server-side |
| `Status` | `activeStatus` | Select (same as UserForm) | none | select | – |
| `User Type` | `userType` | Select (same as UserForm) | none | select | privilege field editable with no confirmation |
| `Department` | `department` | Select from `/api/departments` | none | select | same override as Work Location |
| `Designation` | `designation` | Select from `/api/designations`; debug `Selected option:` | none | select | `selectedDesignation` is seeded from the record (L174) |
| `Job Type` | `jobType` | Select (same options) | none | select | label differs from UserForm (`Job type`) |
| `Working Shift` | `workingShift` | Select (same options) | none | select | label differs (`Working Shift ` in UserForm) |
| `Working For ` | `workingFor` | Select (same options) | none | select | label differs (`Working For`) |

The Relieved Date input (L516-530) and the `Relieved Reason` Form.Item (L533-537) are **commented out**. Neither can be edited.

**Personal Details**

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Permanent Location` | `permanenetAddress` | TextArea (same as UserForm) | none | free text | no cap |
| `Residential Location` | `residentLocation` | TextArea | none | free text | – |
| `Date Of Birth` (`<p>`) | `dob` (native) | `<input type="date" value={userRecord? formatDate(userRecord?.dob) : dob}>` | none | date | **pinned, so it cannot be edited**; TZ shift; `NaN-NaN-NaN` when missing |
| `Age` | `age` | Input (text) | none | integer | UserForm uses `type=number`, so the two forms drift |
| `Father's Name` | `fatherName` | Input | none | name | – |
| `Mother's Name` | `motherName` | Input | none | name | – |
| `Religion` | `religion` | Input | none | free text | – |
| `Gender` | `gender` | Input | none | free text | – |
| `Marital Status` | `maritalStatus` | Input | none | free text | – |
| `Spouse Name` | `spouseName` | Input | none | name | – |
| `Blood Group` | `bloodGroup` | Input | none | code | – |
| `AAdhar Number` | `aadhar` | Input | none | aadhaar | no rule |
| `PAN Number` | `panNumber` | Input | none | pan | no rule |

**Education** (`Form.List name="education"`, prefilled from `userRecord.education`)

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Institution Name` | `[…,'institutionName']` | Input `placeholder="Institution Name"` | `[{required:true, message:'Missing Institution Name'}]` | free text | label and placeholder differ from UserForm (`" Institution Name"`) |
| `Board` | `[…,'eduBoard']` | Input | `[{required:true, message:'Missing Board'}]` | free text | label `BOARD` in UserForm |
| `Grade` | `[…,'eduGrade']` | Input | `[{required:true, message:'Missing Grade'}]` | free text | – |
| `Marks` | `[…,'eduMarks']` | Input (text) | `[{required:true, message:'Missing Marks'}]` | percent | text here, number in UserForm |
| `Passed Year` | `[…,'eduPassYear']` | Input (text) | `[{required:true, message:'Missing Passed Year'}]` | year | text here, number in UserForm |
| `Stream` | `[…,'eduStream']` | Input | `[{required:true, message:'Missing Stream'}]` | free text | – |

**Experience**

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| (none) | `empExpDetails` | Select (`nil`/`fresher`/`experienced`, same labels) | none (rules commented out, L885-890) | select | UserForm requires it |

The `exEmployement` Form.List is shown under the condition `{ selectedEmpDetails === "experienced" || userRecord?.empExpDetails === "experienced" && <Form.List…> }` (L900). This is an **operator-precedence bug**:
- If the user *selects* "experienced", the expression evaluates to `true` and renders **nothing**.
- The list shows only when the stored record is "experienced" and the user has not just picked "experienced".

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `" Employer Name"` | `[…,'exEmployerName']` | Input `placeholder="Employer Name"` | `[{required:true, message:'Missing Employer Name'}]` | free text | casing differs from UserForm (`Employer name`) |
| `From` | `[…,'empFrom']` | Input (text) | `[{required:true, message:'Missing From'}]` | year | text here, number in UserForm |
| `To` | `[…,'empUntil']` | Input (text) | `[{required:true, message:'Missing  To'}]` (two spaces) | year | message differs from UserForm (`'Missing To'`) |
| `Designation` | `[…,'empDesignation']` | Input | `[{required:true, message:'Missing Designation'}]` | free text | UserForm uses two spaces |
| `Total Years Of Experience` | `[…,'totWorkedYears']` | Input (text) | `[{required:true, message:'Missing Total Years Of Experience'}]` | integer | casing differs; text here |

**Salary Details** (10 fields; **includes duplicates of Bank Details fields**). None of these fields has validation.

| Label | name | Input | KIND | Red flags |
|---|---|---|---|---|
| `Total CTC` | `grossCtc` | Input (text) | amount | text here, number in UserForm |
| `Gross Salary(Per Month)` | `grossSalaryPerMonth` | Input (text) | amount | same |
| `ESI Number` | `esiNumber` | Input | code | – |
| `ESI Percentage` | `esiPercentage` | Input `type="number"` | percent | `type="number"`; UserForm uses text |
| `PF Number` | `pfNumber` | Input | code | – |
| `PF Percentage` | `pfPercentage` | Input `type="number"` | percent | `type="number"` |
| `Bank Name` | `bankName` | Input `type="text"` | free text | **duplicate name**: the same field also appears in Bank Details, giving two inputs bound to one value |
| `Account Number` | `accountNumber` | Input `type="number"` | account-number | **duplicate name**; `type="number"` |
| `TDS Percentage` | `tdsPercentage` | Input `type="number"` | percent | `type="number"` |
| `LOP Per Day` | `lopPerDay` | Input `type="number"` | amount | `type="number"` |

**Bank Details.** None of these fields has validation.

| Label | name | Input | KIND | Red flags |
|---|---|---|---|---|
| `Bank Name` | `bankName` | Input `type="text"` | free text | duplicate |
| `Account Name` | `accountHolderName` | Input `type="text"` | name | – |
| `Account Number` | `accountNumber` | Input `type="number"` | account-number | duplicate; `type="number"` |
| `IFSC Number` | `ifscCode` | Input `type="text"` | ifsc | no pattern or uppercase |
| `Branch Name` | `bankBranch` | Input `type="text"` | free text | – |
| `UPI Number` | `upiNumber` | Input `type="text"` | upi | no format |

**Earning Per Month Details:** `Baisc Salary`/`basicSalary`, `HRA`/`hra`, `Conveyance`/`conveyance`, `Telephone Allowance`/`telephoneAllowance`, `Other Allowance`/`otherAllowance`, `Stipend`/`stipend`. All are Input `type="number"` with no validation, KIND amount, and the `type="number"` red flag.

**Checklist and signer:** `Select Checklist`/`documentChecklist` (multi-select, same options, no validation) and `DIGITALLY SIGNED BY`/`signedBy` (Select from the `allUsers` prop, debug `Selected option:`, no validation).

**Photo:** existing `<img>` preview plus the Dragger (see 2.3).

**Submit and transforms (L221-278)**
- `updatedValues` is built **before** the password block at L245-249. That block mutates `values.password` after the spread, so it is dead code. What actually goes out is `values.password`: the typed value, or `undefined`.
- On the server, an absent or empty password is deleted; otherwise it is re-hashed.
- State overrides `dob`, `joinedDate`, `relievedDate`, `workLocation` and `department` are `undefined` unless changed, so they are dropped by JSON.
- `photo: []` is always sent when no new file is chosen (data-loss bug).
- `signedBy: selectedSignedBy`, seeded from the record.
- There is no loading dispatch during submit.

##### 2.6 UserForm vs UserEditForm drift (rebuild must use ONE shared schema)

| Aspect | UserForm | UserEditForm |
|---|---|---|
| Required enforcement | native `required` on 39 top-level inputs, plus asterisks | **none** (only Form.List rows) |
| `mobileNumber` / `altMobileNumber` | `type='number'` | text |
| `age`, `grossCtc`, `grossSalaryPerMonth`, `eduMarks`, `eduPassYear`, `empFrom`, `empUntil`, `totWorkedYears` | `type='number'` | text |
| `esiPercentage` | text | `type="number"` |
| `relievedReason` | required field | absent (commented out) |
| Title `defaultValue` | `"Mr"` | `"mr"` |
| Labels | `Job type`, `Working Shift `, `Working For`, `" Institution Name"`, `BOARD`, `" Employer name"`, `Total years Of Experience` | `Job Type`, `Working Shift`, `Working For `, `Institution Name`, `Board`, `" Employer Name"`, `Total Years Of Experience` |
| Messages | `'Missing Employer name'`, `'Missing To'`, `'Missing  Designation'`, `'Missing Total years Of Experience'` | `'Missing Employer Name'`, `'Missing  To'`, `'Missing Designation'`, `'Missing Total Years Of Experience'` |
| `empExpDetails` | `rules required` + red-asterisk `<p>Employement Status</p>` | no rule, no label |
| exEmployement visibility | `selectedEmpDetails === "experienced"` | precedence bug |
| Salary section | 8 fields | 10 (duplicate `bankName` and `accountNumber`) |
| DOB / Joined labels | ` Date Of Birth*`, `Joined Date *` | `Date Of Birth`, ` Joined Date ` |
| Date inputs | controlled by state | pinned to the record (uneditable) |
| Loading during submit | yes | no |
| Effect deps | `[]` | `[userRecord]` |

##### 2.7 Upgrade hazards
- No `"use client"`.
- `window.location.reload()` (L182, Cancel L1194).
- `antd/es/input/TextArea` deep import (L7).
- `destroyOnClose` (L350).
- Static `message` (18 calls).
- `moment` unused (L11).
- `{!loading && <Modal>}` unmount pattern (L342-343).
- `name={form}` (L412).
- `useEffect` without listing the fetchers.

##### 2.8 Quirks
1. **Photo wipe on every edit without a new upload.**
2. DOB and Joined Date are uneditable, because the `value` is pinned to the record.
3. The precedence bug hides experience rows when "experienced" is chosen.
4. Duplicate `bankName` and `accountNumber` inputs.
5. `currentUser` is undeclared (L241, L295).
6. `handleCloudinaryUpload` is undefined (L283).
7. Three toasts fire each time a record is selected.
8. `console.log("From userForm Use Effect", userRecord)` (L177) logs the full user record.

---

#### 3. AttendanceForm.js

##### 3.1 Overview
- **Purpose:** Admin modal that edits one attendance record's six punch timestamps. The create path exists, but the page's "Add Record" button is commented out (`src/app/attendance/page.js:570-575`).
- **"use client":** yes (L1).
- **Export:** `export default function AttendanceForm` (L13).
- **Props:** `{ showForm, setShowForm, attendanceRecord, reloadData }`.
- **Imported by:** `src/app/attendance/page.js:4`, rendered at `:710`.
  - Opened from the row action `Button className="ri-pencil-line"`, which calls `setAttendanceRecord(record); setShowForm(true)` (page L532-536).
  - The page's initial `attendanceRecord` is `false`.

##### 3.2 Components and libraries
- **antd:** Modal 1, Form 1, Form.Item 1 (button wrapper only), Row 3, Col 6, Button 2, `message` 5 calls.
  - Imported but unused: `Divider`, `Table`, `Popconfirm`, `Select` (`Option` is destructured but unused).
- **Native elements:** `<label>` ×6 and `<input type="datetime-local">` ×6.
- **Imports:**
  - `useRef` is imported **from `react-redux`** (L6). It does not exist there and is unused.
  - `getDateFormat` is unused.
  - `formatFullDate` is moment-based: `moment(d).format('YYYY-MM-DDTHH:mm:ss')`.
  - `formatDateAlphabetic` uses `new Date(d).toLocaleDateString(undefined, {year:'numeric',month:'long',day:'numeric'})`.

##### 3.3 API calls

| # | Line | Method | Endpoint | Body | Mechanism | UX |
|---|---|---|---|---|---|---|
| 1 | 52 | GET | `https://api.ipify.org/?format=json` (external) | – | axios in `useEffect [attendanceRecord, ipAddress]`; fetched **twice**, because setting `ipAddress` re-triggers the effect | console.error only |
| 2 | 77 | PUT | `/api/attendance` | `{...values, _id: attendanceRecord._id, officeIn: selectedOfficeIn, officeOut: selectedOfficeOut, lunchIn: selectedLunchIn, lunchOut: selectedLunchOut, breakIn: selectedBreakIn, breakOut: selectedBreakOut}` | axios | `message.success(response.data.message)`, close, `reloadData()`. Error: `message.error(error.message)` |
| 3 | 109 | POST | `/api/attendance` | `values` mutated to add `user: selectedUser` (always undefined, since no user picker exists), `date: currentDate` (`new Date()`), the six punch strings, `buttonDisabledX: 'true'\|'false'` (**strings**, while the model has Boolean), `status: 'present'` (lowercase, whereas AttendanceRegister sends `"Present"`) and `ipAddress` | axios | same |

##### 3.4 Actions
- Edit attendance (PUT).
- Create attendance via POST (unreachable from the UI).
- Cancel reloads the page.

##### 3.5 Form and fields
`<Form layout="vertical" onFinish={handleSubmit} initialValues={attendanceRecord}>` (L197-201).
- No named `Form.Item` exists, so `values` is effectively empty. All six fields are native inputs held in React state.
- Each input's `value` is `attendanceRecord?.X ? formatFullDate(attendanceRecord.X) : selectedX`. **When the record already has a value, the input is pinned and cannot be edited.** onChange updates state, but the display snaps back.

| Label (verbatim) | name / id | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Office In:` (`<label for="officeOut">`; wrong `for`) | `officeIn` / `#officeIn` | `<input type="datetime-local" className="datetime">` | none | date+time | pinned when present; sent as local `"YYYY-MM-DDTHH:mm"` with **no timezone** (the model stores a String), mixing formats with the ISO strings AttendanceRegister sends; no ordering check (in < out) |
| `Office Out:` | `officeOut` | same; debug `<p>Selected Office Out Date : {selectedOfficeOut}</p>` | none | date+time | same; `totalWorkingHours` is **not recomputed** on edit |
| `Lunch In:` | `lunchIn` | same; debug `<p>Selected Lunch in Date : {…}</p>` | none | date+time | handler `handleLunchIn(time, timeString)` reads the **global `window.event`** (L141-145) |
| `Lunch Out:` | `lunchOut` | same; debug `<p>Selected Date : {…}</p>` | none | date+time | – |
| `Break In:` (`<label for="officeIn">`; wrong `for`) | `breakIn` | same; debug `<p>Selected Date : {…}</p>` | none | date+time | – |
| `Break Out:` | `breakOut` | same; debug `<p>Selected Date : {…}</p>` | none | date+time | – |

- **Modal title:** `` attendanceRecord ? `Update Attendance (${attendanceRecord?.user?.email}) (${formatDateAlphabetic(attendanceRecord?.date)})` : 'Create Attendance' `` (locale-dependent date text).
- **Buttons:**
  - `Submit`: `htmlType="submit"`, `style={{backgroundColor:"#0b3661"}}`. It is a default-type button, so the text is dark on dark.
  - `Cancel`: `type="primary"`, `style={{backgroundColor:"#FF4D4F"}}`, reloads the page.
- **Dead state:** `initialFormData`, `handleClose` and `isOpen`/`formData` are unused. `isAdmin` is computed but unused.

##### 3.6 Upgrade hazards
- `Modal visible={showForm}` (L185). It is **deprecated**: antd 5 warns, and v6 removes it. The source comment wrongly says "should be visible".
- `onClose` is not a Modal prop (L189).
- `destroyOnClose` (L192).
- `<label for=…>` (L224, L258, L279, L297, L317, L333) triggers React `htmlFor` warnings.
- Global `event` (L143).
- `window.location.reload()` (L32).
- moment via the helper.
- `useRef` imported from react-redux (L6).
- Static `message`.
- `toLocaleDateString(undefined, …)` in the title can cause SSR/CSR text mismatch if the modal is server-rendered.

##### 3.7 Quirks
1. **Edit is effectively impossible for punches that already exist**, because the value is pinned. Only empty punches can be set. Untouched fields send `undefined`, which JSON drops, so the server keeps the old values.
2. The create path sends a `'true'`/`'false'` string for Boolean fields, `user: undefined`, and lowercase `'present'`.
3. The ipify call leaks the admin's public IP to a third party and runs twice.

---

#### 4. AttendanceRegister.js

##### 4.1 Overview
- **Purpose:** Dashboard "punch clock" for the logged-in user. It shows a live clock in the table header and buttons for Office In, Lunch In/Out, Break In/Out and Office Out.
- **"use client":** yes.
- **Export:** `export default function AttendanceRegister()` (L11).
- **Props:** none. It reads `state.users.currentUser` and `state.loaders.loading`.
- **Imported by:** `src/app/page.js:2`, rendered at `:139`.

##### 4.2 Components and libraries
- **antd:** Table 1, Button 7 (6 in the row render plus 1 standalone Office In), Col 7, Row 1, Divider 1, `message` 13 calls.
  - `Statistic` is used only for `const { Countdown } = Statistic`, which is unused.
  - Imported but unused: `Popconfirm`, `Card`.
- **Loader:** imported from `./Loader` (other files use `./Loaders`).
- **Other:** `axios, { all }` (`all` unused). `getDateFormat` is unused.

##### 4.3 API calls

| # | Line | Method | Endpoint | Body | Mechanism | UX |
|---|---|---|---|---|---|---|
| 1 | 88 | GET | `/api/attendance/todayattendance/${currentUser._id}` | – | axios in `useEffect [ipAddress]`, so it runs twice | sets `allAttendance`. Error: `message.error(err.message)`. The server returns today's records for that user |
| 2 | 109 | GET | `https://api.ipify.org/?format=json` | – | axios | – |
| 3 | 133 | POST | `/api/attendance` | `{user: currentUser?._id, date: new Date(), officeIn: new Date(), status:"Present", ipAddress}` | axios | `message.success(response.data.message)`, then `refreshPage(true)`, which does `window.location.reload(status)` after 500 ms |
| 4 | 166 | PUT | `/api/attendance` | `{_id, lunchIn: new Date(), buttonDisabledLunchIn: true}` | axios | success, then reload |
| 5 | 189 | PUT | `/api/attendance` | `{_id, lunchOut: new Date(), buttonDisabledLunchOut: true}` | axios | same |
| 6 | 210 | PUT | `/api/attendance` | `{_id, breakIn: new Date(), buttonDisabledBreakIn: true}` | axios | same |
| 7 | 232 | PUT | `/api/attendance` | `{_id, breakOut: new Date(), buttonDisabledBreakOut: true}` | axios | same |
| 8 | 264 | PUT | `/api/attendance` | `{_id, officeOut: officeOutTime, totalWorkingHours: "HH:MM:SS", buttonDisabledOfficeOut: true}` | axios | same |

All timestamps come from the **client clock** (`new Date()`), which is spoofable.

**Computed field:** `totalWorkingHours` is officeOut minus officeIn, formatted as zero-padded `HH:MM:SS` (L250-260). Lunch and break time are **not** deducted.

##### 4.4 Actions
- Punch in, lunch in/out, break in/out, punch out.
- There is no form. Every button is an immediate write followed by a full page reload.

##### 4.5 Forms and fields
None. Column header: `<h3 style={{color:"#0a357b", textAlign:'center'}}> Punch Your Attendance Here - {currentTime.toLocaleTimeString()}</h3>`, which updates every 1 s through `setInterval` (L46-52).

Button labels (verbatim, inside `<Col span={3}>`):

| Label | Colour | Disabled when |
|---|---|---|
| `" Office In"` | `#52c41a` | `record.buttonDisabledOfficeIn` |
| `" Lunch In"` | `#13c2c2` | `record.buttonDisabledLunchIn` |
| `"Lunch Out"` | `#13c2c2` | `record.buttonDisabledLunchOut` |
| `" Break In"` | `#722ed1` | `record.buttonDisabledBreakIn` |
| `" Break Out"` | `#722ed1` | `record.buttonDisabledBreakOut` |
| `"Office Out"` | `#f5222d` | `record.buttonDisabledOfficeOut` |

The standalone `" Office In"` button and a `Divider` show only when `allAttendance.length === 0`.

##### 4.6 Upgrade hazards
- `class=` instead of `className` on three divs (L315-317) triggers React warnings.
- `window.location.reload(status)` takes a non-standard argument (L58).
- `currentTime.toLocaleTimeString()` is rendered from `useState(new Date())`. This causes a **hydration mismatch**, because client components are SSR'd in the App Router.
- `currentUser._id` has no optional chaining (L87) and crashes if Redux is not yet populated.
- Static `message`.

##### 4.7 Quirks
1. `dispatch(SetLoading(flase))` at L277 is a **ReferenceError typo** in the Office Out error path, so the loader sticks.
2. `setIsButtonDisabled(allAttendance.buttonDisabled)` (L92) reads stale state from an array, so it is always `undefined`.
3. Several `.then` handlers set `SetLoading(true)` (L90, L141, L168, …), relying on `finally` or the page reload to clear it.
4. In the `.catch` at L97, `console.log(response.message)` reads the pending promise.
5. The status string is `"Present"` here and `'present'` in AttendanceForm.
6. Every punch reloads the whole page after 500 ms.
7. The per-row "Office In" button POSTs a **new** record rather than updating the row.

---

#### 5. AllAttendanceByUser.js

##### 5.1 Overview
- **Purpose:** Dashboard attendance table.
  - Admins see **today's** attendance for all users.
  - Employees see their own **current-month** records.
- **"use client":** yes.
- **Export:** `export default function AllAttendanceByUser()` (L13).
- **Props:** none.
- **Imported by:** `src/app/page.js:3`, rendered at `:144`.

##### 5.2 Components and libraries
- **antd:** Table 1 (`bordered`, `size="small"`, controlled pagination), `message` 5 calls.
  - Imported but unused: `Button`, `Popconfirm`.
- **moment:** used for rendering with a strict ISO check.
- **Unused imports:** `useRouter`, `useParams` (next/navigation), and `Loader` from `./Loaders` (imported but never rendered).

##### 5.3 API calls

| # | Line | Method | Endpoint | Mechanism | UX |
|---|---|---|---|---|---|
| 1 | 33 | GET | `/api/attendance/todayattendance/` (trailing slash) | axios, `useEffect []`, when `isAdmin` (`currentUser?.userType === "employer" \|\| currentUser?.role === "admin"`) | `message.info(response.data.message)` |
| 2 | 47 | GET | `/api/attendance/${currentUser._id}` | axios, non-admin | `message.info(response.data.message)`. The server range is first of month to `$lt` last day of month at 00:00, so **the last day of the month is excluded** (server bug) |

Errors: `message.error(err)` receives an object.

##### 5.4 Actions
Read-only.

##### 5.5 Forms and fields
None.

**Columns** (verbatim titles):

| Title | Data | Width | Render |
|---|---|---|---|
| `S.No` | index+1 | 80 | fixed left |
| `Date` | `date` | 130 | `DD-MM-YYYY`, or `-` if not strict ISO |
| `User` | `['user','firstName']` | 130 | value or `-` |
| `OfficeIn` | `officeIn` | 130 | `hh:mm:ss A` or `-` |
| `Lunch In` | `lunchIn` | 130 | `hh:mm:ss A` or `-` |
| `Lunch Out` | `lunchOut` | 150 | `hh:mm:ss A` or `-` |
| `Break In` | `breakIn` | 130 | `hh:mm:ss A` or `-` |
| `Break Out` | `breakOut` | 130 | `hh:mm:ss A` or `-` |
| `OfficeOut` | `officeOut` | 130 | `hh:mm:ss A` or `-` |
| `Work Hours` | `totalWorkingHours` | 130 | value or `-` |
| `IP Address` | `ipAddress` | 130 | value or `-` |
| `Status` | `status` | 130 | **computed**: `record.totalWorkingHours ? 'Present' : 'Absent'` (ignores the stored `status`) |

Pagination is controlled: `{current, pageSize}` from state, `onChange` updates them, and the default pageSize is 10.

##### 5.6 Upgrade hazards
- `class=` on three divs (L268-270).
- `align="left"` is not a Table prop.
- `currentUser._id` has no optional chaining (L29).
- moment.
- Unused `useParams`.
- Static `message`.

##### 5.7 Quirks
- Someone still clocked in (no `totalWorkingHours` yet) shows as **Absent**.
- The admin view shows only today, while the employee view shows the whole month.
- A large commented-out legacy column set remains in the file (L79-167).

---

#### 6. ShowCurrentUserAttendances.js

##### 6.1 Overview
- **Purpose:** Older read-only attendance table that takes `allAttendance` as a prop.
- **"use client":** yes.
- **Export:** `export default function ShowCurrentUserAttendances({allAttendance})`.
- **Imported by:** **nothing**. The only reference is commented out at `src/app/page.js:8`. **This is dead code.**

##### 6.2 Components and libraries
- antd Table 1 (`pagination={false}`, `scroll.y 1200`).
- moment.
- Unused: `Button`, `Popconfirm`, `message`, `useRouter`, `useParams`, `axios`.
- `isAdmin` is computed but unused.

##### 6.3 to 6.5 API, actions and fields
None.

**Columns** (verbatim titles, including trailing spaces):

| Title | Data |
|---|---|
| `S.No` | – |
| `Date` | `DD-MM-YYYY` |
| `User` | `['user','email']` |
| `OfficeIn ` | `hh:mm:ss A` |
| `Lunch In ` | – |
| `Lunch Out  ` | – |
| `Break In ` | key `industry` |
| `Break Out  ` | – |
| `OfficeOut ` | – |
| ` Work Hours` | – |
| `IP Address` | – |
| `Status` | key `"status? Present:Absent"` |

##### 6.6 Hazards and quirks
- `moment(undefined).format()` renders the **current time** for any missing punch, so a null `lunchIn` displays as "now".
- Do not port this file; it is dead code.

---

#### 7. CityForm.js

##### 7.1 Overview
- **Purpose:** Modal that creates a city linked to a state.
- **"use client":** yes.
- **Export:** named `export const CityForm` (L13).
- **Props:** `{showForm, setShowForm, reloadData}`.
- **Imported by:** `src/app/cities/page.js:4`, rendered at `:153`.

##### 7.2 Components and libraries
- **antd:** Modal 1 (width 400), Form 1, Form.Item 3, Input 1, Select 1, Option 1 (mapped), Row 1, Col 3, Button 2, `message` 3 calls.
- **Other:** Loader from `./Loaders`; Redux `SetLoading`; `useRouter` (unused); `Form.useForm` (unused).

##### 7.3 API calls

| Line | Method | Endpoint | Body | Mechanism | UX |
|---|---|---|---|---|---|
| 70 | GET | `/api/states` | – | axios, `useEffect []`, on page load (always mounted) | `message.info("States List Refreshed")` |
| 42 | POST | `/api/cities` | `{...values, state: selectedState}` | axios | `message.success(response.data.message)`, close, `reloadData()`. **No error toast**: errors are only `console.log`ged |

##### 7.4 Actions
Create city. Cancel reloads the page.

##### 7.5 Form and fields
`<Form layout="vertical" onFinish={onFinish}>`, with no initialValues.

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `City Name` | `name` | Input | **none** | free text | an empty city can be created; no cap or trim on the client (the model trims) |
| `Select State ` | `state` | Select from API `/api/states` (`_id→name`), placeholder `Select a State name`; debug `<p>Selected option: {selectedState}</p>` | none (rules commented out, with the stale message "Please select a client!") | select | not required; `state` is sent from React state, which duplicates the form value |

##### 7.6 Upgrade hazards
- `window.location.reload()` (L24).
- `destroyOnClose` (L108).
- Unused `useRouter`/`useParams`.
- Static `message`.

##### 7.7 Quirks
- The states toast fires on page load even while the modal is closed.
- The modal is fixed at width 400 while the wrapper is `w-[1420px]`.

---

#### 8. CityEditForm.js

##### 8.1 Overview
- **Purpose:** Modal that updates a city. It falls back to create when no record is passed.
- **"use client":** yes.
- **Export:** named `export const CityEditForm`.
- **Props:** `{showEditForm, setShowEditForm, cityRecord, reloadData}`.
- **Imported by:** `src/app/cities/page.js:5`, rendered at `:159`.
  - Opened from the row action `ri-pencil-line`, which calls `setCityRecord(record); setShowEditForm(true)` (page L102-107).

##### 8.2 Components and libraries
Same as CityForm. `message` has 4 calls.

##### 8.3 API calls

| Line | Method | Endpoint | Body | UX |
|---|---|---|---|---|
| 96 | GET | `/api/states` | – | `message.info("States List Refreshed")` (on mount only, `[]`) |
| 41 | PUT | `/api/cities` | `{...values, _id: cityRecord._id, state: selectedState}` | success toast, close, reload. Errors: console only |
| 68 | POST | `/api/cities` | `{...values, state: selectedState}` | reachable only if `cityRecord` is falsy |

##### 8.4 Actions
Update city (create fallback). Cancel reloads the page.

##### 8.5 Form and fields
`initialValues={cityRecord}` (L146).

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `City Name` | `name` | Input | none | free text | can be blanked |
| `Select State ` | `state` | Select from `/api/states`, debug `Selected option:` | none | select | initialValue is the **populated state object**, so the Select shows the object or an id rather than a resolved label. Form.Item value overrides `value={selectedState}` |

##### 8.6 Upgrade hazards
Same as CityForm (L24, L137).

##### 8.7 Quirks
- **`setSelectedState(cityRecord?.state._id)` runs only in the mount effect (`[]`, L118-124).** The component mounts at page load with `cityRecord` undefined, so `selectedState` stays `undefined` for edits unless the user re-picks a state. The PUT then omits `state`, and the server keeps the old value.
- `cityRecord?.state._id` throws if `state` is null.
- Titles: `"Update  City"` (two spaces) / `"Create City"`.

---

#### 9. StateForm.js

##### 9.1 Overview
- **Purpose:** Create-state modal.
- **"use client":** yes.
- **Export:** named `export const StateForm`.
- **Props:** `{showForm, setShowForm, reloadData}`.
- **Imported by:** `src/app/states/page.js:4`, rendered at `:148`.
  - Opened from the page's add button (page L125).

##### 9.2 Components and libraries
- antd: Modal (width 400), Form, Form.Item 2, Input 1, Row 1, Col 2, Button 2, `message` 1.
- `Select` is imported, and `Option` is destructured but unused.
- `useRouter` is unused. Loader and Redux `SetLoading` are used.

##### 9.3 API calls
Line 34: `POST /api/states` with body `values` (`{name}`) via axios. Success: toast, close, `reloadData()`. Errors: console only.

##### 9.4 Actions
Create. Cancel reloads the page.

##### 9.5 Form and fields

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Name` | `name` | Input | none | free text | empty state names are allowed; no cap; no uniqueness check |

Modal title: `Create State`.

##### 9.6 Upgrade hazards
- `window.location.reload()` (L22).
- `destroyOnClose` (L64).
- Static `message`.

##### 9.7 Quirks
Silent failures: there is no error toast.

---

#### 10. StateEditForm.js

##### 10.1 Overview
- **Purpose:** Update-state modal, with a create fallback.
- **"use client":** yes.
- **Export:** named `export const StateEditForm`.
- **Props:** `{showEditForm, setShowEditForm, stateRecord, reloadData}`.
- **Imported by:** `src/app/states/page.js:5`, rendered at `:154`.
  - Opened from the row edit button, which calls `setStateRecord(record); setShowEditForm(true)` (page L99-100).

##### 10.2 Components and libraries
Same as StateForm. `message` has 2 calls.

##### 10.3 API calls
- L38: `PUT /api/states` with `{...values, _id: stateRecord._id}`.
- L59: `POST /api/states` with `values` (fallback).
- Errors: console only.

##### 10.4 Actions
Update (create fallback). Cancel reloads the page.

##### 10.5 Form and fields
`initialValues={stateRecord}` (L98).

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Name` | `name` | Input | none | free text | can be blanked |

Titles: `"Update  State"` (two spaces) / `"Create State"`.

##### 10.6 Upgrade hazards
- `window.location.reload()` (L22).
- `destroyOnClose` (L89).

##### 10.7 Quirks
Same validation as StateForm, so a rebuild should merge the two into one component.

---

#### 11. ClientForm.js

##### 11.1 Overview
- **Purpose:** Create or update a client company with address, state and city.
- **"use client":** yes. Note that L1 is a blank line and the directive sits on L2. That still works, because only comments and whitespace may precede it.
- **Export:** `export default function ClientForm`.
- **Props:** `{showForm, setShowForm, clientRecord, reloadData}`.
- **Imported by:** `src/app/clients/page.js:4`, rendered at `:287`.
  - Edit: page L217-218.
  - Add: page L248, `onClick={() => setShowForm(true)}`. **This does not clear `clientRecord`**, so after one edit, "Add" opens in Update mode with stale data.

##### 11.2 Components and libraries
- **antd:** Modal (width 800), Form (with `form={form}`), Form.Item 10, Input 7, Select 2 (`showSearch`), Option 2 (mapped), Row 1, Col 10, Button 2, `message` 4.
- **`import { set } from 'mongoose'` (L7)** pulls the server-only ORM into a client bundle. It is unused and is a build hazard.
- `useRouter` is unused.
- There is no Loader or Redux loading.

##### 11.3 API calls

| Line | Method | Endpoint | Body | UX |
|---|---|---|---|---|
| 83 | GET | `/api/states` | – | `console.log(response.message)` (undefined). `useEffect [clientRecord]` |
| 107 | GET | `/api/cities` | – | same. **The list is not filtered by the selected state** |
| 39 | PUT | `/api/clients` | `{...values, _id: clientRecord._id, city: selectedCity, state: selectedState}` | `form.resetFields()`, close, `message.success(response.data.message)`, `reloadData()`. Errors: console only |
| 60 | POST | `/api/clients` | `values` mutated with `city` and `state` (comma-operator statement, L57-60) | same |

##### 11.4 Actions
Create or update a client. Cancel reloads the page. `onReset` (L24) is defined but unused.

##### 11.5 Form and fields
`initialValues={{...clientRecord}}`, so state and city arrive as **populated objects**.

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Company Name` | `clientName` | Input | none | free text | no required rule or cap |
| `Industry` | `clientIndustry` | Input | none | free text | – |
| `Email` | `email` | Input | none | email | **no email rule**; no lowercase |
| `Mobile` | `mobile` | Input `type='number'` | none | phone | **`type="number"` on a phone**; no 10-digit rule |
| `Address 1` | `address1` | Input | none | free text | – |
| `Address 2` | `address2` | Input | none | free text | – |
| `Pincode` | `pincode` | Input `type='number'` | none | pincode | **`type="number"` on a pincode**; no 6-digit rule; scroll-wheel can change it |
| `Select State` | `state` | Select `showSearch` from `/api/states`, placeholder `Select a State`; debug `<p>Selected option: {selectedCity}</p>` (**shows the city under the state field**) | none (commented rules with "Please select a client!") | select | antd's default `optionFilterProp` is `value`, so typing a name searches **ObjectIds** and search is effectively broken |
| `Select City ` | `city` | Select `showSearch` from `/api/cities`, placeholder `Select a City`; debug `<p>Selected option: {selectedCity}</p>` | none | select | not filtered by state; same search issue |

**Transform:** `city` and `state` come from React state, seeded from `clientRecord?.city?._id` and `clientRecord?.state?._id` in the effect (L141-144).

**Titles:** `"Update  Client"` / `"Create Client"`.

##### 11.6 Upgrade hazards
- **The mongoose import in a client component** (L7). Next 15 may fail the client build, or bundle Node polyfills.
- `window.location.reload()` (L19).
- `destroyOnClose` (L159).
- Static `message`.

##### 11.7 Quirks
- Stale-record "Add" bug (in the parent).
- No error feedback.
- The state Select's debug line shows the city.
- City and state are not linked.

---

#### 12. DepartmentForm.js

##### 12.1 Overview
- **Purpose:** Create or update a department.
- **"use client":** yes.
- **Export:** named `export const DepartmentForm`.
- **Props:** `{showForm, setShowForm, departmentRecord, reloadData}`.
- **Imported by:** `src/app/departments/page.js:4`, rendered at `:154`.
  - Edit: page L106-107.
  - Add: page L132, labelled `Add Department`. It does **not** reset the record (stale-record bug).

##### 12.2 Components and libraries
- antd: Modal (width 400), Form, Form.Item 4, Input 3, Row 1, Col 3, Button 2, `message` 2.
- `Select`/`Option` and `useRouter` are unused.
- No loader.

##### 12.3 API calls
- L27: `PUT /api/departments` with `{...values, _id}`.
- L44: `POST /api/departments` with `values`.
- Success: toast, close, reload. Errors: console only.

##### 12.4 Actions
Create or update. Cancel reloads the page.

##### 12.5 Form and fields
`initialValues={departmentRecord}`.

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Dept Name` | `name` | Input `required` | native `required` | free text | no cap or uniqueness |
| `Description` | `description` | Input | none | notes | single-line Input for a description; no cap |
| `Dept Code` | `deptCode` | Input `required` | native `required` | code | no format, uppercase or uniqueness check |

Titles: `"Update  Department"` / `"Create Department"`.

##### 12.6 Upgrade hazards
- `window.location.reload()` (L13).
- `destroyOnClose` (L70).

##### 12.7 Quirks
- Stale-record bug on Add.
- Silent errors.

---

#### 13. DesignationForm.js

##### 13.1 Overview
- **Purpose:** Create or update a designation.
- **"use client":** yes.
- **Export:** named `export const DesignationForm`.
- **Props:** `{showForm, setShowForm, designationRecord, reloadData}`.
- **Imported by:** `src/app/designations/page.js:4`, rendered at `:150`.
  - Edit: page L102-103.
  - Add: page L128, with no record reset.

##### 13.2 Components and libraries
- antd: Modal (width 400), Form, Form.Item 3, Input 2, Row 1, Col 2, Button 2, `message` 2.
- `Select` and `useRouter` are unused.

##### 13.3 API calls
- L28: `PUT /api/designations` with `{...values, slug, _id}`.
- L51: `POST /api/designations` with `{...values, slug}`.
- Errors: console only.

##### 13.4 Actions
Create or update. Cancel reloads the page.

##### 13.5 Form and fields
`initialValues={designationRecord}`.

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Name` | `name` | Input | **none** | free text | if empty, `values.name.replace` throws a TypeError, which is caught and only console-logged, so **submit silently does nothing** |
| `Description` | `description` | Input | none | notes | – |

**Computed field:** `slug = values.name.replace(/\s+/g, '-').toLowerCase().trim()` (L24, L46). `trim` runs after the replace, so leading or trailing whitespace becomes `-`. The slug is not checked for uniqueness.

Titles: `"Update  Designation"` / `"Create Designation"`.

##### 13.6 Upgrade hazards
- `window.location.reload()` (L14).
- `destroyOnClose` (L77).

##### 13.7 Quirks
- Silent failure on an empty name.
- Stale-record Add bug.

---

#### 14. HolidayForm.js

##### 14.1 Overview
- **Purpose:** Create or update a holiday (date, creator, reason).
- **"use client":** yes.
- **Export:** named `export const HolidayForm`.
- **Props:** `{addRecordForm, setAddRecordForm, holidayRecord, reloadData}`.
- **Imported by:** `src/app/holidays/page.js:4`, rendered at `:178`.
  - Edit: page L126-127.
  - Add: page L154-156. This page **does** reset the record with `setHolidayRecord(null)`.

##### 14.2 Components and libraries
- antd: Modal (width 800), Form (`form={form}`), Form.Item 3, Select 1, Option 1 (mapped), Input 1, Row 1, Col 3, Button 2, `message` 8.
- One native `<input type="datetime-local">`.
- Unused: `useRouter`, `user`, `findUser`, `signedBy` state.

##### 14.3 API calls

| Line | Method | Endpoint | Body | UX |
|---|---|---|---|---|
| 28 | GET | `/api/users//allusers` (**double slash**) | – | `message.info("Got All The Users")`. `useEffect [holidayRecord]` |
| 59 | PUT | `/api/holidays` | `values` mutated with `_id`, `user: selectedUser`, `date` | success toast, close, reload. Error: `message.error(err)` (object) |
| 77 | POST | `/api/holidays` | `values` mutated with `user` and `date` | same |

##### 14.4 Actions
Create or update. Cancel reloads the page.

##### 14.5 Form and fields
`initialValues={holidayRecord}`. `destroyOnClose` is also passed to `<Form>`, where it is not a Form prop.

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| `Date` (`<p>`) | `date` (native) | `<input type="datetime-local" className="datetime" id="date">`; debug `<p>Selected Date : {date}</p>` | **none** | date+time | a holiday is a **date**, but the input captures time; stored as a local `"YYYY-MM-DDTHH:mm"` String (model `date: String`); not required |
| `Created By` | `user` | Select from `/api/users//allusers`. Options are `<Option key={_id}>{email}</Option>` with **no `value` prop**, so rc-select falls back to the key. Placeholder `Created By`; debug `Selected option:` | Form.Item `required` (asterisk only) | select | not enforced; it should be the current user, not a picker |
| `Reason` | `reason` | Input | none | free text | no cap; not required |

Titles: `"Update  Holiday"` / `"Create Holiday"`.

##### 14.6 Upgrade hazards
- `window.location.reload()` (L22).
- `destroyOnClose` on both Modal (L107) and Form (L121).
- Static `message`.

##### 14.7 Quirks
- `user` on edit is seeded from `holidayRecord?.user?._id`, but Form.Item's initial value is the populated object.
- The double-slash URL depends on lenient routing.

---

#### 15. FileUploadForm.js

##### 15.1 Overview
- **Purpose:** Prototype generic file upload.
- **"use client":** NO.
- **Export:** `export default FileUploadForm`.
- **Props:** none.
- **Imported by:** **nothing**. A grep of `src` finds only the file itself. **This is dead code.**

##### 15.2 Components and libraries
- antd: Form 1, Form.Item 2, Upload.Dragger 1, Button 1 (`type="primary"`, `style={{background:"#ed4a61"}}`).
- Icon: `UploadOutlined` ×1.

##### 15.3 API calls
L13: `POST /api/uploads` with a `FormData` body (`file`). **There is no `/api/uploads` route** under `src/app/api`.

##### 15.4 to 15.5 Form and fields

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| (Dragger text `Click or drag file to this area to upload`, then `<UploadOutlined /> Upload`) | `upload` (`valuePropName="fileList"`, `getValueFromEvent={e => Array.isArray(e) ? e : [e]}`) | Upload.Dragger `name="files"`, `beforeUpload={() => false}` | none | file | `getValueFromEvent` wraps the `{file, fileList}` **event object** in an array, so `values.upload[0].originFileObj` is `undefined` and the upload is broken. No type or size limits |

##### 15.6 to 15.7 Hazards and quirks
Dead and broken. Do not port.

---

#### 16. FirebaseUploadsForm.js

##### 16.1 Overview
- **Purpose:** Create or update an "event" with attached files. Despite the name, it uses **no Firebase**: it posts to `/api/events`.
- **"use client":** yes.
- **Export:** named `export const FirebaseUploadsForm`.
- **Props:** `{showForm, setShowForm, eventRecord, reloadData}`.
- **Imported by:** `src/app/firebaseuploads/page.js:4`, rendered at `:204`.
  - Edit: page L154-155.
  - Add: page L181, with no record reset.

##### 16.2 Components and libraries
- antd: Modal (width 800), Form, Form.Item 4, Input 2, TextArea 1 (deep import L6, `rows={16}`), Upload.Dragger 1, Row 2, Col 5, Button 2, `message` 4.
- One native `<input type="datetime-local">`.
- Unused: `Select`, `selectedClients`, `selectedDepartment`, `useRouter`.
- Cloudinary constants are hard-coded (L18-19): `'dwhhx2vhc'`, `'test-cloudinary-uploads'`.

##### 16.3 API calls and upload handling

| Line | Method | Endpoint | Body | UX |
|---|---|---|---|---|
| 79 / 124 | – | `handleCloudinaryUpload(files)` | – | **undefined**: the function is commented out at L48-70. It throws a ReferenceError, which is caught and only console-logged |
| 91 | PUT | `/api/events` (header JSON) | `{_id, name, description, reason, eventDate, files: fileUrls}` | **never reached** |
| 135 | POST | `/api/events` | `{name, description, reason, eventDate, files}` | **never reached** |

On the HTTP error path, the code calls `message.success(err)` (L105, L149), which shows a **success** toast for errors.

**Upload:** `Upload.Dragger` with `multiple`, `listType='picture-card'`, `beforeUpload={() => false}` (manual) and a controlled `fileList` built from `files` (same mapping as UserForm). There is no type or size restriction. On edit, `setFiles(eventRecord.files)` seeds the list with URL **strings** used as `originFileObj`.

##### 16.4 Actions
Create or update an event with files. **Every submit is a no-op today.** Cancel reloads the page.

##### 16.5 Form and fields
- `initialValues={eventRecord}` is set on the Form.
- It is **also passed to Modal** (L168), where it is not a Modal prop.

| Label | name | Input | Validation | KIND | Red flags |
|---|---|---|---|---|---|
| (Dragger text `Click To Upload or Drag Your Files Here`) | `files` (state) | Upload.Dragger, multiple | none | file | no limits; images and files are both named `image-N.png` |
| `EventName` | `name` | Input | none | free text | – |
| `Description` | `description` | Input | none | free text | – |
| **(no label)** | `eventDate` (native) | `<input type="datetime-local" id="eventDate">` | none | date+time | **unlabelled** (an accessibility gap). On edit, the record's ISO Date (model `eventDate: Date`) does not fit the datetime-local format, so the input shows **empty** |
| `Event Details` | `reason` | TextArea `rows={16}` | none | notes | no cap |

Titles: `"Update  File "` / `"Create File "` (two spaces, trailing space).

##### 16.6 Upgrade hazards
- Deep TextArea import (L6).
- `window.location.reload()` (L25).
- `destroyOnClose` (L176).
- `initialValues` on Modal.
- Static `message`.
- The comma-expression `setEventDate(...), setFiles(...)` (L33-34).

##### 16.7 Quirks
- **The whole form is non-functional** because of the undefined upload function.
- Error toasts show as success.
- The misleading name: the real domain is Events.
- Stale-record Add bug.

---

#### Summary

##### Forms and fields
- **Forms:** 13. UserForm, UserEditForm, AttendanceForm, CityForm, CityEditForm, StateForm, StateEditForm, ClientForm, DepartmentForm, DesignationForm, HolidayForm, FileUploadForm and FirebaseUploadsForm.
- **Files with no form:** 3. AttendanceRegister (6 punch buttons), AllAttendanceByUser (table) and ShowCurrentUserAttendances (dead table).
- **Field controls:** 170. Counting UserEditForm's duplicated `bankName` and `accountNumber` once, there are 168 unique names.

| Form | Fields |
|---|---|
| UserForm | 67 (64 Form.Item + 2 native date + 1 upload) |
| UserEditForm | 68 (65 Form.Item incl. 2 duplicates + 2 native date + 1 upload) |
| AttendanceForm | 6 native datetime-local |
| CityForm | 2 |
| CityEditForm | 2 |
| StateForm | 1 |
| StateEditForm | 1 |
| ClientForm | 9 |
| DepartmentForm | 3 |
| DesignationForm | 2 (+ computed `slug`) |
| HolidayForm | 3 |
| FileUploadForm | 1 |
| FirebaseUploadsForm | 5 |

- **Fields with a real, enforced validation rule today:**
  - UserForm: 39 top-level fields via native `required` (37 antd Inputs + 2 native dates), 11 Form.List row fields (antd `rules` + native `required`), and 1 select rule (`empExpDetails`).
  - DepartmentForm: 2 native `required`.
  - Everything else: zero. That includes **all of UserEditForm** except its list rows.
- **Fields with any format rule** (email, regex, length, range): **zero** across all 13 forms. There is no `type:'email'`, no `pattern`, no `max`/`maxLength`, and `getAntdFormInputRules` is not used in any of these files.

##### Consolidated red flags (file:line)

**`type="number"` on identifiers and codes (FFR rule 2)**
- `UserForm.js:345` mobileNumber
- `UserForm.js:351` altMobileNumber
- `UserForm.js:913` accountNumber
- `ClientForm.js:202` mobile
- `ClientForm.js:217` pincode
- `UserEditForm.js:1053` accountNumber (duplicate)
- `UserEditForm.js:1087` accountNumber

**`type="number"` on amounts, percents, years and integers** (FFR guard test: any `type="number"` fails)
- UserForm: `:571` age, `:686` eduMarks, `:699` eduPassYear, `:787` empFrom, `:803` empUntil, `:830` totWorkedYears, `:854` grossCtc, `:860` grossSalaryPerMonth, `:882` pfPercentage, `:888` tdsPercentage, `:893` lopPerDay, `:939`/`:944`/`:949`/`:954`/`:959`/`:964` earnings
- UserEditForm: `:1032` esiPercentage, `:1042` pfPercentage, `:1060` tdsPercentage, `:1065` lopPerDay, `:1114`/`:1119`/`:1124`/`:1129`/`:1134`/`:1139` earnings

**Phone, amount or code field with no typing filter**
- UserEditForm: `:469` mobileNumber, `:475` altMobileNumber, `:723` age, `:1012` grossCtc, `:1018` grossSalaryPerMonth
- `UserForm.js:872` esiPercentage (text)
- Aadhaar `UserForm.js:612` / `UserEditForm.js:764`
- PAN `UserForm.js:617` / `UserEditForm.js:769`
- IFSC `UserForm.js:918` / `UserEditForm.js:1092`
- UPI `UserForm.js:928` / `UserEditForm.js:1102`
- ESI and PF numbers `UserForm.js:866`, `:877` / `UserEditForm.js:1026`, `:1037`
- userCode `UserForm.js:395` / `UserEditForm.js:542`
- deptCode `DepartmentForm.js:97`

**Email without an email rule**
- `UserForm.js:331`, `:338`
- `UserEditForm.js:455`, `:462`
- `ClientForm.js:197`

**No length cap anywhere.** Every Input and TextArea in all 13 forms lacks one. The most notable are the free-text TextAreas `UserForm.js:527`, `:536` and `FirebaseUploadsForm.js:238`.

**Required asterisk shown but not enforced** (Select or TextArea with only `Form.Item required`)
- UserForm: `:305` titles, `:413` workLocation, `:424` activeStatus, `:434` userType, `:457` department, `:469` designation, `:486` jobType, `:497` workingShift, `:509` workingFor, `:526` permanenetAddress, `:535` residentLocation, `:974` documentChecklist, `:993` signedBy
- `HolidayForm.js:144` user

**No validation at all on required business data**
- `CityForm.js:125` / `CityEditForm.js:155` name
- `StateForm.js:81` / `StateEditForm.js:107` name
- `ClientForm.js:185` clientName
- `DesignationForm.js:94` name (crashes the slug)
- `HolidayForm.js:129` date
- `AttendanceForm.js:225-342` punches

**Date handling**
- Native date and datetime inputs send raw local strings with no TZ: `UserForm.js:373`, `:544`; `UserEditForm.js:501`, `:699`; `AttendanceForm.js:225`, `:259`, `:280`, `:298`, `:318`, `:334`; `HolidayForm.js:129`; `FirebaseUploadsForm.js:227`.
- `new Date()` formatting with local getters: `UserForm.js:217-226` (unused); `UserEditForm.js:327-336` (used at `:508`, `:704`; gives `NaN-NaN-NaN` on null).
- moment parsing: `AttendanceForm.js:231-340` via `formatFullDate`; `AllAttendanceByUser.js:182-231`; `ShowCurrentUserAttendances.js:27-76` (`moment(undefined)` shows "now").
- `toLocaleDateString(undefined)`: `AttendanceForm.js:184`. `toLocaleTimeString()`: `AttendanceRegister.js:292` (hydration).
- Client-clock timestamps: `AttendanceRegister.js:135-136`, `:163`, `:186`, `:207`, `:229`, `:251`.

**Pinned (uneditable) inputs in edit mode**
- `UserEditForm.js:508`, `:704`
- `AttendanceForm.js:231`, `:265`, `:286`, `:304`, `:325`, `:340`

**Inconsistent validation between create and edit:** UserForm vs UserEditForm (see the table in section 2.6). The differences are: 39 fields required in create but not in edit; 11 fields that are number in one form and text in the other; 13 label or message strings that differ (9 labels, 4 messages), plus their placeholders; the missing relievedReason; the `empExpDetails` rule; and the 2 duplicate inputs.

**Data-loss and logic bugs**
- Photo wipe: `UserEditForm.js:228-242`.
- `signedBy: []`: `UserForm.js:36` + `:178`; `UserEditForm.js:37` + `:241`.
- Undeclared `currentUser`: `UserForm.js:178`; `UserEditForm.js:241`, `:295`.
- Undefined `handleCloudinaryUpload`: `UserEditForm.js:283`; `FirebaseUploadsForm.js:79`, `:124`.
- Precedence bug: `UserEditForm.js:900`.
- `flase` typo: `AttendanceRegister.js:277`.
- Stale `selectedState` on edit: `CityEditForm.js:118-124`.
- Slug crash on empty name: `DesignationForm.js:24`, `:46`.
- Broken `getValueFromEvent`: `FileUploadForm.js:25`, `:8`.
- Success toast on error: `FirebaseUploadsForm.js:105`, `:149`.
- Global `event`: `AttendanceForm.js:143`.
- Wrong label `for`: `AttendanceForm.js:224`, `:317`.
- Debug "Selected option" text in the UI: `UserForm.js:479`, `:1003`; `UserEditForm.js:626`, `:1178`; `CityForm.js:150`; `CityEditForm.js:180`; `ClientForm.js:240` (shows the city), `:264`; `HolidayForm.js:138`, `:155`; `AttendanceForm.js:268`, `:290`, `:307`, `:328`, `:343`.
- Password `console.log`: `UserForm.js:150`; `UserEditForm.js:210`.
- Stale record on Add (parent pages): `clients/page.js:248`, `departments/page.js:132`, `designations/page.js:128`, `firebaseuploads/page.js:181`.
- Firebase filename collision: `src/helpers/fileUploadHandling.js:10`.
- Server overrides userCode: `src/app/api/users/register/route.js:18-24`.
- Mongoose in a client component: `ClientForm.js:7`.

**Silent failures (no user-visible error)**
- CityForm, CityEditForm, StateForm, StateEditForm, ClientForm, DepartmentForm and DesignationForm: their `catch` blocks only `console.log`.

**Upgrade hazards summary**
- `visible`: `AttendanceForm.js:185`.
- `destroyOnClose`: 12 Modal sites, plus `HolidayForm.js:121` on Form.
- Deep imports `antd/es/input/TextArea`: UserForm L7, UserEditForm L7, FirebaseUploadsForm L6.
- `window.location.reload()` as Cancel or refresh in 13 of 16 files (every file except AllAttendanceByUser, ShowCurrentUserAttendances and FileUploadForm).
- Static `message` ×85.
- `class=` attributes: AttendanceRegister L315-317, AllAttendanceByUser L268-270.
- `label for=`: AttendanceForm.
- Missing `"use client"`: UserForm, UserEditForm, FileUploadForm.
- moment in 4 files (2 of them import it unused).
- `useRouter`/`useParams` imported but unused in 11 files. 7 of them also call `useRouter()` and never use the result.
- None of these files uses `next/router`, `useSearchParams`, `findDOMNode`, `defaultProps`, string refs, `localStorage`, `Tabs.TabPane`, `bodyStyle` or `dropdownClassName`.

##### All API endpoints (from these 16 files)

| Method | Endpoint | Files |
|---|---|---|
| GET | `/api/departments` | UserForm:48, UserEditForm:47 |
| GET | `/api/cities` | UserForm:71, UserEditForm:70, ClientForm:107 |
| GET | `/api/designations` | UserForm:91, UserEditForm:90 |
| GET | `/api/states` | CityForm:70, CityEditForm:96, ClientForm:83 |
| GET | `/api/users//allusers` | HolidayForm:28 |
| GET | `/api/attendance/todayattendance/${userId}` | AttendanceRegister:88 |
| GET | `/api/attendance/todayattendance/` | AllAttendanceByUser:33 |
| GET | `/api/attendance/${userId}` | AllAttendanceByUser:47 |
| GET | `https://api.ipify.org/?format=json` (external) | AttendanceForm:52, AttendanceRegister:109 |
| POST | `api/users/register` (relative) | UserForm:190, UserEditForm:300 (dead) |
| PUT | `api/users/register` (relative) | UserEditForm:254 |
| POST | `/api/attendance` | AttendanceForm:109, AttendanceRegister:133 |
| PUT | `/api/attendance` | AttendanceForm:77; AttendanceRegister:166, 189, 210, 232, 264 |
| POST / PUT | `/api/cities` | CityForm:42, CityEditForm:68 / CityEditForm:41 |
| POST / PUT | `/api/states` | StateForm:34, StateEditForm:59 / StateEditForm:38 |
| POST / PUT | `/api/clients` | ClientForm:60 / ClientForm:39 |
| POST / PUT | `/api/departments` | DepartmentForm:44 / DepartmentForm:27 |
| POST / PUT | `/api/designations` | DesignationForm:51 / DesignationForm:28 |
| POST / PUT | `/api/holidays` | HolidayForm:77 / HolidayForm:59 |
| POST / PUT | `/api/events` | FirebaseUploadsForm:135 / :91 (both unreachable) |
| POST | `/api/uploads` (**route missing**) | FileUploadForm:13 (dead) |
| Storage | Firebase Storage `products/${file.name}` | UserForm:167, UserEditForm:228 (via `helpers/fileUploadHandling.js`) |

- **Mechanism:** 100% direct axios. There is no react-query, no `fetch` and no shared API client.
- **Response contract:** `response.data.message` and `response.data.data`.

##### antd component totals across these 16 files
JSX occurrences, with comments stripped:

| Component | Total |
|---|---|
| Form.Item | 172 |
| Col | 159 |
| Input | 120 |
| Option | 87 |
| Button | 36 |
| Row | 30 |
| Select | 29 |
| Divider | 19 |
| Form | 13 |
| Modal | 12 |
| TextArea | 5 |
| Form.List | 4 |
| Space | 4 |
| Upload.Dragger | 4 |
| Table | 3 |
| `message` static calls | 85 |

- **Icons:** MinusCircleOutlined 4, PlusOutlined 4, UploadOutlined 1. **No remixicon** in these files; the `ri-*` buttons live in the parent pages.
- **Imported but never rendered:** DatePicker (UserForm, UserEditForm), Popconfirm (AttendanceForm, AttendanceRegister, AllAttendanceByUser, ShowCurrentUserAttendances), Statistic/Countdown and Card (AttendanceRegister), Table/Divider (AttendanceForm).
- **Native elements:** `<input type=date>` 4, `<input type=datetime-local>` 8, `<label>` 6, `<img>` 1.


---

## Appendix D. Components: task forms and task widgets (8 files)

_Source: per-file reader report, included verbatim (headings demoted two levels)._

### Frontend inventory — Task components (compsTasks)

Scope: `src/components/taskForm.js`, `src/components/taskFormEmployee.js`, `src/components/OLD_taskForm.js`, `src/components/TaskFormAdmin.js`, `src/components/TaskFormSales.js`, `src/components/TaskBulkAssigForm.js`, `src/components/TaskCountForEmps/page.js`, `src/components/TasksStatusCount/page.js`.
Project root: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms`. Read-only extraction; every file read in full. Line numbers refer to the files as they are on disk today.

Stack facts that matter here (from `package.json`): antd `^5.11.1`, next `^14.0.2`, react `^18.2.0`, moment `^2.29.4`, @tanstack/react-query `^5.56.2`, firebase `^10.7.1`, axios `^1.5.0`.

#### Conventions used in this document

- **Verbatim strings** are in backticks or code blocks and are copied byte-for-byte from source (typos, double spaces, trailing spaces and `&nbsp;` entities kept). Static option lists and status arrays are spliced straight out of the source files by script, not retyped.
- **(\*)** after a label = the label JSX also has `<span style={{ color: 'red' }}>*</span>`. It is **decoration only**: it does not validate anything.
- **(antd\*)** = the `Form.Item` has the `required` prop. In antd this only draws the asterisk; it does **not** validate without `rules`.
- **native required** = the child `<Input required />` passes the HTML `required` attribute to the DOM `<input>`. antd `Form` renders a real `<form>` without `noValidate`, so the browser's constraint validation **does** block submit with the browser's own tooltip. That is the only working "required" check in F1 and F2.
- **UNBOUND** = a `Form.Item` with `name` whose children are an array (for example a `Select` followed by `{selectedCity}` text). antd logs the warning "A `Form.Item` with a `name` prop must have a single child element" and does **not** connect the control to the form store. The field still exists in `values` with its `initialValues` value, but what the user picks is not captured. The component's own `value`/`onChange` state is the only channel.
- **Overridden value** = on a bound `Form.Item`, antd clones the child with the store's `value`. Any `value={...}` / `defaultValue` written on the child is ignored (antd warns "`defaultValue` will not work on controlled Field"), but the child's own `onChange` still fires after the store's.
- Props, payload objects, `rules` arrays and initialValues written inline on one line are **condensed** from multi-line source (whitespace and comments dropped, `…` marks omissions). The strings inside them are verbatim.
- KIND vocabulary = FFR v1.0 kinds; pickers are `select` / `file` / `checkbox` / `month` / `time` (plus `date` for date pickers).
- **Hidden characters.** Several status strings contain **U+00A0 NO-BREAK SPACE**, not ASCII spaces (see 1.8a). When I quote them in prose I write them JSON-escaped (`"Call Unanswered "`). The spliced code blocks contain the raw bytes. A rebuild that retypes these strings with normal spaces **will change stored values and break the counters**.

#### Where each file is used

| File | Default export (function name) | Imported by | Rendered? | Status |
|---|---|---|---|---|
| `src/components/taskForm.js` | `TaskForm` | `src/app/tasks/page.js:5` | yes, `src/app/tasks/page.js:701-708`, mounted only while `showTaskForm` is true; opened by the row pencil button (`tasks/page.js:535-538`, `setUpdateTask(record); setShowTaskForm(true)`) | **LIVE**: the edit form for **every** role |
| `src/components/taskFormEmployee.js` | `TaskFormEmployee` | `src/app/tasks/page.js:18` | yes, `tasks/page.js:710-717`, mounted while `showEmployeeTaskForm`; opened by the `Add Task emp` button shown only when `!isAdmin` (`tasks/page.js:589-598`) | **LIVE**: employee create (plus an accidental edit, see quirks) |
| `src/components/OLD_taskForm.js` | `TaskForm` (same name as taskForm.js) | nobody | no | **DEAD** |
| `src/components/TaskFormAdmin.js` | `TaskFormAdmin` | `src/app/tasks/page.js:13`, `src/app/tasks/admin/page.js:4` | `tasks/page.js:719-723`, **always mounted** (Modal hidden until `showAdminTaskForm`); opened by `Add Task`, which only admins see (`tasks/page.js:578-587`). In `tasks/admin/page.js:604-611` it gets the **wrong props** (`showTaskForm`, `setShowTaskForm`, `task`), so `open` is `undefined` and the modal never shows there | **LIVE** on /tasks; **dead in practice** on /tasks/admin |
| `src/components/TaskFormSales.js` | `TaskForm` (third component with this name) | nobody | no | **DEAD** |
| `src/components/TaskBulkAssigForm.js` | `TaskBulkAssign` (imported as `TaskBulkAssignForm`) | `src/app/tasks/page.js:20` | `tasks/page.js:725-731`, always mounted; opened by `Edit Selected` (admin and rows selected, `tasks/page.js:606-617`) | **LIVE** |
| `src/components/TaskCountForEmps/page.js` | `TaskCountForEmps` | `src/app/page.js:7` | yes, `src/app/page.js:154-157` (dashboard, every role) | **LIVE** |
| `src/components/TasksStatusCount/page.js` | `TasksStatusCount` | `src/app/page.js:6` | **no**: the only usage is commented out (`src/app/page.js:147-151`; the `<TasksStatusCount allTasks={allTasks} />` block is inside a `{/* … */}` comment) | **DEAD** (import only) |

`TaskCountForEmps/page.js` and `TasksStatusCount/page.js` are ordinary components that happen to be named `page.js`. They sit under `src/components`, not `src/app`, so they are **not routes**. Rename them in the rebuild (for example `TaskCountForEmps.tsx`) so nobody mistakes them for App Router segments.

---

#### 1. `src/components/taskForm.js` — `TaskForm` (Form **F1**)

##### 1.1 Identity
- Purpose: the "Update Task" modal for one recruitment task (candidate details, CTC, client, status plus status-specific sub-fields, remarks). It also shows the task's **Status History** table. It is the only edit path for tasks from `/tasks`, for all roles.
- `"use client"` at L1. Default export `TaskForm` (L16).
- Props: `{ showTaskForm, setShowTaskForm, task, reloadData }`. `task` is the full row record from the tasks table (populated `client`, `assignedTo`, `assignedBy`, `experienceIn`).
- Redux: `state.users.currentUser` (L78), `state.loaders.loading` (L79). `const isAdmin= currentUser?.userType==="employer"` (L80), `const isEmployee = currentUser?.userType==="employee"` (L81). Any other userType gets **no status Select at all**.
- Dead code inside: `handleReset` (L545-547, uses an undefined `formRef`), `handleRemove`/`formItems` (L622-625), `handleDateInterviewChange` (L482-486), `adminSelection` (L426-430), the `taskStatus` state and `gettaskStatus` filtering (L320-341; the filtered list is never rendered), `excludedStatusSlugs` (L298-317), `CLOUD_NAME = 'dwhhx2vhc'` / `UPLOAD_PRESET = 'test-cloudinary-uploads'` (L40-41, unused here), states `name/email/phone/files/selected/selectedStatus/selectedClient/selectedCity…` that are never sent, and many commented blocks.

##### 1.2 Libraries / antd usage
- antd imports (L2): `Button, Form, Input, Modal, Radio, Select, DatePicker, TimePicker, InputNumber, Upload, message, Col, Row, Space, Table`. **Unused**: `Radio, DatePicker, TimePicker, InputNumber, Upload, Space`.
- JSX element counts (comments excluded): Modal 1, Form 1, Form.Item 38 (37 fields plus 1 button wrapper), Input 16, TextArea 2, Select 20, `Option` 194, `Select.Option` 74, Button 2, Row 15, Col 39, Table 1. Static `message` calls: 14 (L119, 124, 147, 152, 178, 204, 231, 257, 276, 283, 339, 597, 605, 610).
- Icons: none (no @ant-design/icons, no remixicon).
- Other: `axios`; `moment` imported (L5) but unused directly. moment is used through `formatDate` (`src/helpers/dateAndTimeFormatting.js`: `const format = includeTime ? 'YYYY-MM-DDTHH:mm' : 'YYYY-MM-DD';` then `moment(dateString).format(format)`) at L1289/1304/1319/1577 and through `getDateFormat` (`src/utils/helpers`, `moment(date).format("DD - MMMM - YYYY, h:mm A")`) at L668. Also imported but unused: `StatusComponent` (L10), `uploadImagesAndReturnUrls` (L11), `getDateMonthYearFormat`, `getMonthYearFormat` (L13). `Loader` from `./Loaders` is shown while `loading` (L678).

##### 1.3 API calls (all axios, none via react-query). Every one fires on **each open**, because the component remounts each time (useEffect `[]`, L435-472)
| # | Line | Method + endpoint | Body | Effect / toast |
|---|---|---|---|---|
| 1 | L116 | GET `/api/users/allusers` | – | `setAllUsers`; `message.info("Users List Refreshed")` |
| 2 | L144 | GET `/api/clients` | – | `setClients`; `message.info("Clients List Refreshed")` |
| 3 | L169 | GET `/api/cities` | – | `setCities` |
| 4 | L195 | GET `/api/states` | – | `setStates` |
| 5 | L222 | GET `/api/experiences` | – | `setExperiences` |
| 6 | L322 | GET `/api/status` (gettaskStatus) | – | `setTaskStatus(filteredStatus)`, **never rendered** (duplicate of #7) |
| 7 | L248 | GET `/api/status` (getAllStatus) | – | `setAllStatus`; names appended to the status Select |
| 8 | L273 | GET `/api/tasks/tracker/${task?._id}` | – | `setAllStatusTracker`; `message.success("setAllStatusTracker List Refreshed")` (a developer string shown to users) |
| 9 | L594 | PUT `/api/tasks` | `updatedValues` (see 1.5) | `setShowTaskForm(false)`; `message.success(response.data.message)`; `reloadData()` |
| 10 | L602 | POST `/api/tasks/tracker` | `statusTrackerValues` (see 1.5) | `setShowTaskForm(false)`; `message.success(response.data.message)`; `reloadData()` **a second time** |

Error handling: the `.catch` blocks call `message.error(err)` with the **error object**, not a string (L124, 152, 178, 204, 231, 257, 283). The submit `catch` uses `message.error(error.message)` (L610). Each fetcher toggles the global `SetLoading` on its own, so the 7 parallel fetches race to switch the global loader off.

##### 1.4 Actions
- **Edit / status change** (submit): PUT the task, then POST a status-tracker row. The tracker row is posted **even when the status did not change**.
- **Cancel** button: `window.location.reload()` (L617-620), a full page reload, not just a modal close. The Modal `X` (`onCancel`) only closes.
- **View history**: the Status History table under the form.
- No create path: the title reads `Add Task` when `task` is falsy, but `handleSubmit` always does `_id: task._id` (L557). The only caller always passes a task.

##### 1.5 onFinish transform (L549-615), verbatim
```js
  const handleSubmit = async (values) => {
    dispatch(SetLoading(true));
    const selectedAssignedBy= task?.assignedBy?._id || currentUser?._id
  //update Query
      try {
       
        const updatedValues = {
          ...values,
          _id: task._id, 
          interviewDate: interviewDate,
          //client: selectedClient,
          assignedTo: selectedAssignedTo,
          assignedBy:selectedAssignedBy,
          selectedExperience: selectedExperience,
         // candidatelocation: selectedCity,
          selectedTotalYearsOfExp: selectedTotalYearsOfExp,
          selectedCurrentCtc: selectedCurrentCtc,
          selectedExpectedCtc: selectedExpectedCtc,
          selectedCurrentOrganisation: selectedCurrentOrganisation,
          sourcedFromOthers: selectedSource ,
          taskStatus: selectedTaskStatus,
          experienceIn: selectedExperience,
          statusOrganisationNeedToSpecify: selectedSpecifyClient,
          organisationNeedToSpecify: selectedSpecifyClient,
          dob:selectedDob,
          statusFollowUpDate:selectedFollowUpDate,
          statusecondFollowUpDate:selectedSecondFollowUpDate,
          statusLastFollowUpDate:selectedThirdFollowUpDate,
          statusInterviewDate:selectedStatusInterviewDate,
          statusInterviewLocation:selectedStatusInterviewLocation,
          statusScheduledForDiffCompany: selectedScheduledForDiffCompany,
    
        };

        const statusTrackerValues={
          task: task?._id,
          currentDateAndTime: Date.now,
          previousStatus: task?.taskStatus,
          currentStatus: selectedTaskStatus,
          updatedBy: currentUser._id,
          updatedDateAndTime: Date.now,
          remarks: task?.remarks

        }

        await axios.put("/api/tasks", updatedValues)
          .then((response) => {
            setShowTaskForm(false);
            message.success(response.data.message);
           reloadData()
           
          })

        await axios.post("/api/tasks/tracker", statusTrackerValues)
          .then((response) => {
            setShowTaskForm(false);
            message.success(response.data.message);
            reloadData()
          })
      } catch (error) {
        dispatch(SetLoading(false));
        message.error(error.message)
        
      }finally{
        dispatch(SetLoading(false));
      }
    }
```
Consequences a faithful rebuild must reproduce or knowingly fix:
- `values` holds only **registered** fields (antd). Keys from `...task` that are not fields are not echoed, apart from the explicit `_id`.
- Many keys are then **overwritten from component state**. A state that is still `undefined` makes JSON drop the key, so the server keeps the old value:
  - `assignedTo: selectedAssignedTo`: state starts `undefined` (L455 commented), so the Assigned To select only takes effect once the user changes it.
  - `sourcedFromOthers: selectedSource`: **bug**. It overwrites the free-text "Other Sources" with the *dropdown value* (`"others"`) or `undefined`. Whatever the user types in Other Sources is never saved.
  - `experienceIn: selectedExperience`: init `task?.experienceIn` (L464). That is a **populated object** in edit mode, so an object goes back to an ObjectId field unless the user re-picks. Picking `Nil` sends `"Nil"` to an ObjectId field (server cast error).
  - `dob`, `statusFollowUpDate`, `statusecondFollowUpDate`, `statusLastFollowUpDate`, `statusInterviewDate` come from the `handle*` state, which is set only by onChange. Untouched means `undefined` and the old value is kept.
  - `statusInterviewLocation:selectedStatusInterviewLocation`: this is the only channel, because that Form.Item is UNBOUND.
  - `taskStatus: selectedTaskStatus`: the only channel (UNBOUND). Init `task?.taskStatus`.
  - `statusOrganisationNeedToSpecify` **and** `organisationNeedToSpecify` both = `selectedSpecifyClient` (init `task?.statusOrganisationNeedToSpecify`).
  - `statusScheduledForDiffCompany: selectedScheduledForDiffCompany` (in addition to `values.scheduledForDiffCompany`).
  - Junk keys that are not in the Task schema (dropped by Mongoose strict mode): `selectedExperience`, `selectedTotalYearsOfExp`, `selectedCurrentCtc`, `selectedExpectedCtc`, `selectedCurrentOrganisation`, `organisationNeedToSpecify`. L459-463 seed all of these with `task?.selectedSource` (a copy-paste bug).
  - `assignedBy:selectedAssignedBy`, where `const selectedAssignedBy= task?.assignedBy?._id || currentUser?._id` (L551).
- `statusTrackerValues` has three bugs: `currentDateAndTime: Date.now` and `updatedDateAndTime: Date.now` are the **function reference**, not a call (JSON drops them). `remarks: task?.remarks` is the **old** remark, not the one just typed. `previousStatus` is the old `task.taskStatus`.
- Server `PUT /api/tasks` (`src/app/api/tasks/route.js:511-524`): if `_id` is present it runs `Task.findByIdAndUpdate(_id, {...reqBody})`.

##### 1.6 Form F1: initialValues (L696-706)
`{ ...task, interviewDate: task?.interviewDate, client: task?.client?._id, assignedTo: task?.assignedTo?._id, assignedBy: task?.assignedBy, experienceInSales, totalExperience, currentCtc, expectedCtc }`. There is no `form` prop (the `Form.useForm()` instance at L75 is never connected) and no `onFinishFailed`. Note `experienceIn` is **not** remapped, so the Select's store value starts as the populated object.

Text values in the Task model are mostly `String` with `default: "Nil"`. So a never-edited task shows the literal `Nil` in the text inputs, and a date input receiving `"Nil"` renders empty.

##### 1.7 Form F1: fields

All rows: Form = **F1** (antd `Form`, `layout="vertical"`, `onFinish={handleSubmit}`).

| # | Form | Line | Label (verbatim) | name | Input component | Validation today | KIND | Red flags / notes |
|---|---|---|---|---|---|---|---|---|
| 1 | F1 | 714-718 | `Task ` | `manualTask` | antd `TextArea` rows=15, style minHeight 300px, placeholder `Enter a description` | none | notes | Shown only if `task?.manualTask` is truthy. No cap. |
| 2 | F1 | 721-743 | `Candidate Name&nbsp;` (\*) | `candidateName` | antd `Input` with `required` attr | native required only. The antd rules are **commented out** (L731-740): required `Please input the candidate's name!`, pattern `/^[A-Za-z0-9 ]+$/` `Name can only contain alphanumeric characters and spaces.` | name | No cap, no trim, no charset filter. |
| 3 | F1 | 749-759 | `Candidate Phone&nbsp;` (\*) | `candidatePhone` | antd `Input required type="number"` | native required plus the browser number check | phone | **RED**: `type="number"` on a phone (accepts `e`, `-`, `.`, drops leading `0`/`+`, wheel-scroll changes value). No typing filter, no length cap, no pattern. Stored as String. |
| 4 | F1 | 764-784 | `Candidate Alternative Number` | `candidateAlternatePhone` | antd `Input type="number"` | none. Rules **commented out** (L767-781): required `Please input the candidate's phone number!`, pattern `/^[0-9]+$/` `Phone number can only contain digits.`, min 10 / max 15 `Phone number must be between 10 to 15 digits.` | phone | **RED**: `type="number"` phone, no filter, no cap. |
| 5 | F1 | 792-802 | `Candidate Email&nbsp;` (\*) | `candidateEmail` | antd `Input required` | native required only | email | **RED**: no `type="email"`, no format check, no lower-case, no cap. |
| 6 | F1 | 806-825 | `Candidate DOB&nbsp;` | `dob` | antd `Input type="date"` `id="dob"`, `value={task? task?.dob : selectedDob}` (overridden), `onChange={handleDobChange}` | none | date | Native date input (yyyy-mm-dd). The submit value comes from `selectedDob` state, so an untouched field leaves the DB unchanged. The model field is `String` (default `"Nil"`), which does not render in a date input. No min/max (future DOB allowed). |
| 7 | F1 | 838-859 | `Experienced In / interested In &nbsp;` (\*) | `experienceIn` | antd `Select` placeholder `Select Your Experience`, `defaultValue="Nil"` (ignored), `value={selectedExperience}` (overridden). Options: `Nil`, then **API** GET `/api/experiences` → value `_id`, label `name` | none | select | The store value starts as the populated object (not remapped). Submit uses `selectedExperience`. `"Nil"` is sent to an ObjectId field. |
| 8 | F1 | 864-882 | `Candidate Location&nbsp;` (\*) | `candidateLocation` | antd `Select showSearch` placeholder `Select a City`, `defaultValue="Nil"`. Options: `Nil`, then **API** `/api/cities` → value `city.name`, label `city.name`. Followed by the text node `{selectedCity}` | none | select | **UNBOUND** (2 children). The user's pick is **never submitted**: `values.candidateLocation` stays the initial value. The Select shows `Nil` even when the task already has a location. The chosen city name is echoed as plain text under the select. |
| 9 | F1 | 897-933 | `Total Years Of Experience&nbsp;` (\*) | `totalYearsOfExp` | antd `Select showSearch` `defaultValue="Nil"` placeholder `Select a Source` (copy-paste). Static options **List A** (below) | none | select | Values are strings `"1"`…`"20"`, `fresher`, `twentyAbove`, `Nil`. |
| 10 | F1 | 936-967 | `Sourced From&nbsp;` (\*) | `sourcedFrom` | antd `Select showSearch` `defaultValue="Nil"` (no `Nil` option exists; the option is `nil`), `value={selectedSource}` (overridden). Static options **List B** (18 options) | none | select | |
| 11 | F1 | 968-980 | `Other Sources` | `sourcedFromOthers` | antd `Input required` | native required (only while shown). Rules commented out: `Please input the candidate's city!` | free text | Shown when `selectedSource === "others" \|\| task?.sourcedFrom === 'others'`. **Submit overwrites it with `selectedSource`**, so the typed text is lost. No cap. |
| 12 | F1 | 990-1036 | `Current CTC&nbsp;` (\*) | `currentCtc` | antd `Select showSearch` `defaultValue="Nil"` placeholder `Select a Source`. Static options **List C** | none | select | Lakh buckets as strings. Also feeds the junk key `selectedCurrentCtc`. |
| 13 | F1 | 1039-1085 | `Expected CTC&nbsp;` (\*) | `expectedCtc` | antd `Select showSearch`. Static **List C** except the last label is `30 Lakhs PLUS` | none | select | |
| 14 | F1 | 1088-1111 | `Working Status&nbsp;` (\*) | `workingStatus` | antd `Select showSearch` `defaultValue="Nil"`. Static **List D** | none | select | Value `relived` (sic) has label `Relieved`. |
| 15 | F1 | 1114-1117 | `Current Organisation / Last Organisation` (antd\*) | `CurrentOrganisation` (capital C) | antd `Input required` | native required | free text | Organisation name. No cap. The field name starts with a capital letter. |
| 16 | F1 | 1121-1144 | `Select Client&nbsp;` (\*) | `client` | antd `Select` placeholder `Select a client name` `defaultValue="Nil"`. Options: `Nil`, then **API** `/api/clients` → value `_id`, label `clientName` | none | select | `"Nil"` is sent to an ObjectId field (cast error). Initial value is `task?.client?._id`. |
| 17 | F1 | 1149-1180 | `Assigned To&nbsp;` (\*) | `assignedTo` | antd `Select showSearch` placeholder `Select a Assigned To` `defaultValue="Nil"`. Options: `Nil`, then **API** `/api/users/allusers` → value `_id`, label `email` | none | select | **Admin only** (`isAdmin`). Submit uses `selectedAssignedTo` state, which is `undefined` unless changed. |
| 18 | F1 | 1216-1822 | `{isAdmin? 'Admin Status ': 'Status'}&nbsp;` (\*) | `taskStatus` | antd `Select showSearch` placeholder `Select a Task Status` `defaultValue="Nil"` `value={selectedTaskStatus}`, plus a meaningless `name="taskStatus"` prop. **Admin** options: `Nil`, the static `allAdminStaus` (41 items), then API `/api/status` names. **Employee** options: `Nil`, the static `adminStatus` (33 items, misnamed), then API `/api/status` names (**unfiltered**, so the employee exclusion list is dead) | none | select | **UNBOUND** (array children). Value only via `selectedTaskStatus`. Admin keys are `status._id` on strings, which is `undefined`, so React warns about duplicate keys. Static and API names can duplicate each other. Rows 19-36 are **nested inside this Form.Item**. |
| 19 | F1 | 1281-1292 | `Followup Date` (antd\*) | `statusFollowUpDate` | antd `Input required type="date"` className `datetime` | native required | date | Shown for any of the 9 follow-up strings (condition below). `value={task? formatDate(task?.statusFollowUpDate) : statusFollowUpDate}` references an **undeclared identifier** → `ReferenceError` whenever `task` is falsy (safe here because F1 always has a task). The value is overridden anyway. Stored as String. The stored `"Nil"` renders empty, so the required check **forces the user to re-enter the date** on every save while the status is a follow-up. |
| 20 | F1 | 1295-1307 | `2nd Followup Date` | `statusecondFollowUpDate` (sic) | antd `Input type="date"` | none | date | Same condition. The field name is misspelled in the DB too. |
| 21 | F1 | 1310-1322 | `Final Followup Date` | `statusLastFollowUpDate` | antd `Input type="date"` | none | date | Same condition. |
| 22 | F1 | 1336-1385 | `CURRENT CTC&nbsp;` (\*) | `currentCtc` (**duplicate name**, same as row 12) | antd `Select showSearch`. List C variant: first label `Select One`, last label `30 Lakhs PLUS` | none | select | Condition `selectedTaskStatus === "expectedhighpackage" \|\| selectedTaskStatus === "Expected High Package" && (…)` has an operator-precedence bug. The block renders only when the status is exactly `Expected High Package`, a string that is **in no static list**, so it is effectively dead. |
| 23 | F1 | 1386-1433 | `Expected CTC &nbsp;` (\*) | `expectedCtc` (**duplicate name**) | antd `Select showSearch`. List C variant: first label `Select One`, last `30 Lakhs Plus` | none | select | Same dead condition as row 22. |
| 24 | F1 | 1437-1461 | `Select City &nbsp;` (\*) | `statusCity` | antd `Select` placeholder `Select a City` `defaultValue="Nil"`. Options: `Nil`, then API cities → value **`_id`**, label `name` | none | select | Shown only when the status is exactly `No Openings In The Location` (the slug branch renders `true`, which is nothing). Note this stores the city **id**, while row 8 stores the city **name**. |
| 25 | F1 | 1462-1484 | `Select State &nbsp;` (\*) | `statusState` | antd `Select` placeholder `Select a State`. Options: API `/api/states` → value `_id`, label `name` | none | select | Same condition as row 24. |
| 26 | F1 | 1488-1510 | `Enter Age &nbsp;` (\*) | `statusExceededAge` | antd `Input required type="number"` | native required | integer | Shown only when exactly `Age Limit Exceeded` (precedence bug as above). **RED**: `type="number"`, no min/max, no integer filter. Stored as String. |
| 27 | F1 | 1523-1554 | `Interview Location&nbsp;` (\*) | `statusInterviewLocation` | antd `Select showSearch` placeholder `Select a City` `defaultValue="Nil"`. Options: `Nil`, then API cities → value `name`. Followed by the text `{selectedCity}` (the **wrong state**, it shows the candidate location) | none | select | **UNBOUND**; submit uses `selectedStatusInterviewLocation`. Shown only when exactly `"Interview\u00a0Needs To Be Scheduled"` (precedence bug). The static lists use the same NBSP string, so picking it from the list does open the block. The parent `<Row className={{paddingTop:"50px"}}>` (L1514) passes an object as className. |
| 28 | F1 | 1558-1581 | `Interview Date&nbsp;` (\*) | `statusInterviewDate` | antd `Input required type="date"` className `datetime` | native required | date | `value={task? formatDate(task?.statusInterviewDate) : formatDate(statusInterviewDate)}` uses an **undeclared identifier** (ReferenceError when there is no task). Stored as String. Same re-entry problem as row 19. |
| 29 | F1 | 1583-1597 | `Interview Branch&nbsp;` (\*) | `statusInterviewBranch` | antd `Input required` | native required | free text | No cap. |
| 30 | F1 | 1599-1614 | `Company&nbsp;` (\*) | `statusCompanyFor` | antd `Input required` | native required | free text | No cap. |
| 31 | F1 | 1616-1629 | `Cibil Score&nbsp;` (\*) | `statusCibilScore` | antd `Input required` | native required | integer | **RED**: a number with no typing filter, no 300–900 range, no cap. |
| 32 | F1 | 1635-1684 | `Current CTC&nbsp;` (\*) | `statusCurrentCtc` | antd `Select` `defaultValue="Nil"` placeholder `Select a Source`. **List C** (last label `30 Lakhs Plus`) | none | select | Shown when `'expecting-higher-package'` or `'Expecting High Package'` (correct parens). Rendered as a bare `<Col>` inside the status Form.Item. |
| 33 | F1 | 1687-1713 | `Select Company` | `scheduledForDiffCompany` | antd `Select` placeholder `Select a Company Name`. Options: API clients → value `_id`, label `clientName` | none. Rules commented out: `Please select a client!` | select | Shown when `'scheduled-for-different-company'` or `'Scheduled For Different Company'`. Also mirrored into `statusScheduledForDiffCompany` from state. |
| 34 | F1 | 1715-1765 | `Expected CTC&nbsp;` (\*) | `statusExpectedCtc` | antd `Select` `defaultValue="Nil"`. **List C** (last label `30 Lakhs Plus`) | none | select | Same condition as row 32. |
| 35 | F1 | 1768-1783 | `Employee Code&nbsp;` (\*) | `statusJoinedOrganisation` | antd `Input required` | native required | code | Shown only when exactly `Joined Organisation` (precedence bug). **RED**: a code with no filter, no cap, no upper-casing, no whitespace strip. The model also has an unused `statusEmployeeCode`. |
| 36 | F1 | 1785-1814 | `Select Client&nbsp;` (\*) | `scheduledForDiffCompany` (**duplicate name**, reused) | antd `Select` placeholder `Select a Company` `defaultValue="Nil"`, `onChange` → `setSelectedSpecifyClient`. Options: `Nil`, then API clients | none. Rules commented out: `Please select a client!` | select | Same condition as row 35. Writes **both** `scheduledForDiffCompany` (store) and `statusOrganisationNeedToSpecify`/`organisationNeedToSpecify` (state). |
| 37 | F1 | 1828-1843 | `Remarks&nbsp;` (\*) | `remarks` | antd `TextArea rows={3}` placeholder `Input your Description Here` `maxLength={10000}` | maxLength 10000 only; the asterisk is cosmetic | notes | Has a cap. Not required. The tracker row records the **previous** remarks (see 1.5). |

Buttons (L1845-1857): `Submit` (`htmlType="submit"`, style `{ color :"white", background:"#213555" }`) and `Cancel` (`type="primary" danger`, `backgroundColor:"#ff7875"`, calls `window.location.reload()`).

Follow-up condition (rows 19-21), verbatim:
```js
{(selectedTaskStatus === 'followup' ||selectedTaskStatus === 'FOLLOWUP'|| selectedTaskStatus === 'Followup'|| 
  selectedTaskStatus === '2nd-followup' || selectedTaskStatus === '2NDFOLLOWUP' ||selectedTaskStatus === '2nd Followup'|| 
   selectedTaskStatus === '3rd-and-final-followup'||  selectedTaskStatus === '3RDANDFINALFOLLOWUP'|| selectedTaskStatus === '3rd And Final Followup') && (
```

Status History table (below the form, L1859-1879): heading `Status History:`. It renders whenever `allStatusTracker` is truthy, so an empty array still shows the table. `pagination={false}`, `scroll={{ y: 1200 }}`, no `rowKey` (React key warning). Columns verbatim:
```js
  const columns = [
    {
      title: 'S.No',
      render: (text, record, index) => index + 1,
   },

  
  
   { title: 'Previous Status',
   dataIndex: 'previousStatus', 
   key: 'previousStatus', 
  // render: department => department.map(dept => dept.name).join(', ')
  },
   {
    title: "Updated Status",
    dataIndex: "currentStatus", 
    key: 'currentStatus',
   // render: text => <span>{text?.toUpperCase()}</span>, // Convert text to uppercase
   },
   {
    title: "Remarks",
    dataIndex: 'remarks', 
    key: 'remarks',
    render: text => {
      const capitalizeFirstLetter = (str) => {
        if (!str) return '-';
        return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
      };
      return <span>{capitalizeFirstLetter(text)}</span>;
    }
  },
  
  {
    title: "Updated By",
    dataIndex: 'updatedBy',
    key: 'updatedBy',
    render: (updatedBy) => `${updatedBy?.firstName} (${updatedBy?.userCode})`,
  },
   {
    title: "Changes Date & Time",
    dataIndex: "createdAt",
    render: (text) => text ?getDateFormat(text) :"-",
  },
  
  
  ]
```

##### 1.8 Static option lists (verbatim from source; `value` is what is stored, the JSX text is the label, including leading and trailing spaces)
List A (`totalYearsOfExp`):
```jsx
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="1"> 1 Year</Option>
                              <Option value="2">2 Years</Option>
                              <Option value="3">3 Years</Option>
                              <Option value="4">4 Years</Option>
                              <Option value="5">5 Years</Option>
                              <Option value="6">6 Years </Option>
                              <Option value="7">7 Years</Option>
                              <Option value="8">8 Years</Option>
                              <Option value="9">9 Years </Option>
                              <Option value="10">10 Years </Option>
                              <Option value="11">11 Years </Option>
                              <Option value="12">12 Years </Option>
                              <Option value="13">13 Years </Option>
                              <Option value="14">14 Years </Option>
                              <Option value="15">15 Years </Option>
                              <Option value="16">16 Years </Option>
                              <Option value="17">17 Years </Option>
                              <Option value="18">18 Years </Option>
                              <Option value="19">19 Years </Option>
                              <Option value="20">20 Years </Option>
                              <Option value="twentyAbove">20 Years Plus</Option>
```
List B (`sourcedFrom`, F1, 18 options):
```jsx
                              <Option value="nil"> Nil</Option>
                              <Option value="hirect"> Hirect</Option>
                              <Option value="quiker"> Quiker</Option>
                              <Option value="expertai"> Expertai</Option>
                              <Option value="nakuri"> Nakuri</Option>
                              <Option value="screenshot"> Screenshot</Option>
                              <Option value="direct_resumes"> Direct Resumes </Option>
                              <Option value="referral"> Referral</Option>
                              <Option value="telegram"> Telegram</Option>
                              <Option value="social_media"> Social Media </Option>
                              <Option value="linkedin">Linkedin </Option>
                              <Option value="phifer_database">Phifer Database</Option>
                              <Option value="apna_job_portal">Apna Job Portal</Option>
                              <Option value="workindia">Work India</Option>
                              <Option value="foundit">Foundit</Option>
                              <Option value="internshala">Internshala</Option>
                              <Option value="indeed">Indeed</Option>
                             
                              <Option value="others"> Others (Specify)</Option>
```
List C (`currentCtc`, row 12; rows 13, 22, 23, 32, 34 are variants noted in the table):
```jsx
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="1"> 1 Lakh</Option>
                              <Option value="2">2 Lakhs</Option>
                              <Option value="3">3 Lakhs</Option>
                              <Option value="4">4 Lakhs</Option>
                              <Option value="5">5 Lakhs</Option>
                              <Option value="6">6 Lakhs </Option>
                              <Option value="7">7 Lakhs</Option>
                              <Option value="8">8 Lakhs</Option>
                              <Option value="9">9 Lakhs </Option>
                              <Option value="10">10 Lakhs </Option>
                              <Option value="11">11 Lakhs </Option>
                              <Option value="12">12 Lakhs </Option>
                              <Option value="13">13 Lakhs </Option>
                              <Option value="14">14 Lakhs </Option>
                              <Option value="15">15 Lakhs </Option>
                              <Option value="16">16 Lakhs </Option>
                              <Option value="17">17 Lakhs </Option>
                              <Option value="18">18 Lakhs </Option>
                              <Option value="19">19 Lakhs </Option>
                              <Option value="20">20 Lakhs </Option>
                              <Option value="21">21 Lakhs </Option>
                              <Option value="22">22 Lakhs </Option>
                              <Option value="23">23 Lakhs </Option>
                              <Option value="24">24 Lakhs </Option>
                              <Option value="25">25 Lakhs </Option>
                              <Option value="26">26 Lakhs </Option>
                              <Option value="27">27 Lakhs </Option>
                              <Option value="28">28 Lakhs </Option>
                              <Option value="29">29 Lakhs </Option>
                              <Option value="30">30 Lakhs </Option>
                              <Option value="thirtyLakhsPlus">30 Lakhs Plus</Option>
```
List D (`workingStatus`):
```jsx
                              <Option value="Nil">Nil</Option>
                              <Option value="fresher"> Fresher</Option>
                              <Option value="working"> Working</Option>
                              <Option value="noticePeriod"> Notice Period </Option>
                              <Option value="relived">Relieved</Option>
                              <Option value="noJob"> No Job</Option>
                              <Option value="pending"> Pending</Option>
```
Employee status options in F1 (`adminStatus`, 33 items; used when `isEmployee`). The invisible characters are part of the stored value (see 1.8a):
```js
  const adminStatus=[
'Call Unanswered ',
    'Call Back Later',
    'Number Incorrect Or Not In Use ',
    'Already Working',
    'No Response',
    'Followup',
    '2nd Followup',
    '3rd And Final Followup',
    'Switched Off',
    'Not Interested',
    'Expecting High Package',
    'No Openings In The Location',
    'Age Limit Exceeded',
    'Looking For Higher Role',
    'Interview Not Attended',
    'Interview Rescheduled',
    'Interview Needs To Be Scheduled',
    'Interview Feedback Pending',
    'Assessment Link Shared ',
    'Assessment Completed',
    'Assessment Not Cleared',
    'Assessment Not Completed',
    'Assessment Status Pending',
    'Assessment Cleared',
    'Document Requested',
    'Document Shared',
    'Offer Pending',
    'Salary Discussion Pending',
    'Onboarding Processing',
    'Onboarding Completed',
    'Employee Code Pending',
    'Scheduled For Different Company',
    'Pending'

 ]
```
Admin status options (`allAdminStaus`, 41 items; byte-identical in taskFormEmployee.js L330-373 and TasksStatusCount/page.js L52-95):
```js
const allAdminStaus=[
    'Call Unanswered ',
    'Call Back Later',
    'Number Incorrect Or Not In Use ',
    'Already Working',
    'No Response',
    'Followup',
    '2nd Followup',
    '3rd And Final Followup',
    'Switched Off',
    'Not Interested',
    'Expecting High Package',
    'No Openings In The Location',
    'Age Limit Exceeded',
    'Looking For Higher Role',
    'Interview Scheduled',
    'Interview Not Attended',
    'Interview Rescheduled',
    'Interview Needs To Be Scheduled',
    'Interview Feedback Pending',
    'Selected',
    'Rejected',
    'Abscond',
    'Assessment Link Shared ',
    'Assessment Completed',
    'Assessment Not Cleared',
    'Assessment Not Completed',
    'Assessment Status Pending',
    'Assessment Cleared',
    'Document Requested',
    'Document Shared',
    'Offer Released ',
    'Offer Pending',
    'Salary Discussion Pending',
    'Onboarding Processing',
    'Onboarding Completed',
    'Employee Code Pending',
    'Joined Organisation',
    'Scheduled For Different Company',
    'Interview Not Scheduled',
    'Profile Not Suitable for the Job Role',
    'Pending'

 ]
```
Employee exclusion slugs (computed into `taskStatus` state but **never applied** to any rendered list):
```js
  const excludedStatusSlugs = [
    "selected",
    "rejected",
    "abscond",
    "offer-released",
    "joined-organisation",
    "assessment-link-shared",
    "assessment-completed",
    "assessment-not-cleared",
    "assessment-not-completed",
    "assessment-status-pending",
    "assessment-cleared",
    "document-requested",
    "document-shared",
    "offer-pending",
    "salary-discussion-pending",
    "onboarding-processing",
    "onboarding-completed",
    "employee-code-pending"
];
```

###### 1.8a Non-ASCII characters in status strings (from a byte scan of all 8 files)
| String as stored (JSON-escaped) | Where it appears |
|---|---|
| `"Call Unanswered "` (trailing NBSP) | taskForm.js:344, 382; taskFormEmployee.js:293, 331; TasksStatusCount/page.js:53; TaskCountForEmps/page.js:123 (label and comparison) |
| `"Interview Needs To Be Scheduled"` (NBSP after `Interview`) | taskForm.js:360, 399 and the **sub-form condition** taskForm.js:1512; taskFormEmployee.js:309, 348, 1482; TasksStatusCount/page.js:70 |
| `"Assessment Link Shared "` (trailing NBSP) | taskForm.js:362, 404; taskFormEmployee.js:311, 353; TasksStatusCount/page.js:75 |
| `"Offer Released "` (trailing NBSP) | taskForm.js:412; taskFormEmployee.js:361; TasksStatusCount/page.js:83 |
| `"Number Incorrect Or Not In Use "` (trailing **ASCII** space) | taskForm.js:346, 384; taskFormEmployee.js:295, 333; TasksStatusCount/page.js:55 |
| `"Not Interested "`, `"Interview Needs To Be Scheduled "`, `"Not Interested in Insurance "`, `"Lack of Graduation "` | TaskCountForEmps/page.js:199, 276, 351, 430 (label and comparison) |

No other non-ASCII or control characters exist in these 8 files apart from the TAB at TaskCountForEmps/page.js:345.

##### 1.9 Upgrade hazards (Next 15/16, React 19)
- `window.location.reload()`: L618.
- Static `message.*`: L119, 124, 147, 152, 178, 204, 231, 257, 276, 283, 339, 597, 605, 610. Static antd methods do not get context or theme, and antd v5 on React 19 needs `@ant-design/v5-patch-for-react-19` (moot once antd is removed; replace with a toast service).
- moment, through `formatDate` (L1289, 1304, 1319, 1577) and `getDateFormat` (L668). `moment(undefined)` formats *today*, so a missing date silently becomes today in display code. `moment` import at L5 is unused.
- `Form.useForm()` not connected: L75. antd warns "Instance created by `useForm` is not connected to any Form element".
- `defaultValue` on children of **bound** named Form.Items (L846, 906, 945, 999, 1048, 1099, 1131, 1161, 1346, 1394, 1448, 1646, 1726, 1802) produces antd warnings and has no effect. On the UNBOUND ones (L873, 1231, 1253, 1534) `defaultValue="Nil"` **does** apply, so the select shows `Nil` until its state is set.
- `className={{paddingTop:"50px"}}` (an object): L1514, L1770.
- Undeclared identifiers `statusFollowUpDate`, `statusecondFollowUpDate`, `statusLastFollowUpDate`, `statusInterviewDate`: L1289, 1304, 1319, 1577. `formRef`: L546.
- No `next/router`, `useSearchParams`, `findDOMNode`, `defaultProps`, string refs, `visible`, `dropdownClassName`, `Tabs.TabPane`, `bodyStyle` or `destroyOnClose` in this file.

##### 1.10 Quirks a faithful rebuild must know
1. Operator-precedence bugs (L1332, 1437, 1488, 1512, 1768): only the **title-case** status string opens these sub-forms. The slug alternatives never do.
2. Two UNBOUND Form.Items: `candidateLocation` (L864) and `statusInterviewLocation` (L1525). The candidate location **cannot be changed** from this form today.
3. `taskStatus` is UNBOUND too, and all status sub-fields are nested inside its Form.Item.
4. Duplicate field names: `currentCtc` and `expectedCtc` (rows 12/22, 13/23), `scheduledForDiffCompany` (rows 33/36). When both copies are mounted they share one store value.
5. `sourcedFromOthers` is overwritten by the dropdown value, so the typed text is lost.
6. Native `required` on date inputs that receive the stored `"Nil"` blocks submit until the user re-picks the date.
7. Toasts on every open: `Users List Refreshed`, `Clients List Refreshed`, `setAllStatusTracker List Refreshed`. On submit, two success toasts and two `reloadData()` calls.
8. The Cancel button reloads the whole page.
9. Status value vocabulary: the stored `taskStatus` is the **display label**, invisible characters included (for example `"Call Unanswered "`, see 1.8a), while new tasks default to lowercase `pending` (schema default and bulk assign). Counts elsewhere match by exact string (see TaskCountForEmps).
10. Users whose `userType` is neither `employer` nor `employee` see a status label with no select.

---

#### 2. `src/components/taskFormEmployee.js` — `TaskFormEmployee` (Form **F2**)

##### 2.1 Identity
- Purpose: modal titled `Add Task Emp` (create) or `Update Task Emp` (when `task` is truthy). An employee uses it to create a task with candidate details and up to 5 files (only the first is kept server-side).
- `"use client"` L1. Default export `TaskFormEmployee` (L15).
- Props: `{ showEmployeeTaskForm, setShowEmployeeTaskForm, task, reloadData }`.
- Caller passes `task={updateTask}` (`tasks/page.js:714`). `updateTask` is set by the row pencil (`tasks/page.js:536`) and **never reset to null**. So if an employee has clicked edit on any row earlier, `Add Task emp` opens in **UPDATE mode for that stale task** and the PUT overwrites it.
- Redux, isAdmin and isEmployee as in F1 (L80-83).

##### 2.2 Precise diff against `taskForm.js` (from `diff taskForm.js taskFormEmployee.js`)
Structure, fields and option lists are otherwise line-for-line copies (offset about 30 lines). Differences:
1. Imports: no `Table`, no `getDateFormat`/`getDateMonthYearFormat`/`getMonthYearFormat`. Here `uploadImagesAndReturnUrls` **is** used.
2. Props and labels: `showEmployeeTaskForm`/`setShowEmployeeTaskForm`; title `Update Task Emp` / `Add Task Emp` (F1: `Update Task` / `Add Task`).
3. No `allStatus` (API) state, no `allStatusTracker`, no `getAllStatus`, no `getAllStatusTracker`, no Status History table and no tracker POST.
4. The static array named `adminStatus` in F1 is named `allStatus` here (same 33 strings, L292-327). The **API statuses are not appended** to either Select here. Admin options key on `index` instead of `status._id`.
5. useEffect also does `setSelectedClient(task?.client?._id)` (L401; commented in F1).
6. `handleSubmit` has an `if(task){ PUT } else { POST }` split (F1 is PUT-only). Both branches upload files first and **force `assignedTo`, `createdBy` and `assignedBy` to `currentUser?._id`** and set `files: fileUrls`. The PUT branch does **not** call `reloadData()`.
7. `initialValues` passes `client: task?.client` and `assignedTo: task?.assignedTo` (populated objects) instead of `._id`.
8. **Adds** an `Upload.Dragger` (L662-676) before the fields.
9. **No red asterisks anywhere.** Instead `Form.Item required` (antd\*) on `candidateName`, `candidatePhone`, `candidateEmail` and `dob`. Native `required` is **removed** from `candidateName`, `candidateEmail`, `sourcedFromOthers`, `CurrentOrganisation`, `statusInterviewBranch`, `statusCompanyFor`, `statusCibilScore` and `statusJoinedOrganisation`. It is **added** to `dob`. It is kept on `candidatePhone`, `statusFollowUpDate`, `statusExceededAge` and `statusInterviewDate`.
10. Label text changes: `Experience In&nbsp;` (F1 `Experienced In / interested In &nbsp;`); `Total Years OF Experience&nbsp;` (F1 `Total Years Of Experience&nbsp;`); `Current Organisation` (F1 `Current Organisation / Last Organisation`).
11. `candidateLocation` (L856-874) is a **new, properly bound** Form.Item with `initialValue="Nil"` and no `{selectedCity}` echo. The F1 version is commented out at L835-854.
12. `showSearch` is **removed** from the Selects for totalYearsOfExp, sourcedFrom, currentCtc, expectedCtc and workingStatus. For totalYearsOfExp it is misplaced onto the `Form.Item` (L890), where it has no effect.
13. `sourcedFrom` has only 11 options; `linkedin`, `phifer_database`, `apna_job_portal`, `workindia`, `foundit` and `internshala` are missing. Label typo `Screeshot`. Verbatim list in 2.6.
14. `client` Select gets `onChange={(e)=>setSelectedClient(e)} value={selectedClient}` plus `<p>Selected option: {selectedClient}</p>` (L1125). That makes it **UNBOUND**, and it echoes the raw ObjectId to the user.
15. The admin-only "Assigned To" Form.Item uses **`name="client"`** (L1135) with `name="assignedTo"` on the Select and **no onChange**. So it writes the user id into the `client` field, and the result is thrown away anyway.
16. Submit button style adds `margin: "50px"`.

##### 2.3 Libraries / antd usage
- antd imports L2 (same as F1 minus `Table`). Unused: `Radio, DatePicker, TimePicker, InputNumber, Space` (`Upload` is used as `Upload.Dragger`).
- JSX counts: Modal 1, Form 1, Form.Item 38 (37 fields plus button wrapper), Input 16, TextArea 2, Select 20, `Option` 187, `Select.Option` 72, Button 2, Row 15, Col 39, Upload.Dragger 1. Static `message` calls: 12 (L121, 126, 149, 154, 180, 206, 233, 288, 543, 549, 598, 603).
- moment through `formatDate` (L1259, 1274, 1289, 1547); `moment` import L5 unused. Imported but unused: `StatusComponent`.
- File upload: `uploadImagesAndReturnUrls` (`src/helpers/fileUploadHandling.js`) uploads to **Firebase Storage** at the path `products/${file.name}` (same-name files overwrite each other) and returns download URLs.

##### 2.4 API calls
| # | Line | Method + endpoint | Body | Notes |
|---|---|---|---|---|
| 1 | L118 | GET `/api/users/allusers` | – | toast `Users List Refreshed` |
| 2 | L146 | GET `/api/clients` | – | toast `Clients List Refreshed` |
| 3 | L171 | GET `/api/cities` | – | |
| 4 | L197 | GET `/api/states` | – | |
| 5 | L224 | GET `/api/experiences` | – | |
| 6 | L271 | GET `/api/status` | – | result unused |
| 7 | L505 / L560 | Firebase Storage `uploadBytes` + `getDownloadURL` (per file) | File objects | via helper. Runs even with 0 files. |
| 8 | L540 | PUT `/api/tasks` (when `task`) | `updatedValues` | close plus `message.success(response.data.message)`. **No reload.** |
| 9 | L595 | POST `/api/tasks/employee-tasks` (when no `task`) | `createValues` | close plus toast plus `reloadData()` |

Server `POST /api/tasks/employee-tasks` (`src/app/api/tasks/employee-tasks/route.js:63-101`) keeps **only `files[0]`** (or `"nil"` when empty) and `Task.create`s the rest of the body. Server `PUT /api/tasks` with `_id` does `findByIdAndUpdate(_id, {...reqBody})`. That means **edit with no new upload sends `files: []` and replaces the stored file** (the model `files` is `String`, so the cast outcome must be verified in the API inventory).

##### 2.5 onFinish transform (L498-609), key part verbatim
```js
  const handleSubmit = async (values) => {
    dispatch(SetLoading(true));

 const selectedAssignedBy= task?.assignedBy?._id || currentUser?._id
    if(task){
      //update Query
      try {
        const fileUrls = await uploadImagesAndReturnUrls(files);
       
        const updatedValues = {
          ...values,
          _id: task._id, 
          interviewDate: interviewDate,
          client: selectedClient,
         // assignedTo: selectedAssignedTo,
          assignedBy: selectedAssignedBy,
          selectedExperience: selectedExperience,
          //candidatelocation: selectedCity,
          selectedTotalYearsOfExp: selectedTotalYearsOfExp,
          selectedCurrentCtc: selectedCurrentCtc,
          selectedExpectedCtc: selectedExpectedCtc,
          selectedCurrentOrganisation: selectedCurrentOrganisation,
          sourcedFromOthers: selectedSource ,
          taskStatus: selectedTaskStatus,
          experienceIn: selectedExperience,
          statusOrganisationNeedToSpecify: selectedSpecifyClient,
          organisationNeedToSpecify: selectedSpecifyClient,
          dob:selectedDob,
          statusFollowUpDate:selectedFollowUpDate,
          statusecondFollowUpDate:selectedSecondFollowUpDate,
          statusLastFollowUpDate:selectedThirdFollowUpDate,
          statusInterviewDate:selectedStatusInterviewDate,
          statusInterviewLocation:selectedStatusInterviewLocation,
          statusScheduledForDiffCompany: selectedScheduledForDiffCompany,
          assignedTo: currentUser?._id,
          createdBy: currentUser?._id,
          assignedBy:  currentUser?._id,
          files: fileUrls
    
        };
```
Create branch (L557-608): same keys, except `client: selectedClient?._id`. `selectedClient` is a **string id**, so this is always `undefined` and **a task created here never gets a client**. It also calls `dispatch(SetLoading(true))` again after the upload, then POSTs to `/api/tasks/employee-tasks` and calls `reloadData()`.
Same overwrite bugs as F1: `sourcedFromOthers: selectedSource`, the junk `selected*` keys, and the date fields taken from state.
Forced ownership: `assignedTo`, `createdBy` and `assignedBy` are all set to `currentUser?._id`. On an accidental (stale) edit this **re-assigns somebody else's task to the employee and rewrites `createdBy`**.

##### 2.6 Form F2: fields
initialValues (L645-655): `{ ...task, interviewDate, client: task?.client, assignedTo: task?.assignedTo, assignedBy, experienceInSales, totalExperience, currentCtc, expectedCtc }`. In create mode `task` is `null`, so everything is `undefined` except `candidateLocation` (Form.Item `initialValue="Nil"`).

| # | Form | Line | Label (verbatim) | name | Input component | Validation today | KIND | Red flags / notes |
|---|---|---|---|---|---|---|---|---|
| 0 | F2 | 662-676 | (no label; Dragger text `Click To Upload or Your Files Here`; the `label="Upload Your Files Here"` prop is not rendered) | — (state `files`, not in the Form) | antd `Upload.Dragger` `maxCount={5}` `listType="picture-card"` `showUploadList={{ showPreviewIcon: false, showRemoveIcon: true, showDownloadIcon: false }}` `beforeUpload={() => false}` | none (maxCount 5 only) | file | No `accept`, no size limit, no type check. Only the first file is persisted on create. `console.log("These are files", files)` logs stale state. |
| 1 | F2 | 685-689 | `Task ` | `manualTask` | antd `TextArea` rows 15, placeholder `Enter a description` | none | notes | Only if `task?.manualTask`. No cap. |
| 2 | F2 | 691-714 | `Candidate Name&nbsp;` (antd\*) | `candidateName` | antd `Input` | **none effective** (antd\* is cosmetic; rules commented out L702-711 with the same messages as F1) | name | Required looking but not enforced. No cap or filter. |
| 3 | F2 | 719-730 | `Candidate Phone&nbsp;` (antd\*) | `candidatePhone` | antd `Input required type="number"` | native required | phone | **RED**: `type="number"` phone, no filter, no cap. |
| 4 | F2 | 734-756 | `Candidate Alternative Number` | `candidateAlternatePhone` | antd `Input type="number"` | none (rules commented out L738-752, same messages as F1) | phone | **RED**: same. |
| 5 | F2 | 762-774 | `Candidate Email&nbsp;` (antd\*) | `candidateEmail` | antd `Input` | **none effective** | email | **RED**: no email format, not enforced, no cap. |
| 6 | F2 | 776-798 | `Candidate DOB&nbsp;` (antd\*) | `dob` | antd `Input required type="date"` id `dob`, `onChange={handleDobChange}` | native required | date | In edit mode the stored `"Nil"` (or any non `yyyy-mm-dd` value) renders empty, so submit is **blocked until DOB is re-entered**. Submit value comes from `selectedDob` state. |
| 7 | F2 | 807-832 | `Experience In&nbsp;` | `experienceIn` | antd `Select` placeholder `Select Your Experience` `defaultValue="Nil"`. Options: `Nil`, then API `/api/experiences` (`_id`/`name`) | none | select | As F1 row 7. |
| 8 | F2 | 856-874 | `Candidate Location&nbsp;` | `candidateLocation` | antd `Select showSearch` placeholder `Select a City`, Form.Item `initialValue="Nil"`. Options: `Nil`, then API cities (value `name`) | none | select | **Bound correctly** here (unlike F1). |
| 9 | F2 | 889-925 | `Total Years OF Experience&nbsp;` | `totalYearsOfExp` | antd `Select` `defaultValue="Nil"` placeholder `Select a Source`. **List A** (identical to F1) | none | select | `showSearch` sits on the Form.Item (no effect). |
| 10 | F2 | 928-951 | `Sourced From&nbsp;` | `sourcedFrom` | antd `Select` `defaultValue="Nil"` `value={selectedSource}`. **List B′** (11 options, below) | none | select | |
| 11 | F2 | 952-964 | `Other Sources` | `sourcedFromOthers` | antd `Input` | none | free text | Shown when `others`. **Overwritten by `selectedSource` on submit.** No cap. |
| 12 | F2 | 974-1022 | `Current CTC&nbsp;` | `currentCtc` | antd `Select` (no search). **List C** | none | select | |
| 13 | F2 | 1023-1071 | `Expected CTC&nbsp;` | `expectedCtc` | antd `Select`. List C with last label `30 Lakhs PLUS` | none | select | |
| 14 | F2 | 1072-1096 | `Working Status&nbsp;` | `workingStatus` | antd `Select` `defaultValue="Nil"`. **List D** | none | select | |
| 15 | F2 | 1098-1103 | `Current Organisation` | `CurrentOrganisation` | antd `Input` | none | free text | No cap. |
| 16 | F2 | 1105-1130 | `Select Client&nbsp;` | `client` | antd `Select` placeholder `Select a client name` `defaultValue="Nil"` `onChange` → `setSelectedClient` `value={selectedClient}`. Options: `Nil`, then API clients. Followed by `<p>Selected option: {selectedClient}</p>` | none | select | **UNBOUND**. Echoes the raw id. Create sends `client: selectedClient?._id`, which is **always undefined**. |
| 17 | F2 | 1133-1163 | `Assigned To&nbsp;` | **`client`** (wrong name) | antd `Select showSearch` placeholder `Select a Assigned To` `defaultValue="Nil"` (`name="assignedTo"` prop has no effect). Options: `Nil`, then API users (`_id`/`email`) | none | select | **Admin only.** Bound to `client`. The initial store value is the populated `task.client` **object**. The value is discarded because `assignedTo` is forced to the current user. |
| 18 | F2 | 1199-1792 | `{isAdmin? 'Admin Status ': 'Status'}&nbsp;` | `taskStatus` | antd `Select showSearch` placeholder `Select a Task Status` `defaultValue="Nil"` `value={selectedTaskStatus}`. Admin: `Nil` plus `allAdminStaus` (41). Employee: `Nil` plus `allStatus` (33). **No API statuses** | none | select | **UNBOUND**. Submit `taskStatus: selectedTaskStatus`. If nothing is picked, `undefined` is sent and the server default `pending` applies. |
| 19 | F2 | 1250-1263 | `Followup Date` (antd\*) | `statusFollowUpDate` | antd `Input required type="date"` | native required | date | **CRASH**: in create mode (`task` null), choosing `Followup`, `2nd Followup` or `3rd And Final Followup` renders `value={… : statusFollowUpDate}`, an undeclared identifier, which throws a `ReferenceError` during render (client-side exception). The same applies to rows 20-21. |
| 20 | F2 | 1264-1278 | `2nd Followup Date` | `statusecondFollowUpDate` | antd `Input type="date"` | none | date | Same crash. |
| 21 | F2 | 1279-1293 | `Final Followup Date` | `statusLastFollowUpDate` | antd `Input type="date"` | none | date | Same crash. |
| 22 | F2 | 1306-1355 | `CURRENT CTC&nbsp;` | `currentCtc` (dup) | antd `Select showSearch` (`Select One` … `30 Lakhs PLUS`) | none | select | Same dead precedence condition as F1 row 22. |
| 23 | F2 | 1356-1403 | `Expected CTC &nbsp;` | `expectedCtc` (dup) | antd `Select showSearch` (`Select One` … `30 Lakhs Plus`) | none | select | dead |
| 24 | F2 | 1407-1431 | `Select City &nbsp;` | `statusCity` | antd `Select` `defaultValue="Nil"`. Cities by `_id` | none | select | Only for exactly `No Openings In The Location`. |
| 25 | F2 | 1432-1454 | `Select State &nbsp;` | `statusState` | antd `Select`. States by `_id` | none | select | same |
| 26 | F2 | 1458-1480 | `Enter Age &nbsp;` | `statusExceededAge` | antd `Input required type="number"` | native required | integer | **RED** `type="number"`. Only for `Age Limit Exceeded`. |
| 27 | F2 | 1493-1524 | `Interview Location&nbsp;` | `statusInterviewLocation` | antd `Select showSearch`. Cities by name, then the `{selectedCity}` text | none | select | **UNBOUND**. Only for exactly `"Interview\u00a0Needs To Be Scheduled"`. Row className is an object (L1484). |
| 28 | F2 | 1528-1551 | `Interview Date&nbsp;` | `statusInterviewDate` | antd `Input required type="date"` | native required | date | **CRASH** in create mode: `formatDate(statusInterviewDate)` uses an undeclared identifier. |
| 29 | F2 | 1553-1567 | `Interview Branch&nbsp;` | `statusInterviewBranch` | antd `Input` | none | free text | No cap. |
| 30 | F2 | 1569-1584 | `Company&nbsp;` | `statusCompanyFor` | antd `Input` | none | free text | No cap. |
| 31 | F2 | 1586-1599 | `Cibil Score&nbsp;` | `statusCibilScore` | antd `Input` | none | integer | **RED**: no filter, no range. |
| 32 | F2 | 1605-1654 | `Current CTC&nbsp;` | `statusCurrentCtc` | antd `Select`. List C | none | select | For `expecting-higher-package` or `Expecting High Package`. |
| 33 | F2 | 1657-1683 | `Select Company` | `scheduledForDiffCompany` | antd `Select` placeholder `Select a Company Name`. Clients | none | select | For `Scheduled For Different Company`. |
| 34 | F2 | 1685-1735 | `Expected CTC&nbsp;` | `statusExpectedCtc` | antd `Select`. List C | none | select | |
| 35 | F2 | 1738-1753 | `Employee Code&nbsp;` | `statusJoinedOrganisation` | antd `Input` | none | code | **RED**: code with no filter, cap or case rule. Only for `Joined Organisation` (admin list only). |
| 36 | F2 | 1755-1784 | `Select Client&nbsp;` | `scheduledForDiffCompany` (dup) | antd `Select` placeholder `Select a Company` `defaultValue="Nil"` → `setSelectedSpecifyClient` | none | select | same as F1 row 36 |
| 37 | F2 | 1799-1814 | `Remarks&nbsp;` | `remarks` | antd `TextArea rows={3}` placeholder `Input your Description Here` `maxLength={10000}` | maxLength 10000 | notes | |

Buttons: `Submit` (style `{margin: "50px", color :"white", background:"#213555" }`) and `Cancel` (`window.location.reload()`, L612-615).

List B′ (F2 `sourcedFrom`, verbatim):
```jsx
                              <Option value="nil"> Nil</Option>
                              <Option value="hirect"> Hirect</Option>
                              <Option value="quiker"> Quiker</Option>
                              <Option value="expertai"> Expertai</Option>
                              <Option value="nakuri"> Nakuri</Option>
                              <Option value="screenshot"> Screeshot</Option>
                              <Option value="direct_resumes"> Direct Resumes </Option>
                              <Option value="referral"> Referral</Option>
                              <Option value="telegram"> Telegram</Option>
                              <Option value="social_media"> Social Media </Option>
                              <Option value="others"> Others (Specify)</Option>
```

##### 2.7 Upgrade hazards
- `window.location.reload()`: L613. Static `message`: L121, 126, 149, 154, 180, 206, 233, 288, 543, 549, 598, 603. `Form.useForm()` unconnected: L77. `formRef` undefined: L493. Object className: L1484, L1740. Undeclared identifiers: L1259, 1274, 1289, 1547. moment via `formatDate`. `defaultValue` inside bound Form.Items (antd warnings). The `label` prop on `Upload.Dragger` (L664) is not a real prop. `console.log` of stale state in the onChange (L672) and of the full payload (L539, L593).
- Firebase Storage from the browser (`products/${file.name}`) with a hard-coded config in `src/utils/firebaseConfig`. The rebuild should move uploads behind a server route or a signed URL.

##### 2.8 Quirks
1. Stale `updateTask` turns "Add Task emp" into an edit of the last-edited row (caller bug, `tasks/page.js:53,710-717`).
2. Crash on the Followup statuses and on `"Interview\u00a0Needs To Be Scheduled"` in create mode (rows 19-21, 28).
3. The client is never saved on create. The admin "Assigned To" box is a no-op.
4. Only the first uploaded file is kept, even though up to 5 can be chosen.
5. Edit wipes `files` when nothing new is uploaded, and forcibly re-owns the task.
6. Required looking fields (antd\*) are not enforced. The fields that are enforced (phone, DOB, follow-up date, age, interview date) use browser tooltips with no custom message.
7. Same precedence, UNBOUND, duplicate-name and `sourcedFromOthers` bugs as F1.

---

#### 3. `src/components/OLD_taskForm.js` — `TaskForm` (Form **F3**). DEAD (not imported anywhere)

##### 3.1 Identity
- Purpose: an earlier version of the task modal. With no `task` it is a create-by-file-upload form; with a `task` it is a plain-text edit form. `"use client"` L1. Default export named `TaskForm` (L10). Props `{ showTaskForm, setShowTaskForm, task, reloadData }`.
- Role: `const istrue= currentUser?.isAdmin === "true"` (L95) and `const itsAdmin= currentUser?.isAdmin === "true"` (L266), both unused. This is a different admin model from the rest of the app (`userType`).

##### 3.2 Libraries
- antd imports L2: `Button, Form, Input, Modal, Radio, Select, DatePicker, TimePicker, InputNumber, Upload, message, Col, Row, Space`. Unused: `Radio, DatePicker, TimePicker, InputNumber, Upload, Space`. `moment` L5 is used only inside a commented block (L327).
- JSX counts: Modal 1 (`width={1800}`), Form 1, Form.Item 19, Input 12, TextArea 1, Select 5, `Option` 11, Button 2, Row 11, Col 23, native `<input>` 2. Static `message` calls 8 (L49, 54, 69, 74, 186, 191, 244, 249).

##### 3.3 API calls
| Line | Call | Body |
|---|---|---|
| L46 | GET `/api/users/allusers` | – (toast `Users List Refreshed`) |
| L66 | GET `/api/clients` | – (toast `Clients List Refreshed`) |
| L120 | POST `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload` (`CLOUD_NAME = 'dwhhx2vhc'`, `UPLOAD_PRESET = 'test-cloudinary-uploads'`) | FormData `file`, `upload_preset`. An unsigned upload straight from the browser. |
| L183 | PUT `/api/tasks` (edit) | `{...values, interviewDate, clientName: selectedClient, clientIndustry, assignedTo: selectedAssignedTo, assignedBy: selectedAssignedBy, _id: task._id}` |
| L236 | POST `/api/tasks` (create) | `{ assignedTo: selectedAssignedTo, createdBy: currentUser?._id, assignedBy: currentUser?._id, files: fileUrls }` with header `'Content-Type': 'application/json'`. Form values are ignored. |

##### 3.4 Fields (F3)
| # | Form | Line | Label (verbatim) | name | Input component | Validation today | KIND | Red flags / notes |
|---|---|---|---|---|---|---|---|---|
| 1 | F3 | 297 | (none) | — (state `files`) | native `<input type="file" multiple>` | none | file | Create mode only (`!task`). No accept or size limit. |
| 2 | F3 | 331-338 | (none; echo `Selected Date : {interviewDate}`) | — (state `interviewDate`; `id`/`name` `interviewDate`) | native `<input type="datetime-local" className="datetime">` | none | date | Edit only. Outside any Form.Item. |
| 3 | F3 | 353-363 | `Candidate Name` | `candidateName` | antd `Input` | none (commented rule message `Please input your Name `) | name | |
| 4 | F3 | 367-377 | `Interview Branch` | `candidateBranch` | antd `Input` | none (commented `Please input your Branch `) | free text | |
| 5 | F3 | 380-390 | `Last Company` | `candidateLastCompany` | antd `Input` | none (commented `Please input your Last Company `) | free text | |
| 6 | F3 | 394-404 | `Candidate Email` | `candidateEmail` | antd `Input` | none (commented `Please input your Email `) | email | **RED** no format. |
| 7 | F3 | 408-419 | `Candidate Phone` | `candidatePhone` | antd `Input` | none (commented `Please input your Phone `) | phone | **RED** no filter or cap. |
| 8 | F3 | 421-432 | `Candidate Alternate Phone` | `candidateAlternatePhone` | antd `Input` | none (commented `Please input your Name `, sic) | phone | **RED** |
| 9 | F3 | 434-445 | `Candidate City` | **`candidateState`** | antd `Input` | none (commented `Please input your City `) | free text | **Label and name swapped** with row 10. |
| 10 | F3 | 447-458 | `Candidate State` | **`candidateCity`** | antd `Input` | none (commented `Please input your State `) | free text | swapped |
| 11 | F3 | 462-473 | `Experience In Sales` | `experienceInSales` | antd `Input` | none (commented `Please input yourExperience In Sales`) | integer | Free text box for a number. |
| 12 | F3 | 475-486 | `Total Years OF Experience` | `totalExperience` | antd `Input` | none (commented `Please input your Total Years OF Experience`) | integer | |
| 13 | F3 | 488-501 | `Current CTC` | `currentCtc` | antd `Input` | none (commented `Please input yourCurrent CTC`) | amount | **RED** amount with no filter. |
| 14 | F3 | 503-514 | `Expected CTC` | `expectedCtc` | antd `Input` | none (commented `Please input your Expected CTC`) | amount | **RED** |
| 15 | F3 | 518-535 | `Client Name` | `clientName` | antd `Select` placeholder `Select a client name`. API clients (`_id`/`clientName`), then `<p>Selected option: {selectedClient}</p>` | none (commented `Please select a client`) | select | **UNBOUND**. Options have no `key`. |
| 16 | F3 | 537-555 | `Client Industry` | — (no name; `name="clientIndustry"` on the Select) | antd `Select` placeholder `Select a Client Industry `. API clients → value `_id`, label `clientIndustry` | none | select | Echo `Selected option: {clientIndustry}`. It sends the client id as "industry". |
| 17 | F3 | 558-569 | `Interview Status` | `interviewStatus` | antd `Select` placeholder `Select a Interview Status`. Static: `""` `Select One`, `selected` `Selected`, `pending` `Pending`, `review` `Review` | none | select | |
| 18 | F3 | 574-585 | `Task Status` | `taskStatus` | antd `Select` `defaultValue="pending"`. Static: `""` `Select One`, `pending` ` Pending`, `completed` ` Completed`, `incomplete` ` Incomplete` | none | select | Edit only. |
| 19 | F3 | 589-608 | `assignedTo` | — (no name) | antd `Select` placeholder `Select a Assign To`, `required` prop (no effect). API users (`_id`/`email`) | none | select | Always shown. State only. |
| 20 | F3 | 631-641 | `Remarks` | `remarks` | antd `TextArea` rows 3 `maxLength={10000}` placeholder `Input your Description Here` | maxLength | notes | |

Fields 3-18 and 20 render only when `task` is truthy.

##### 3.5 Hazards and quirks
- Reload: L262. Static `message`: L49, 54, 69, 74, 186, 191, 244, 249. Unconnected `useForm`: L35. `formRef`: L139.
- **Broken success handling.** L183-192 (abridged): `const response= axios.put("/api/tasks", updatedValues )` followed by `.then(() => { … message.success(response.data.message); … })`. Here `response` is the promise, so `.data` is `undefined` and accessing it throws. The `.catch` then shows `message.success(err)`, a *success* toast holding an error. L236-250 references `response` inside `.then` before the `await` has assigned it (TDZ `ReferenceError`), again ending in `message.success(err)`.
- Cloudinary unsigned preset and cloud name hard-coded in the client (L26-27).
- Do not port. Listed for completeness only.

---

#### 4. `src/components/TaskFormAdmin.js` — `TaskFormAdmin` (Form **F4**)

##### 4.1 Identity
- Purpose: the admin "Add Task" modal. Upload resume files and/or type a manual task description, pick an assignee, then POST. The server creates **one task per uploaded file**.
- `"use client"` L1. Default export `TaskFormAdmin` (L13). Props `{ showAdminTaskForm, setAdminShowTaskForm, reloadData }`.
- Used in `src/app/tasks/page.js:719-723` (correct props, always mounted). Used in `src/app/tasks/admin/page.js:604-611` with **wrong props** (`showTaskForm`, `setShowTaskForm`, `task`), so the modal is never visible there; only its user fetch and toast run.
- Redux: `currentUser`, `loading`. `const isAdmin= currentUser?.userType ==="employer"` (L48).
- Dead code: `handleReset`/`formRef` (L183-185), `handleRemove` (L188-191), a local `formatDate` (L207-212, unused; uses `new Date`), states `clients/selectedClient/interviewDate/selectedInterviewStatus/interviewStatus/name/email/phone/selectedSource/selectedAssignedBy`, and `CLOUD_NAME`/`UPLOAD_PRESET` (L30-31) with the Cloudinary code commented out (L85-107).

##### 4.2 Libraries
- antd imports L2: `Button, Form, Input, Modal, Radio, Select, DatePicker, TimePicker, InputNumber, Upload, message, Col, Row, Space`. Unused: `Radio, DatePicker, TimePicker, InputNumber, Space`. moment L5 unused.
- JSX counts: Modal 1 (`width={1200}`, `destroyOnClose={true}` L232), Form 1, Form.Item 4, TextArea 1, Select 1, `Option` 1, Upload.Dragger 1, Button 2, Row 4, Col 5. Static `message`: L58, 63, 157, 163.
- Upload helper: `uploadImagesAndReturnUrls` (Firebase Storage `products/${file.name}`).

##### 4.3 API calls
| Line | Call | Body / notes |
|---|---|---|
| L55 | GET `/api/users/allusers` on mount (the page loads it because the component is always mounted) | toast `Users List Refreshed` on every /tasks page load |
| L116 | Firebase upload of `files` | |
| L149 | POST `/api/tasks`, header `'Content-Type': 'application/json'` | admin: `{ assignedTo: selectedAssignedTo, createdBy: currentUser?._id, assignedBy: currentUser?._id, manualTask: selectedMaualTask, files: fileUrls }`. Non-admin: the same, with `assignedTo: currentUser?._id`. Success: close, `message.success(response.data.message)`, `reloadData()`. Failure: `.catch` shows `message.success(err)` (**success toast with the error object**, L163). |

Server `POST /api/tasks` (`src/app/api/tasks/route.js:389-454`) loops `files`, creating one Task per file URL with the same `manualTask` and `assignedTo`. **No files means no task is created**, yet the response is still `Task added successfully`. A manual task with no attachment is silently dropped.

##### 4.4 Fields (F4)
| # | Form | Line | Label (verbatim) | name | Input component | Validation today | KIND | Red flags / notes |
|---|---|---|---|---|---|---|---|---|
| 1 | F4 | 243-261 | (none; Dragger text `Click To Upload or Your Files Here`) | — (state `files`) | antd `Upload.Dragger multiple listType='picture-card'` `beforeUpload={() => false}` `showUploadList={{showPreviewIcon: false, showRemoveIcon: true, showDownloadIcon: false}}` | none | file | No maxCount, accept or size limit. `{console.log("These are files", files)}` runs inside JSX on every render (L257). |
| 2 | F4 | 276-279 | `Manual Task Addition` | `manualTask` | antd `TextArea` rows 15 minHeight 300px placeholder `Enter a description`. `onChange` is on the **Form.Item** (it reaches the wrapper div through bubbling) and updates `selectedMaualTask`, which is echoed as text under the box (L279) | none | notes | **Admin only.** The payload uses state, not `values`. No cap. |
| 3 | F4 | 283-309 | `Assign To` (outer Form.Item with `rules` but no `name`, a no-op: `Please select an task assigned to member!`); inner Form.Item has no label | `assignedTo` (inner) | antd `Select` placeholder `Select a Assign To`. API users → value `_id`, label `email` | **antd rule** `[{ required: true, message: "Please select an assignee!" }]` (the only real antd rule in F1-F4) | select | **Admin only.** Submit uses the `selectedAssignedTo` state, which mirrors the bound Select through onChange. |

Buttons: `Submit` (`type="primary" htmlType="submit"`, style `{margin: "50px", color :"white", background:"#213555" }`) and `Cancel` (`window.location.reload()`, L178-181). Modal title `Add Task`.

##### 4.5 Hazards and quirks
- `destroyOnClose` L232 (deprecated in antd ≥5.25, renamed `destroyOnHidden`). Reload L179. Static message (see above). Unconnected `useForm` L43. `console.log` in render L257. moment unused.
- Non-admin branch: a non-admin who reaches this form sees only the Dragger and buttons, and tasks are created assigned to themselves. On /tasks only admins see the button.
- Files with the same name overwrite each other in Firebase (`products/${file.name}`), so two tasks can point to the same URL with the later content.

---

#### 5. `src/components/TaskFormSales.js` — `TaskForm` (Form **F5**). DEAD (not imported anywhere)

##### 5.1 Identity
- Purpose: a near copy of TaskFormAdmin without the manual task box, uploading straight to Cloudinary `raw`. `"use client"` L1. Default export function named `TaskForm` (L13). Props `{ showAdminTaskForm, setAdminShowTaskForm, reloadData }`.
- Despite its name it has no sales-specific logic.

##### 5.2 Libraries and API
- antd imports L2 (same as TaskFormAdmin). Unused: `Input` (except the `TextArea` destructure), `Radio, DatePicker, TimePicker, InputNumber, Space`. moment unused.
- JSX counts: Modal 1, Form 1, Form.Item 2, Select 1, `Option` 1, Upload.Dragger 1, Button 2, Row 4, Col 4. Static `message`: L63, 68, 146, 152.
- L60 GET `/api/users/allusers` (toast `Users List Refreshed`). L99 POST `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/raw/upload` (FormData `file`, `upload_preset`; `CLOUD_NAME = 'dwhhx2vhc'`, `UPLOAD_PRESET = 'test-cloudinary-uploads'`). L138 POST `/api/tasks` `{ assignedTo: selectedAssignedTo, createdBy, assignedBy, files }` (`.catch` → `message.success(err)`).

##### 5.3 Fields (F5)
| # | Form | Line | Label (verbatim) | name | Input component | Validation today | KIND | Red flags / notes |
|---|---|---|---|---|---|---|---|---|
| 1 | F5 | 222-239 | (none; text `Click To Upload or Your Files Here`) | — (state `files`) | antd `Upload.Dragger multiple listType='picture-card'` `beforeUpload={() => false}` | none | file | `console.log` in JSX (L235). |
| 2 | F5 | 268-287 | `assignedTo` | — (Form.Item has **no name**. Its `rules` `[{ required: true, message: "Please select an task assigned to member!" }]` therefore do nothing) | antd `Select` placeholder `Select a Assign To`, `name="assignedTo"` and `required` props (no effect). API users (`_id`/`email`) | **none effective** | select | Required looking only. |

##### 5.4 Hazards
- Reload L168. Unconnected `useForm` L42. `formRef` L173. Unsigned Cloudinary preset in client code (L30-31, L99). Do not port.

---

#### 6. `src/components/TaskBulkAssigForm.js` — `TaskBulkAssign` (Form **F6**)

##### 6.1 Identity
- Purpose: an admin modal that re-assigns the selected task rows to one user and resets their status to `pending`.
- `"use client"` L1. Default export `TaskBulkAssign` (L13). Props `{ showBulkAssignTaskForm, setShowBulkTaskAssignForm, reloadData, rowBulkSelectedIds, getAllTasks, users }`. **`getAllTasks` is not passed by the caller and is unused.** `users` comes from the page.
- Dead: `allUsers` state, `formItems`, the `useForm` instance (L21), `moment`, `uploadImagesAndReturnUrls` import.

##### 6.2 Libraries
- antd imports L2. Unused: `Input` (beyond the `TextArea` destructure, also unused), `Radio, DatePicker, TimePicker, InputNumber, Upload, Space`. JSX: Modal 1 (title `Bulk Assign Tasks To`, `width={800}`, `destroyOnClose={true}` L82), Form 1, Form.Item 3, Select 1, `Option` 1, Button 2, Row 3, Col 3. Static `message`: L45.

##### 6.3 API and action
- L44 PUT `/api/tasks` with `{ taskIds: rowBulkSelectedIds, assignedTo: selectedAssignedTo, taskStatus: 'pending' }` (no `_id`, so the server runs the `updateMany` branch). Then `message.success('User Reassigned Successfully')` (a hard-coded string; the server message is ignored), close, `reloadData()`, then `setSelectedRowKeys([])`, which is **undefined in this component**. That throws a `ReferenceError`, which is caught and logged with `console.error` only (the error toast is commented out, L54). The page's own row selection is therefore **not cleared** after a bulk assign.
- No failure toast at all; failures go to `console.error` only.
- The page (`tasks/page.js:558-573`) has its own duplicate `handleBulkAssign`. It is **not** the one used by this modal.

##### 6.4 Fields (F6)
| # | Form | Line | Label (verbatim) | name | Input component | Validation today | KIND | Red flags / notes |
|---|---|---|---|---|---|---|---|---|
| 1 | F6 | 98-125 | `Assign To` (outer Form.Item, rules without name: `Please select an task assigned to member!`, a no-op) | `assignedTo` (inner Form.Item) | antd `Select` placeholder `Select a Assign To`. Options from the **`users` prop** → value `_id`, label `email` | **antd rule** `[{ required: true, message: "Please select an assignee!" }]` | select | Rendered only when `isAdmin`. A non-admin would get an empty form that submits `assignedTo: undefined`. Submit uses the `selectedAssignedTo` state. |

Buttons: `Submit` (primary, style `{margin: "50px", color :"white", background:"#213555" }`) and `Cancel` (`window.location.reload()`, L60-62).

##### 6.5 Hazards
- `destroyOnClose` L82. Reload L61. Static `message` L45. Undefined `setSelectedRowKeys` L50. Unconnected `useForm` L21.

---

#### 7. `src/components/TaskCountForEmps/page.js` — `TaskCountForEmps` (no form)

##### 7.1 Identity
- Purpose: the dashboard card "Work Status Report". It shows the total task count and per-status counts in 5 columns of link-styled list items. Admins see counts across **all** tasks; other users see tasks for their own id.
- Directive: **`"use Client"`** (L1, wrong case), so React/Next ignore it. It works only because it is imported from `src/app/page.js`, which is `"use client"`. Default export `TaskCountForEmps` (L8, L506). No props.
- It is **not a route** despite the `page.js` filename.
- Rendered for every logged-in user on `/` (`src/app/page.js:154-157`).

##### 7.2 Libraries and data
- No antd. Uses `@tanstack/react-query` `useQuery` (L16-38) and `useQueryClient` (imported, unused), axios, react-redux, Tailwind classes. Unused: `useState`, and the `columns` array (L46-63, no Table rendered).
- Query: `queryKey:["tasks"]`. `queryFn`: admin → ``return axios.get(`/api/tasks/taskStats`)``; else → ``return axios.get(`/api/tasks/taskStats/${taskId}`)``, where `const taskId = currentUser._id;` (L13, **misnamed**, and no optional chaining, so it crashes if `currentUser` is null). Data is read from `data?.data?.data` (axios response, then `.data` field).
- The query key does not include role or user id. With a single QueryClient for the session (`src/components/TanstackProvider.jsx`), switching user without a reload can show the previous user's counts until refetch.
- Server `GET /api/tasks/taskStats` returns **every task, fully populated**, and counting happens on the client (`.filter().length` × 51). That is heavy; a server-side aggregate is preferable in the rebuild, but counts must match.

##### 7.3 Rendering logic
- Spinner block (L69-84) is shown when `!allTasks?.length>0`, which parses as `(!allTasks?.length) > 0`. It is therefore shown while loading **and forever when the user has 0 tasks**. Its markup: SVG spinner with `fill="currentFill"` (invalid) and `<span class="sr-only">Loading...</span>`.
- Report block (L86-493) is shown when `allTasks` is truthy. With an empty array **both** the spinner and the report render.
- Heading: `Work Status Report`. Five list columns with headers `1.` `2.` `3.` `4.` `5.` (red header cells, first one `bg-[#ee1e25]`, others `bg-red-600`).
- Every item is an `<a href="#">` (57 anchors). Clicking one jumps to `#` and scrolls to the top; there is no filtering behaviour.
- The inline style `justifyContent: 'space-evently'` (L96) is a typo and is ignored by the browser.

##### 7.4 Status counters (generated from source; label = source text before the count; JSX collapses newlines and indentation to single spaces and turns tabs into spaces). "In static lists?" = whether the compared string exactly equals an entry of `allAdminStaus` (41) or the employee list (33), the values the forms can save. API `/api/status` names are unknown here.
| # | Line | Source text before the count (JSON, verbatim) | Rendered label | Compared `task.taskStatus ===` (JSON) | In static lists? |
|---|---|---|---|---|---|
| hdr | 104 | – | `1.` (column header) | – | – |
| 1 | 111 | `"\n          Total tasks  ("` | `Total tasks  (<count>)` | – | n/a (total = `allTasks?.length`) |
| 2 | 117 | `"\n          Pending ("` | `Pending (<count>)` | `"pending"` | **no** (but lowercase `pending` is the schema default and the bulk-assign value) |
| 3 | 123 | `"\n          Call Unanswered\u00a0("` | `Call Unanswered (<count>)` | `"Call Unanswered\u00a0"` | yes |
| 4 | 129 | `"\n          Call Back Later ("` | `Call Back Later (<count>)` | `"Call Back Later"` | yes |
| 5 | 135 | `"\n          No Response ("` | `No Response (<count>)` | `"No Response"` | yes |
| 6 | 141 | `"\n         Followup ("` | `Followup (<count>)` | `"Followup"` | yes |
| 7 | 147 | `"\n       No Openings In The Location ("` | `No Openings In The Location (<count>)` | `"No Openings In The Location"` | yes |
| 8 | 154 | `"\n    Number Incorrect Or Not In Use\n ("` | `Number Incorrect Or Not In Use (<count>)` | `"Number Incorrect Or Not In Use"` | **no** |
| 9 | 162 | `"\n      2nd Followup\n("` | `2nd Followup (<count>)` | `"2nd Followup"` | yes |
| 10 | 169 | `"\n      3rd And Final Followup\n("` | `3rd And Final Followup (<count>)` | `"3rd And Final Followup"` | yes |
| 11 | 175 | `"\n       Joined Organisation ("` | `Joined Organisation (<count>)` | `"Joined Organisation"` | yes |
| hdr | 186 | – | `2.` (column header) | – | – |
| 12 | 193 | `"\n          Switched Off ("` | `Switched Off (<count>)` | `"Switched Off"` | yes |
| 13 | 199 | `"\n          Not Interested\u00a0("` | `Not Interested (<count>)` | `"Not Interested\u00a0"` | **no** |
| 14 | 205 | `"\n         Expecting High Package ("` | `Expecting High Package (<count>)` | `"Expecting High Package"` | yes |
| 15 | 212 | `"\n         Age Limit Exceeded ("` | `Age Limit Exceeded (<count>)` | `"Age Limit Exceeded"` | yes |
| 16 | 218 | `"\n       Looking For Higher Role ("` | `Looking For Higher Role (<count>)` | `"Looking For Higher Role"` | yes |
| 17 | 225 | `"\n    Already Working\n ("` | `Already Working (<count>)` | `"Already Working"` | yes |
| 18 | 232 | `"\n    Interview Rescheduled\n ("` | `Interview Rescheduled (<count>)` | `"Interview Rescheduled"` | yes |
| 19 | 239 | `"\n    Assessment Link Shared\n ("` | `Assessment Link Shared (<count>)` | `"Assessment Link Shared"` | **no** |
| 20 | 246 | `"\n    Assessment Completed\n ("` | `Assessment Completed (<count>)` | `"Assessment Completed"` | yes |
| 21 | 252 | `"\n       Profile Not Suitable for the Job Role ("` | `Profile Not Suitable for the Job Role (<count>)` | `"Profile Not Suitable for the Job Role"` | yes |
| hdr | 263 | – | `3.` (column header) | – | – |
| 22 | 270 | `"\n          Interview Scheduled ("` | `Interview Scheduled (<count>)` | `"Interview Scheduled"` | yes |
| 23 | 276 | `"\n          Interview\u00a0Needs To Be Scheduled\u00a0("` | `Interview Needs To Be Scheduled (<count>)` | `"Interview\u00a0Needs To Be Scheduled\u00a0"` | **no** |
| 24 | 283 | `"\n          Interview Feedback Pending ("` | `Interview Feedback Pending (<count>)` | `"Interview Feedback Pending"` | yes |
| 25 | 289 | `"\n         Interview Not Attended ("` | `Interview Not Attended (<count>)` | `"Interview Not Attended"` | yes |
| 26 | 295 | `"\n         Assessment Not Cleared ("` | `Assessment Not Cleared (<count>)` | `"Assessment Not Cleared"` | yes |
| 27 | 301 | `"\n         Assessment Status Pending ("` | `Assessment Status Pending (<count>)` | `"Assessment Status Pending"` | yes |
| 28 | 307 | `"\n         Assessment Not Completed ("` | `Assessment Not Completed (<count>)` | `"Assessment Not Completed"` | yes |
| 29 | 313 | `"\n         Assessment Cleared ("` | `Assessment Cleared (<count>)` | `"Assessment Cleared"` | yes |
| 30 | 319 | `"\n         Document Requested ("` | `Document Requested (<count>)` | `"Document Requested"` | yes |
| 31 | 326 | `"\n       Interview Not Scheduleds ("` | `Interview Not Scheduleds (<count>)` | `"Interview Not Scheduleds"` | **no** |
| hdr | 338 | – | `4.` (column header) | – | – |
| 32 | 345 | `"\n          Interested in Office Work\t("` | `Interested in Office Work (<count>)` | `"Interested in Office Work"` | **no** |
| 33 | 351 | `"\n          Not Interested in Insurance\u00a0("` | `Not Interested in Insurance (<count>)` | `"Not Interested in Insurance\u00a0"` | **no** |
| 34 | 357 | `"\n          JFM ("` | `JFM (<count>)` | `"JFM"` | **no** |
| 35 | 363 | `"\n          Profile Duplication ("` | `Profile Duplication (<count>)` | `"Profile Duplication"` | **no** |
| 36 | 369 | `"\n         Resume Requested ("` | `Resume Requested (<count>)` | `"Resume Requested"` | **no** |
| 37 | 375 | `"\n       No Stability in Job ("` | `No Stability in Job (<count>)` | `"No Stability in Job"` | **no** |
| 38 | 381 | `"\n       Document Shared ("` | `Document Shared (<count>)` | `"Document Shared"` | yes |
| 39 | 387 | `"\n       Offer Released ("` | `Offer Released (<count>)` | `"Offer Released"` | **no** |
| 40 | 393 | `"\n       Salary Discussion Pending ("` | `Salary Discussion Pending (<count>)` | `"Salary Discussion Pending"` | yes |
| 41 | 399 | `"\n       Offer Pending ("` | `Offer Pending (<count>)` | `"Offer Pending"` | yes |
| 42 | 405 | `"\n       Resume Not Clear / Resume Non Readable ("` | `Resume Not Clear / Resume Non Readable (<count>)` | `"Resume Not Clear / Resume Non Readable"` | **no** |
| hdr | 417 | – | `5.` (column header) | – | – |
| 43 | 424 | `"\n          Pursuing ("` | `Pursuing (<count>)` | `"Pursuing"` | **no** |
| 44 | 430 | `"\n          Lack of Graduation\u00a0("` | `Lack of Graduation (<count>)` | `"Lack of Graduation\u00a0"` | **no** |
| 45 | 436 | `"\n          Did Not Join the Organization ("` | `Did Not Join the Organization (<count>)` | `"Did Not Join the Organization"` | **no** |
| 46 | 442 | `"\n       Selected ("` | `Selected (<count>)` | `"Selected"` | yes |
| 47 | 448 | `"\n       Rejected ("` | `Rejected (<count>)` | `"Rejected"` | yes |
| 48 | 454 | `"\n       Abscond ("` | `Abscond (<count>)` | `"Abscond"` | yes |
| 49 | 460 | `"\n       Employee Code Pending ("` | `Employee Code Pending (<count>)` | `"Employee Code Pending"` | yes |
| 50 | 466 | `"\n       Onboarding Processing ("` | `Onboarding Processing (<count>)` | `"Onboarding Processing"` | yes |
| 51 | 472 | `"\n       Onboarding Completed ("` | `Onboarding Completed (<count>)` | `"Onboarding Completed"` | yes |
| 52 | 480 | `"\n       Scheduled For Different Company ("` | `Scheduled For Different Company (<count>)` | `"Scheduled For Different Company"` | yes |

Counters marked **no** can never be non-zero from statuses chosen in F1/F2 static lists. They can only match names coming from `/api/status`. The mismatches include:
- extra NBSP: `"Not Interested "` vs list `"Not Interested"`; `"Interview Needs To Be Scheduled "` vs list `"Interview Needs To Be Scheduled"`.
- missing trailing character: `"Number Incorrect Or Not In Use"` vs list `"Number Incorrect Or Not In Use "`; `"Assessment Link Shared"` vs `"Assessment Link Shared "`; `"Offer Released"` vs `"Offer Released "`.
- typo: `"Interview Not Scheduleds"` vs `"Interview Not Scheduled"`. A faithful rebuild must keep these exact comparison strings, or the numbers will change. Note also that `Total tasks` counts every row, while `Pending` counts only lowercase `pending`.

##### 7.5 Hazards
- L1 miscased directive. L13 `currentUser._id` with no null guard. JSX `class=` instead of `className` at L71, 72, 73, 75, 79, 88, 89 (React warns "Invalid DOM property `class`"). L77 `fill="currentFill"`. L96 invalid CSS value. L18 shared or stale `["tasks"]` key. The file is named `page.js` inside components.

---

#### 8. `src/components/TasksStatusCount/page.js` — `TasksStatusCount` (no form). DEAD (render commented out)

##### 8.1 Identity
- Purpose (intended): an admin matrix table, users × statuses, of task counts. `"use client"` L1. Default export `TasksStatusCount` (L12, L212). Props `{ allTasks }`.
- Imported in `src/app/page.js:6`, but the JSX usage is commented out (`src/app/page.js:147-151`).

##### 8.2 Libraries and API
- antd `Table, Button, Popconfirm, message` (L3); only `Table` and `message` are used. `axios, { all }` (L4, `all` unused). `useRouter, useParams` from `next/navigation` (L5, unused). `moment` (L6, unused). `Loader` (L10, unused).
- L26 GET `/api/users/` → `setAllUsers`, `message.info(response.data.message)`. L102 GET `/api/status` → `setAllStatus`, `message.info(response.data.message)`. Errors use `message.error(err)` (object) or `message.error(error?.message)`. Static `message` lines: 29, 35, 42, 105, 111, 118.
- Table (L192-202): `bordered`, `size="small"`, `align="left"` (not a Table prop), `scroll={{ y: 450 }}`, no `rowKey`. Fixed columns: `S.No` (fixed left, 80px) and `Users` (`dataIndex:'user'`, fixed left, 200px). Then one column per status, from `allAdminStaus` (41, same list as F1) concatenated with the API statuses (title `status?.name || status`, width 200px).

##### 8.3 Bugs (why it shows nothing useful)
- L130-139: `userTasks` uses `user.name` and `user.id`, but the User model has `firstName` and `_id`. So `user` is `undefined`, and `task.userId === user.id` compares `undefined === undefined`, making every task match every user.
- L176: `dataIndex: combinedStatus.find((item)=>item.key===status.name)?.key` is always `undefined`, so all status cells are empty.
- L177: `key:name`. `name` is not declared. In the browser it resolves to `window.name` (usually `""`, so every column shares the same key). **During SSR, Node has no `name` global, so this would throw a `ReferenceError`** if the component were ever rendered again.
- Rebuild: treat this as **not shipped**. If the matrix is wanted, it is a new feature, not a port.

---

#### 9. Summary

##### 9.1 Forms
| Form | File | Status | Fields |
|---|---|---|---|
| F1 Update Task | `taskForm.js` | LIVE (edit for every role) | 37 (all `Form.Item`. Rows 22-23 are effectively unreachable. Rows 24-31 and 35-36 open only for the title-case status strings) |
| F2 Add/Update Task Emp | `taskFormEmployee.js` | LIVE (employee create) | 38 (37 `Form.Item` plus 1 `Upload.Dragger`) |
| F3 OLD TaskForm | `OLD_taskForm.js` | DEAD | 20 (18 antd plus 2 native inputs) |
| F4 Add Task (admin) | `TaskFormAdmin.js` | LIVE | 3 |
| F5 TaskForm (sales) | `TaskFormSales.js` | DEAD | 2 |
| F6 Bulk Assign | `TaskBulkAssigForm.js` | LIVE | 1 |

**6 forms, 101 fields in total** (79 in the four live forms). Non-form components: `TaskCountForEmps` (live, 51 status counters plus a total) and `TasksStatusCount` (dead table).

KIND tally per form:
- F1 (37): select 19, date 5, free text 4, notes 2, phone 2, integer 2, name 1, email 1, code 1.
- F2 (38): the same as F1, plus 1 file.
- F4 (3): file 1, notes 1, select 1.
- F6 (1): select 1.
- **Live total (79)**: select 40, date 10, free text 8, notes 5, phone 4, integer 4, name 2, email 2, code 2, file 2.
- Dead forms: F3 (20) has name 1, free text 4, email 1, phone 2, integer 2, amount 2, select 5, notes 1, file 1, date 1. F5 (2) has file 1, select 1.

Only **two** real antd validation rules exist across all live forms: F4 and F6 `assignedTo`, `Please select an assignee!`. Everything else is native `required`, `maxLength={10000}` on remarks, or nothing.

##### 9.2 Consolidated red flags (file:line)
FFR violations:
- `type="number"` on phone/identifier/number boxes: taskForm.js:758 (candidatePhone), taskForm.js:783 (candidateAlternatePhone), taskForm.js:1504 (statusExceededAge), taskFormEmployee.js:729, taskFormEmployee.js:754, taskFormEmployee.js:1474.
- Phone with no typing filter or cap: the above plus OLD_taskForm.js:418, OLD_taskForm.js:431.
- Email with no format or cap: taskForm.js:801, taskFormEmployee.js:772, OLD_taskForm.js:403.
- Code (Employee Code) with no filter, cap or upper-case: taskForm.js:1781, taskFormEmployee.js:1751.
- Integer (CIBIL) as plain text, no range: taskForm.js:1627, taskFormEmployee.js:1597. Amounts as plain text (dead): OLD_taskForm.js:500, OLD_taskForm.js:513.
- No length cap on any text Input or manual-task TextArea: taskForm.js:716, 742, 801, 979, 1116, 1595, 1612, 1627, 1781; taskFormEmployee.js:687, 713, 772, 963, 1100, 1565, 1582, 1597, 1751; TaskFormAdmin.js:277. Only `remarks` has `maxLength={10000}` (taskForm.js:1839, taskFormEmployee.js:1810, OLD_taskForm.js:637).
- Dates via native `type="date"` plus moment `formatDate` (`moment(undefined)` gives today): taskForm.js:816-824, 1283-1321, 1571-1579; taskFormEmployee.js:788-796, 1253-1291, 1541-1549. Status History dates via moment `getDateFormat`: taskForm.js:668. Dates stored as **String** (`"Nil"` default) in the model.
- Validation lives only in the client (native `required`); no shared rule module and no server schema for these fields.

Functional bugs a rebuild must decide on (reproduce or fix, with sign-off):
- ReferenceError (undeclared identifiers) in create mode: taskFormEmployee.js:1259, 1274, 1289, 1547 (latent in taskForm.js:1289, 1304, 1319, 1577).
- Operator-precedence conditions: taskForm.js:1332, 1437, 1488, 1512, 1768; taskFormEmployee.js:1302, 1407, 1458, 1482, 1738.
- UNBOUND Form.Items: taskForm.js:864 (candidateLocation never saved), 1218 (taskStatus), 1525; taskFormEmployee.js:1107 (client), 1201, 1495; OLD_taskForm.js:521.
- Wrong field name: taskFormEmployee.js:1135 (`name="client"` for Assigned To). Duplicate names: taskForm.js:991/1337, 1040/1387, 1692/1794 (same in F2).
- Overwrite of typed data: `sourcedFromOthers: selectedSource` taskForm.js:568, taskFormEmployee.js:520, 575. `client: selectedClient?._id` taskFormEmployee.js:566. Forced owner re-assignment and `files` wipe on edit: taskFormEmployee.js:532-535.
- Tracker payload: `Date.now` not called (taskForm.js:585, 589); old remarks (taskForm.js:590).
- Object passed as className: taskForm.js:1514, 1770; taskFormEmployee.js:1484, 1740.
- Success toast for errors: TaskFormAdmin.js:163, TaskFormSales.js:152, OLD_taskForm.js:191, 249. Undefined `setSelectedRowKeys`: TaskBulkAssigForm.js:50.
- Status-count string mismatches: TaskCountForEmps/page.js (see 7.4). Spinner logic: TaskCountForEmps/page.js:69.
- Caller-side: stale `updateTask` feeds the employee create form (src/app/tasks/page.js:714); wrong props to TaskFormAdmin (src/app/tasks/admin/page.js:605-608).

Upgrade hazards:
- `window.location.reload()`: taskForm.js:618, taskFormEmployee.js:613, OLD_taskForm.js:262, TaskFormAdmin.js:179, TaskFormSales.js:168, TaskBulkAssigForm.js:61.
- `destroyOnClose`: TaskFormAdmin.js:232, TaskBulkAssigForm.js:82.
- Static `message`: 49 calls (taskForm 14, taskFormEmployee 12, OLD 8, Admin 4, Sales 4, Bulk 1, TasksStatusCount 6).
- moment: imported in all 6 forms (unused directly) and TasksStatusCount; used through helpers in taskForm and taskFormEmployee.
- `next/navigation` unused imports: TasksStatusCount/page.js:5.
- Components named `page.js`: TaskCountForEmps/page.js, TasksStatusCount/page.js.
- Miscased directive: TaskCountForEmps/page.js:1. JSX `class`: TaskCountForEmps/page.js:71-89.
- Client-side third-party upload credentials: Cloudinary (OLD_taskForm.js:26-27, 120; TaskFormSales.js:30-31, 99; constants also left in taskForm.js:40-41, taskFormEmployee.js:39-40, TaskFormAdmin.js:30-31). Firebase via helper (taskFormEmployee.js:505, 560; TaskFormAdmin.js:116).
- Not found in these files: `next/router`, `useSearchParams`, `findDOMNode`, `defaultProps`, string refs, `visible=`, `dropdownClassName`, `Tabs.TabPane`, `bodyStyle`, localStorage/sessionStorage/document access.

##### 9.3 All endpoints touched by these files
| Endpoint | Method | Callers (live unless noted) |
|---|---|---|
| `/api/users/allusers` | GET | taskForm.js:116, taskFormEmployee.js:118, TaskFormAdmin.js:55, OLD_taskForm.js:46 (dead), TaskFormSales.js:60 (dead) |
| `/api/users/` | GET | TasksStatusCount/page.js:26 (dead) |
| `/api/clients` | GET | taskForm.js:144, taskFormEmployee.js:146, OLD_taskForm.js:66 (dead) |
| `/api/cities` | GET | taskForm.js:169, taskFormEmployee.js:171 |
| `/api/states` | GET | taskForm.js:195, taskFormEmployee.js:197 |
| `/api/experiences` | GET | taskForm.js:222, taskFormEmployee.js:224 |
| `/api/status` | GET | taskForm.js:248, taskForm.js:322, taskFormEmployee.js:271, TasksStatusCount/page.js:102 (dead) |
| `/api/tasks/tracker/:taskId` | GET | taskForm.js:273 |
| `/api/tasks/tracker` | POST | taskForm.js:602 |
| `/api/tasks` | PUT (single, `_id`) | taskForm.js:594, taskFormEmployee.js:540, OLD_taskForm.js:183 (dead) |
| `/api/tasks` | PUT (bulk, `taskIds`) | TaskBulkAssigForm.js:44 |
| `/api/tasks` | POST (one task per file) | TaskFormAdmin.js:149, TaskFormSales.js:138 (dead), OLD_taskForm.js:236 (dead) |
| `/api/tasks/employee-tasks` | POST | taskFormEmployee.js:595 |
| `/api/tasks/taskStats` | GET (react-query `["tasks"]`) | TaskCountForEmps/page.js:22 (admin) |
| `/api/tasks/taskStats/:userId` | GET (react-query `["tasks"]`) | TaskCountForEmps/page.js:27 (non-admin) |
| Firebase Storage `products/<file.name>` | upload | taskFormEmployee.js:505/560, TaskFormAdmin.js:116 (via `src/helpers/fileUploadHandling.js`) |
| `https://api.cloudinary.com/v1_1/dwhhx2vhc/image/upload` | POST | OLD_taskForm.js:120 (dead) |
| `https://api.cloudinary.com/v1_1/dwhhx2vhc/raw/upload` | POST | TaskFormSales.js:99 (dead) |

##### 9.4 antd component totals across these 8 files (JSX elements, comments excluded)
| Component | taskForm | taskFormEmployee | OLD | Admin | Sales | Bulk | TaskCountForEmps | TasksStatusCount | **Total** |
|---|---|---|---|---|---|---|---|---|---|
| Modal | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | **6** |
| Form | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | **6** |
| Form.Item | 38 | 38 | 19 | 4 | 2 | 3 | 0 | 0 | **104** |
| Input | 16 | 16 | 12 | 0 | 0 | 0 | 0 | 0 | **44** |
| Input.TextArea | 2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | **6** |
| Select | 20 | 20 | 5 | 1 | 1 | 1 | 0 | 0 | **48** |
| Select `Option` (destructured) | 194 | 187 | 11 | 1 | 1 | 1 | 0 | 0 | **395** |
| `Select.Option` | 74 | 72 | 0 | 0 | 0 | 0 | 0 | 0 | **146** |
| Upload.Dragger | 0 | 1 | 0 | 1 | 1 | 0 | 0 | 0 | **3** |
| Button | 2 | 2 | 2 | 2 | 2 | 2 | 0 | 0 | **12** |
| Row | 15 | 15 | 11 | 4 | 4 | 3 | 0 | 0 | **52** |
| Col | 39 | 39 | 23 | 5 | 4 | 3 | 0 | 0 | **113** |
| Table | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | **2** |
| `message` (static calls) | 14 | 12 | 8 | 4 | 4 | 1 | 0 | 6 | **49** |
| `Form.useForm` (never connected) | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 0 | **6** |

Imported but never rendered: `Radio`, `DatePicker`, `TimePicker`, `InputNumber`, `Space` (all 6 forms); `Upload` as a plain component (only `.Dragger` is used); `Popconfirm` and `Button` in TasksStatusCount. No `@ant-design/icons` and no remixicon classes in these files (the only icon, `UploadOutlined`, is in a commented block, OLD_taskForm.js:313).

Rebuild replacement surface for the live parts: Modal/Dialog, Field + Label, text input (with FFR kind filters), textarea with counter, searchable single Select (static and async options), native date input wrapped as a DateField, file dropzone with preview cards, a data table with fixed header (Status History), a toast service, and a role-aware status select shared by F1 and F2.


---

## Appendix E. Components: sales tasks, status, events, notices, leave (12 files)

_Source: per-file reader report, included verbatim (headings demoted two levels)._

### Frontend inventory — misc components (Sales tasks, Status, Events, Notices, Leave requests)

Project: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms` (Next 14.0.2 App Router, antd ^5.11.1, React 18.2, redux toolkit, axios ^1.5, moment ^2.29.4, firebase ^10.7.1, Tailwind 3.3.3).
Read-only scan. All line numbers refer to `src/components/<File>.js` unless prefixed.
All UI strings are quoted verbatim, byte for byte, inside backticks (leading and trailing spaces kept; typos kept; nothing corrected).

#### How to read the field tables

- **KIND** uses the FFR vocabulary. Pickers are tagged `select` / `file` / `checkbox` / `month` / `time`. A native `datetime-local` is tagged `date` and noted as datetime.
- **Bound?** says whether the antd `Form.Item name` really controls the input. antd 5 only binds a `Form.Item` with `name` when it has **exactly one React element child**. With 2 or more children (for example `<Select/>` followed by a debug `<p>`), antd prints the warning `` `name` is only used for validate React element... ``. The control is then **not** wired to the form store, and any `rules` checks run against `undefined`. A `rules` array on a `Form.Item` **without** `name` is ignored entirely. This decides what the forms do today, so every field below records it.
- Shared helpers these files use:
  - `src/helpers/fileUploadHandling.js` → `uploadImagesAndReturnUrls(files)`. It uploads every `File` to **Firebase Storage** at `products/${file.name}` (`uploadBytes` then `getDownloadURL`). It throws `new Error(error.message)` on failure. Two files with the same name overwrite each other app-wide.
  - `src/helpers/dateAndTimeFormatting.js` (moment): `formatYMD(iso) => moment(iso).format('YYYY-MM-DD')`, plus `getAntdFormInputRules = [{ required: true, message: "Required" }]`.
  - `src/components/Loader.js` and `src/components/Loaders.js` are identical markup (`.loader-parent > .loader`).
  - Redux: `state.loaders.loading` with `SetLoading(bool)`, and `state.users.currentUser`. `isAdmin = currentUser?.userType==="employer"`.

---

#### 1. `SalesTaskAddForm.js` (300 lines)

##### 1.1 Identity
- **Purpose:** a modal that creates a sales task (client, sales status, assignee, date, remarks, attachments).
- `"use client"`: yes (L1).
- **Export:** named `export const SalesTaskAddForm` (L13).
- **Props:** `{showForm, setShowForm, reloadData, allClients, allStatus}`.
- **Imported by:** `src/app/sales-tasks/page.js:4`, rendered at `:330`. The page passes `allClients` (page fetches GET `/api/clients`, page L100) and `allStatus` (page fetches GET `/api/sales-tasks/status/`, page L117).
- **Dead code inside:**
  - `CLOUD_NAME`/`UPLOAD_PRESET` (L18-19) and `loading` (L21) are unused. `isAdmin` (L26) is unused.
  - Imports `Input` and `useRouter, useParams` (L5) are unused, and so is `import { get } from 'mongoose'` (L9).
  - The commented Cloudinary/Firebase helpers (L75-102) are dead.
- Live component.

##### 1.2 Libraries
- **antd (JSX):** Modal 1, Form 1, Form.Item 5, TextArea 1 (deep import `antd/es/input/TextArea`, L6), Select 3, Select `Option` 3 (via `const { Option } = Select`), Button 2, Row 2, Col 6, Upload.Dragger 1. Static `message`.
- **Native:** `<input type="date">` 1.
- **Icons:** none.
- **Other:** axios, react-redux, firebase (through the helper), mongoose (stray client import).

##### 1.3 API calls
| # | Line | Method / endpoint | Mechanism | Body / notes |
|---|---|---|---|---|
| 1 | L39 | GET `/api/users/allusers` | axios in `useEffect([])` L61-65 (runs on page mount, because the component is always mounted) | Sets `allUsers = response.data.data`. Toast `message.info("Users List Refreshed")` on every page load. |
| 2 | L114 | Firebase Storage upload | `uploadImagesAndReturnUrls(files)` | `files` = `originFileObj[]` from the Dragger. |
| 3 | L126-131 | POST `/api/sales-tasks` | axios, header `'Content-Type': 'application/json'` | `{ date, remarks: values.remarks, client: selectedClients, salesStatus: selectedStatus, files: fileUrls, assignedTo: selectedAssignedTo, assignedBy: currentUser._id }` |

- On success: `setShowForm(false)`, then `message.success(response.data.message)` (server text: `Sales Task created successfully`), then `reloadData()`.
- On axios error: `message.success(err)` (L140). This uses the green toast and passes an AxiosError object. An upload error goes to the outer catch and is only `console.log`ged (L146), so the user sees nothing.

##### 1.4 Actions
Create, plus file upload. Cancel = `window.location.reload()` (L31, L288).

##### 1.5 Form & fields
Form: antd `Form layout="vertical" onFinish={handleSubmit}`. No `form` instance, no `initialValues`. Modal: title `Add Task`, `width={800}`, `footer={null}`, `destroyOnClose={true}`.

| Form | Label (verbatim) | name | Bound? | Input component | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| Add Task | (none; Dragger text `Click To Upload or Drag Your Files Here`) | (no Form.Item) | n/a (state `files`) | `Upload.Dragger listType='picture-card'`, `beforeUpload={() => false}`, `showUploadList={{showPreviewIcon:false, showRemoveIcon:true, showDownloadIcon:false}}`, **no `multiple`**, **no `accept`**, uncontrolled (no `fileList`) L177-194 | none | file | No type or size limit. `files` state outlives the modal: after close/reopen the Dragger UI is empty (destroyOnClose) but the old files stay in state and are uploaded on the next submit. |
| Add Task | `Clients` | `clients` | **No** (Select + `<p>` = 2 children) | `Select placeholder="Select Clients"`, single. Options from prop `allClients` (API `/api/clients`): value `_id`, label `clientName`. Controlled by state `selectedClients`. L201-214 | none (rules commented out) | select | Debug text `Selected option: {selectedClients}` shows a raw ObjectId to the user (L212). |
| Add Task | `Status` | `salesStatus` | **No** (Select + `<p>`) | `Select placeholder="Select a Status"`. Options from prop `allStatus` (API `/api/sales-tasks/status/`): value `_id`, label `name`. State `selectedStatus`. L219-233 | none | select | Debug `Selected option: {selectedStatus}` (L231). |
| Add Task | `Assigned To` | **none on Form.Item**; `name="assignedTo"` is put on the Select (ignored) | **No** | `Select placeholder="Select a Assign To"` with a bogus `required` prop. Options from GET `/api/users/allusers`: value `_id`, label **`email`**. State `selectedAssignedTo`. L238-256 | `rules={[{ required: true, message: "Please select an task assigned to member!" }]}` **ineffective, because the Form.Item has no name** | select | Looks required but isn't. Submitting with no assignee is possible. |
| Add Task | (no label) | (native, outside Form.Item) `id="date" name="date"` | n/a (state `date`) | `<input type="date" className="datetime">`, controlled by `date` (starts `undefined`, which triggers React's uncontrolled→controlled warning) L264-271 | none | date | No label. Sent as the raw `YYYY-MM-DD` string; the server casts it to a UTC-midnight `Date`. State persists across opens. |
| Add Task | `Remarks` | `remarks` | Yes | `TextArea rows={16}` L274-279 | none | notes | No length cap. |

- **onFinish transform:** only `values.remarks` comes from the form. Everything else comes from component state.
- **Computed / conditional fields:** none.
- **Field count: 6.**

##### 1.6 Upgrade hazards (Next 15/16, React 19)
- L9 `import { get } from 'mongoose'` pulls a server-only library into the client bundle. It is likely to break under Turbopack (the Next 16 default).
- L6 deep import `antd/es/input/TextArea`.
- L5 `next/navigation` `useRouter, useParams` are unused (harmless).
- L31 `window.location.reload()`.
- L165 `destroyOnClose` (renamed `destroyOnHidden` in antd ≥5.25).
- Static `message` at L42, L47, L134, L140. This needs `App`/`useApp` or the React-19 patch in antd 5.
- L190 `{console.log("These are files", files)}` sits inside the JSX.
- L170 `<div className="w-[1420px]">` is wider than the 800px modal, so the content overflows.

##### 1.7 Quirks a faithful rebuild must know
- The `Assigned To` "required" rule never fires.
- Select values live in local state, not in form values.
- The success and error toasts both use `message.success`.
- Cancel reloads the whole page.
- Debug `<p>` lines are visible in the UI.
- `files` state is never reset.

---

#### 2. `SalesTaskEditForm.js` (277 lines)

##### 2.1 Identity
- **Purpose:** a modal that updates an existing sales task.
- `"use client"`: yes.
- **Export:** named `export const SalesTaskEditForm` (L13).
- **Props:** `{showEditForm, setShowEditForm, taskRecord, reloadData, allClients, allStatus}`.
- **Imported by:** `src/app/sales-tasks/page.js:5`, rendered at `:338`. The page sets `taskRecord` from the table row's pencil button (`page.js:280-281`). Records are populated by GET `/api/sales-tasks` (`salesStatus`; `client` → `clientName email mobile`; `assignedTo`/`assignedBy` → `firstName lastName email`).
- **Dead or buggy code:**
  - The `useEffect` block L68-73 reads `taskRecord.selectedAssignedTo._id`, a property that does not exist, so it would throw a TypeError. It also calls the undefined `setSelectedSalesStatus` and `setSelectedClient` (ReferenceError), and it swaps AssignedBy and AssignedTo. With deps `[]` it only runs at page mount, when `taskRecord` is still `undefined`, so in practice it never executes.
  - Unused: `selectedAssignedBy`, `CLOUD_NAME`, `UPLOAD_PRESET`, `loading`, `isAdmin`, `Input`, `useRouter`/`useParams`, `get` from mongoose.

##### 2.2 Libraries
- **antd:** Modal 1, Form 1, Form.Item 5, TextArea 1 (deep import L6), Select 3, Option 3, Button 2, Row 2, Col 6, Upload.Dragger 1. Static `message`.
- **Native:** `<input type="date">` 1.
- **Other:** moment (through `formatYMD`, L10/L246), firebase helper, mongoose (stray).

##### 2.3 API calls
| # | Line | Method / endpoint | Mechanism | Body |
|---|---|---|---|---|
| 1 | L39 | GET `/api/users/allusers` | axios in `useEffect([])` | Toast `Users List Refreshed` |
| 2 | L87 | Firebase upload | helper | `files` |
| 3 | L100 | PUT `/api/sales-tasks` | axios (default JSON) | `{ id: taskRecord._id, date, remarks: values.remarks, client: selectedClients, salesStatus: selectedStatus, files: fileUrls, assignedTo: selectedAssignedTo, assignedBy: currentUser._id }` |

- On success: close the modal, `message.success(response.data.message)` (server: `Sales Task Update Successfully`), then `reloadData()`.
- On error: `message.success(err)` (L109).

##### 2.4 Actions
Edit, plus upload. Cancel = reload.

##### 2.5 Form & fields
- Form `layout="vertical"` with `initialValues={{...taskRecord, salesStatus: taskRecord?.salesStatus?._id, assignedTo: taskRecord?.assignedTo?._id, assignedBy: taskRecord?.assignedBy?._id, client: taskRecord?.client?._id}}` (L141-149).
- Modal: title `Update Task`, width 800, `destroyOnClose`.

| Form | Label | name | Bound? | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| Update Task | (Dragger text `Click To Upload or Drag Your Files Here`) | (none) | n/a | `Upload.Dragger` (same config as Add, single-select, uncontrolled) L153-170 | none | file | Existing `taskRecord.files` are **not** shown and are **replaced** by `fileUrls` (`[]` if nothing is picked), so every edit wipes attachments. |
| Update Task | `Clients` | `client` | **No** (Select + `<p>`) | `Select placeholder="Select Clients"`. **No `value` prop.** Options from `allClients` (value `_id`, label `clientName`). L177-189 | none | select | The current client is **not** pre-selected in edit (unbound, no value). Debug `Selected option: {selectedClients}`. |
| Update Task | `Status` | `salesStatus` | **No** (Select + `<p>`) | `Select placeholder="Select a Status"`, no value. Options from `allStatus` (`key={index}`, value `_id`, label `name`). L194-207 | none | select | Not pre-selected. Debug `<p>`. |
| Update Task | `Assigned To` | `assignedTo` | **Yes** (single child) | `Select placeholder="Select a Assign To"` (bogus `required`, `value={selectedAssignedTo}` overridden by the form). Options from users, label `email`. L212-232 | `rules={[{ required: true, message: "Please select an task assigned to member!" }]}` **effective** | select | Pre-filled from `initialValues`, but the payload uses **state** `selectedAssignedTo` (`undefined` unless changed). |
| Update Task | (no label) | `id/name="date"` (native) | n/a | `<input type="date">`, `value={taskRecord ? formatYMD(taskRecord?.date) : date}` L240-248 | none | date | In edit mode the input is pinned to the record value, so user changes update state but the field **doesn't visibly change**. `formatYMD(undefined)` shows **today**; `formatYMD(null)` shows `Invalid date`, which renders empty. Dates go through moment. |
| Update Task | `Remarks` | `remarks` | Yes | `TextArea rows={16}` L251-256 | none | notes | No cap. |

- **onFinish transform:** builds `updateTaskData` from state plus `values.remarks`.
- **Field count: 6.**

##### 2.6 Upgrade hazards
- L9 mongoose client import.
- L6 deep antd import.
- L10/L246 moment via `formatYMD`.
- L31 `window.location.reload`.
- L132 `destroyOnClose`.
- Static `message` at L42, L47, L103, L109.
- L166 `console.log` in JSX.

##### 2.7 Quirks
- **P0 functional bug:** the PUT sends `id` but the server does `SalesTask.findByIdAndUpdate(reqBody._id, …)` (`src/app/api/sales-tasks/route.js:54`). `_id` is `undefined`, so no task is updated, yet the UI still shows `Sales Task Update Successfully`. The rebuild must decide: either faithfully reproduce this or fix it (escalate).
- Edit wipes `files`.
- Client and status are not pre-filled.
- The date can't be visibly changed in edit mode.
- **Stale-record trap:** the parent's `Add Task` button does not clear `taskRecord`, but Add and Edit are separate components, so there's no cross-contamination here (unlike Events and Notices).

---

#### 3. `SalesStatusForm.js` (156 lines)

##### 3.1 Identity
- **Purpose:** a modal that creates or updates a **sales** status (name, description), with the slug derived on the client.
- `"use client"`: yes.
- **Export:** named `export const SalesStatusForm` (L13).
- **Props:** `{showForm, setShowForm, statusRecord, reloadData}`.
- **Imported by:** `src/app/sales-tasks/status/page.js:4`, rendered at `:167`. The page's pencil button calls `setStatusRecord(record)` (page L118). The page's `Add status` button does **not** clear `statusRecord`.
- **Dead:** `router` (L14), `form` (L15, never bound), `allDepartments`/`selectedDepartment` (L18-19), `Option` (L21), `Select` import, `useParams`.

##### 3.2 Libraries
- **antd:** Modal 1, Form 1, Form.Item 3, Input 2, Button 2, Row 1, Col 3. Static `message`.
- Renders `Loader` from `./Loaders` when `loading`.

##### 3.3 API calls
| Line | Method / endpoint | Body |
|---|---|---|
| L44 | PUT `/api/sales-tasks/status` (axios) | `{ ...values, _id: statusRecord._id, name: values.name, slug: values.name.replace(/\s+/g, '').trim() }` |
| L73 | POST `/api/sales-tasks/status` (axios) | `{ ...values, name: values.name, slug: values.name.replace(/\s+/g, '').trim() }` |

- On success: close, `message.success(response.data.message)` (`Status Update Successfully` / `Status created successfully`), then `reloadData()`.
- On error: there is no `.catch`. The rejection hits the outer catch and is only `console.log`ged, so the user gets no feedback.
- Server behaviour (`src/app/api/sales-tasks/status/route.js`):
  - POST lower-cases `name` and **keeps the client slug** (whitespace stripped, original case).
  - PUT **recomputes** the slug as `name.replace(/\s+/g,'-').trim().toLowerCase()` and does not lower-case `name`.
  - So create and update produce different slug formats.

##### 3.4 Actions
Create and edit. Cancel = reload (L23, L142).

##### 3.5 Form & fields
- Form `layout="vertical" initialValues={statusRecord}`.
- Modal title `Update  Status` (two spaces) or `Create Status`; width 600; `destroyOnClose`.

| Form | Label | name | Bound? | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| Sales status | `Status` | `name` | Yes | `Input` L124-126 | none | free text | **No required rule.** The model requires `name` and `slug`. An empty name makes `values.name.replace` throw a TypeError, which is swallowed (console only). No cap. Drives the slug. |
| Sales status | `Description` | `description` | Yes | `Input` L130-132 | none | free text | No cap. |

- **Computed field:** `slug` (whitespace removed, case kept).
- **Field count: 2.**

##### 3.6 Upgrade hazards
- L23 `window.location.reload`.
- L106 `destroyOnClose`.
- Static `message` at L47 and L76.
- L5 unused `next/navigation` import; L14 `useRouter()` is called but unused.
- Layout: the submit `Form.Item` (L138-145) is a direct child of `Row`, not inside a `Col`.

##### 3.7 Quirks
- Slug format differs between create and update.
- The stale `statusRecord` after an edit makes `Add status` open in update mode, until Cancel reloads the page.
- There is no error toast.

---

#### 4. `StatusForm.js` (219 lines)

##### 4.1 Identity
- **Purpose:** a modal that creates or updates a recruitment/task **status** (name, description, department), with a slug.
- `"use client"`: yes.
- **Export:** named `export const StatusForm` (L13).
- **Props:** `{showForm, setShowForm, statusRecord, reloadData}`.
- **Imported by:** `src/app/status/page.js:4`, rendered at `:166`. Pencil button sets `statusRecord` (page L117). `Add status` (page L143) does not clear it.
- **Dead:** `router`, `form`, the commented `DN`/slug field (L166-172), and the commented `handleDispName` (L95-100).

##### 4.2 Libraries
- **antd:** Modal 1, Form 1, Form.Item 4, Input 2, Select 1, Option 1, Button 2, Row 1, Col 4. Static `message`.
- `Loader` from `./Loaders`.

##### 4.3 API calls
| Line | Method / endpoint | Mechanism | Body / notes |
|---|---|---|---|
| L107 | GET `/api/departments` | axios in `useEffect([])` (page mount) | Sets `allDepartments`. **Toast `message.success(response?.data?.message)`** (`All Departments Fetched Successfully`) on every `/status` page load. |
| L44 | PUT `/api/status` | axios | `{ ...values, _id: statusRecord._id, name: values.name, slug: values.name.replace(/\s+/g, '').trim(), department: selectedDepartment }` |
| L73 | POST `/api/status` | axios | `{ ...values, name, slug, department: selectedDepartment }` |

- Server (`src/app/api/status/route.js`): POST lower-cases `name` and **overwrites the slug** with the dash-lowercase form. PUT recomputes the dash-lowercase slug.
- The model `Status.department` is a **String** holding the department **name**.

##### 4.4 Actions
Create and edit. Cancel = reload.

##### 4.5 Form & fields
- Form `layout="vertical" initialValues={statusRecord}`.
- Modal title `Update  Status` (two spaces) or `Create Status`; width 600; `destroyOnClose`.

| Form | Label | name | Bound? | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| Status | `Status` | `name` | Yes | `Input` L162-164 | none | free text | No required rule (empty value → swallowed TypeError). No cap. |
| Status | `Description` | `description` | Yes | `Input` L174-176 | none | free text | No cap. |
| Status | `Departments` | `departments` | **No** (Select + `<p>`) | `Select placeholder="Select a Department"`. Options from GET `/api/departments`: **value = `department.name`** (not the id), label `name`. State `selectedDepartment`. L182-198 | none (rules commented) | select | Not pre-filled on edit (the record key is `department`, the field key is `departments`, and the field is unbound anyway). Debug `Selected option: {selectedDepartment}`. An untouched edit sends `department: undefined` (dropped), so the department is kept. |

- **Computed:** `slug`.
- **Field count: 3.**

##### 4.6 Upgrade hazards
- L23 `window.location.reload`.
- L144 `destroyOnClose`.
- Static `message` at L47, L76, L110, L115, L118.
- Unused `useRouter()` (L14).

##### 4.7 Quirks
- The departments toast fires on page load.
- The slug the client sends is overwritten by the server.
- Stale record on Add.
- No error toast on save.

---

#### 5. `StatusComponent.js` (388 lines)

##### 5.1 Identity
- **Purpose:** a reusable `Form.Item` fragment for choosing a task/interview status, with fields that appear depending on the status chosen.
- `"use client"`: **no** (it uses hooks, so it relies on a client importer).
- **Export:** `export default function StatusComponent` (L6).
- **Props:** `{ onChange }`, which is never actually called.
- **Imported by:** `src/components/taskForm.js:10` and `src/components/taskFormEmployee.js:10`, **but never rendered** (no `<StatusComponent` anywhere). Both are used by `src/app/tasks/page.js`.
- **DEAD CODE.** It is also broken: L61 `filteredStatus.concat(includeStatusSlugs)` refers to an **undefined identifier**. The ReferenceError is caught, shows `message.error("includeStatusSlugs is not defined")`, and the status list never fills.

##### 5.2 Libraries
- **antd (JSX):** Form.Item 11, Input 5, Select 6, Select.Option 73, Row 6, Col 10.
- Imported but unused: Button, Modal, Radio, DatePicker, TimePicker, InputNumber, Upload, Space.
- Static `message`. axios. react-redux.

##### 5.3 API calls
| Line | Method / endpoint | Notes |
|---|---|---|
| L51 | GET `/api/status` | Filters out `excludedStatusSlugs` (L19-38) when `currentUser.userType === "employee"` (no optional chaining). Then it crashes on `includeStatusSlugs`. |
| L75 | GET `/api/clients` | Sets `clients`. Toast `Clients List Refreshed`. On error, `message.error(err)` with the error object. |

`excludedStatusSlugs` (verbatim): `selected`, `rejected`, `abscond`, `offer-released`, `joined-organisation`, `assessment-link-shared`, `assessment-completed`, `assessment-not-cleared`, `assessment-not-completed`, `assessment-status-pending`, `assessment-cleared`, `document-requested`, `document-shared`, `offer-pending`, `salary-discussion-pending`, `onboarding-processing`, `onboarding-completed`, `employee-code-pending`.

##### 5.4 Actions
None (field fragment only).

##### 5.5 Fields
These are contributed to whatever parent `Form` renders this fragment. Conditions use the state `selectedTaskStatus`.

| Condition | Label (verbatim) | name | Bound? | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| always | `Status ` (trailing space) | `taskStatus` | **No** (Form.Item wraps Select + `<p>` + the conditional Rows) | `Select placeholder="Select a Task Status" showSearch`, bogus `name` prop. Options from `/api/status`: value `slug`, label `name`, `key={index}`. L118-140 | none (rules commented L119-124) | select | The Select's children include the stray text `onChange=` and the expression `{handleStatusChange}` (L132, a JSX typo), which rc-select filters out. `onChange` prop is never called. Debug `Selected Select.Option: {selectedTaskStatus}`. Nested `Form.Item`s sit inside a named `Form.Item`. |
| `followup` / `2nd-followup` / `3rd-and-final-followup` | `FOLLOWUP DATE` | `statusFollowUpDate` | Yes | `Input` L146-148 | none | date | **Date typed as free text in an `Input`.** No format or parse. |
| same | `2ND FOLLOWUP DATE` | `statusecondFollowUpDate` (sic) | Yes | `Input` L151-153 | none | date | Free-text date. Field name typo (`statusecond…`) must be kept for data compatibility. |
| same | `FINAL FOLLOWUP DATE` | `statusLastFollowUpDate` | Yes | `Input` L156-158 | none | date | Free-text date. |
| `expectedhighpackage` | `CURRENT CTC` | `currentCtc` | Yes | `Select defaultValue="nil" placeholder="Select a Source" showSearch` with a static list (below) L172-217 | none | select | `defaultValue` on a form-controlled field is ignored (antd warns). Placeholder is copy-paste (`Select a Source`). It is an amount, stored as a bucket string. |
| `expectedhighpackage` | `EXPECTED CTC` | `expectedCtc` | Yes | Same static list L221-266 | none | select | Same as above. |
| `nocurrentopening` | `EXPECTED CTC` | `expectedCtc` | Yes | `Select defaultValue="nil"` with a **short** list: `nil`→`Select One`, `fresher`→` FRESHER`, `1`→` 1 LAKH`, `2`→`2 LAKHS` L274-288 | none | select | Same name as above, but a truncated option list. Its state setter is `setSelectedNoOpeningInLocation`. |
| `agelimitexceeded` | `Age Limit Excedeed` (sic) | `agelimitexceeded` | Yes | `Input` L298-302 | none | free text | Meaning is unclear (an age number or a remark?), so confirm with the owner. No cap. Row has `className={{paddingTop:"50px"}}` (an object passed as className). |
| `joined-organisation` (excluded for employees) | `Joined Organisation` | `joinedOrganisation` | Yes | `Input` L313-317 | none | free text | No cap. Same className-object bug (L311). |
| `joined-organisation` | `Select Client ` (trailing space) | `scheduledForDiffCompany` | **No** (Select + `<p>`) | `Select placeholder="Select a Company"` with a bogus `required`. Options from `/api/clients`: **value `clientName`** (not the id), label `clientName`. L322-342 | none (rules commented) | select | Stores the client **name**. Debug `<p>`. |
| `scheduled-for-different-company` | `Select Company ` (trailing space) | `scheduledForDiffCompany` | **No** (Select + `<p>`) | `Select placeholder="Select a client name"`, same options. L356-377 | none | select | Same as above. |

**CTC static option list** (identical for CURRENT CTC L181-213 and EXPECTED CTC L230-262). Format is `value` → label, verbatim:
- `nil` → `Select One`
- `fresher` → ` FRESHER`
- `1` → ` 1 LAKH`
- `2` → `2 LAKHS`, `3` → `3 LAKHS`, `4` → `4 LAKHS`, `5` → `5 LAKHS`
- `6` → `6 LAKHS ` (trailing space)
- `7` → `7 LAKHS`, `8` → `8 LAKHS`
- `9` through `30` → `<n> LAKHS ` (each with a trailing space)
- `thirtyLakhsPlus` → `30 LAKHS PLUS`

**Field instance count: 11** (9 unique names).

##### 5.6 Upgrade hazards
- No `"use client"`.
- `defaultValue` inside Form.Item at L180, L229, L282.
- `className` given an object at L296 and L311.
- Static `message` at L68, L78, L83.
- `currentUser.userType` without `?.` (L53).

##### 5.7 Quirks
- The component is dead and broken (`includeStatusSlugs`).
- If it is revived, decide what replaces the missing include list.
- Dates are free text.
- CTC buckets are strings.
- Client is stored by name.

---

#### 6. `EventForm.js` (432 lines)

##### 6.1 Identity
- **Purpose:** a modal that creates or updates a company event (name, description, details, date-time, client and department audiences, attachments).
- `"use client"`: yes.
- **Export:** named `export const EventForm` (L13).
- **Props:** `{showForm, setShowForm, eventRecord, reloadData}`.
- **Imported by:** `src/app/events/page.js:4`, rendered at `:220`. Pencil button does `seteventRecord(record)` (page L170). `Add event` (page L197) **does not clear `eventRecord`**, so after an edit, Add opens in update mode until Cancel reloads.
- Records come from GET `/api/events`, populated with `departments` → `name` and `clients` → `clientName`.
- **Dead:**
  - The commented Cloudinary helper and Dragger (L121-143, L281-303).
  - `files`/`setFiles` (L20) and `loading` (only used for the Loader).
  - Effectively the `form` instance as well (see the quirks).

##### 6.2 Libraries
- **antd:** Modal 1, Form 1, Form.Item 6, Input 2, TextArea 1 (deep import L6), Select 2, Option 2, Button 2, Row 2, Col 7, Upload.Dragger 1. Static `message`.
- **Native:** `<input type="datetime-local">` 1.
- Firebase helper. `Loader` from `./Loaders`.

##### 6.3 API calls
| Line | Method / endpoint | Mechanism | Body / notes |
|---|---|---|---|
| L37 | GET `/api/clients` | axios in `useEffect(..., [eventRecord])` L77-102 | Toast `Got All The Clients` on page mount **and every time the record changes**. |
| L57 | GET `/api/departments` | same effect | Toast `message.success(response.data.message)`. |
| L157 / L209 | Firebase upload | `uploadImagesAndReturnUrls(selectedFiles)` | |
| L171 | PUT `/api/events` | axios, header JSON | `{ _id: eventRecord._id, name: values.name, description: values.description, reason: values.reason, eventDate, clients: selectedClients, departments: selectedDepartment, files: fileUrls }` |
| L225 | POST `/api/events` | axios, header JSON | `{ name, description, reason, eventDate, clients: selectedClients, departments: selectedDepartment, files: fileUrls }` |

- On success: close, `message.success(response.data.message)` (`event Update Successfully` / `event created successfully`), then `reloadData()`.
- On error: `message.success(err)` (L185, L239).

##### 6.4 Actions
Create, edit, upload. Cancel = reload (L30, L420).

##### 6.5 Form & fields
- Form: `layout="vertical"`, `onFinish`, `initialValues={eventRecord}`, and **`name={form}`** (L276). The form *instance* is passed as the `name` prop instead of `form={form}`, so the instance is never connected.
- The Modal also receives a bogus `initialValues={eventRecord}` (L258).
- Modal title `Update  event` (two spaces) or `Create event`; width 800; `destroyOnClose`.

| Form | Label | name | Bound? | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| Event | (Dragger text `Click To Upload or Drag Your selectedFiles Here`) | (none) | n/a | `Upload.Dragger multiple listType='picture-card' beforeUpload={() => false}`, controlled `fileList` built from `selectedFiles`. Each entry is shown as `name: image-${index+1}.png`, `status:'done'`. L308-330 | none | file | No accept or size limit. Real file names are hidden. Existing `eventRecord.files` are not shown and are **overwritten** by the new upload list (`[]` if none), so editing wipes attachments. `selectedFiles` persists across opens. Placeholder text leaks a variable name (`selectedFiles`). |
| Event | `EventName` | `name` | Yes | `Input` L337-339 | none | free text | No cap, no required rule. |
| Event | `Description` | `description` | Yes | `Input` L342-344 | none | free text | No cap. |
| Event | (no label) | native `id/name="eventDate"` | n/a (state `eventDate`) | `<input type="datetime-local" className="datetime">`, `value={eventRecord? formatDate(eventRecord?.eventDate) : eventDate}` L347-355 | none | date (datetime) | No label. In edit mode the value is pinned to the record, so changes aren't shown. The payload sends state `eventDate`, which is `undefined` (dropped, date kept) **or a stale value left from a previous create**. Local `formatDate` (L112-117) uses `new Date()` local time and produces `NaN-NaN-NaNTNaN:NaN` when the date is missing (renders empty). |
| Event | `Event Details` | `reason` | Yes | `TextArea rows={16}` L362-367 | none | notes | No cap. |
| Event | `Clients` | `clients` | Yes (single child) | `Select mode='multiple' placeholder="Select Clients"`. Options from GET `/api/clients`: value `_id`, label `clientName`. L373-386 | none | select | The form value comes from `initialValues.clients`, which is an array of **populated objects** `{_id, clientName}`, not ids, so the tags render wrong. The payload uses **state** `selectedClients` (default `[]`), so an edit that doesn't touch this field **clears all clients**. |
| Event | `Departments` | `Departments` (capital D) | Yes | `Select mode='multiple' placeholder="Select Departments" maxTagCount={2} allowClear showSearch`. Options from `/api/departments`: value `_id`, label `name`. L391-411 | none | select | Not pre-filled (the record key is `departments`). Payload uses state `selectedDepartment` (default `[]`), so an untouched edit **clears all departments**. |

- **onFinish transform:** builds the payload from `values` (name, description, reason) plus state (`eventDate`, `selectedClients`, `selectedDepartment`, `selectedFiles` → URLs).
- `useEffect` calls `form.setFieldsValue({clients, department})` on the unconnected instance (L94-100). It has no effect and antd warns.
- **Field count: 7.**

##### 6.6 Upgrade hazards
- L6 deep antd import.
- L30 `window.location.reload`.
- L266 `destroyOnClose`.
- L276 `name={form}`.
- L258 Modal `initialValues`.
- Static `message` at L40, L44, L48, L60, L66, L69, L179, L185, L233, L239.
- Unused `next/navigation` import (L5).
- Native datetime parsing through `new Date(dateString)` (L114).
- Uncontrolled→controlled warning on the date input.

##### 6.7 Quirks
- An edit wipes files, and also clients and departments unless they are re-selected.
- The date can't be visibly changed in edit mode.
- Toasts fire on every record change.
- Stale record on Add.
- Cancel reloads the page.

---

#### 7. `EventFormAdmin.js` (297 lines)

##### 7.1 Identity
- **Purpose:** misnamed. It is a copy of an admin "Add Task" modal that assigns a task with attachments. It has **nothing to do with events**.
- `"use client"`: yes.
- **Export:** `export default function EventFormAdmin` (L13).
- **Props:** `{ showAdminTaskForm, setAdminShowTaskForm, reloadData }`.
- **Imported by:** **none. DEAD CODE.**
- Unused items:
  - State: `selectedAssignedBy`, `clients`, `selectedClient`, `interviewDate`, `formItems`, `selectedInterviewStatus`, `interviewStatus`, `name`, `email`, `phone`, `selectedSource`.
  - Variables: `FormItem`, `form`, `isAdmin`, `TextArea`.
  - `handleReset`, which references the undefined `formRef` (ReferenceError if called; L127), and `handleRemove`.
  - `moment` import (L5).
  - The commented "Task Status" field (L227-243).

##### 7.2 Libraries
- **antd:** Modal 1, Form 1, Form.Item 2, Select 1, Option 1, Button 2, Row 4, Col 4.
- Imported but unused: Input, Radio, DatePicker, TimePicker, InputNumber, Upload, Space.
- **Native:** `<input type="file" multiple>` 1.
- moment (unused). Static `message`.

##### 7.3 API calls
| Line | Method / endpoint | Notes |
|---|---|---|
| L54 | GET `/api/users/allusers` | `useEffect([])`. Toast `Users List Refreshed`. |
| L110 | POST `https://api.cloudinary.com/v1_1/dwhhx2vhc/raw/upload` | Sends `FormData {file, upload_preset: 'test-cloudinary-uploads'}` once per file, in sequence. Errors are only `console.error`ed, which gives a silently partial URL list. **The cloud name and unsigned preset are hard-coded.** |
| L152 | POST `/api/tasks` | header JSON, body `{ assignedTo: selectedAssignedTo, createdBy: currentUser?._id, assignedBy: currentUser?._id, files: fileUrls }`. On error, `message.success(err)`. |

##### 7.4 Actions
Create task, plus upload. Cancel = reload (L182).

##### 7.5 Form & fields
Form `onFinish`, `layout="vertical"`. Modal title `Add Task`, width 1200, `footer={null}`, no destroyOnClose.

| Form | Label | name | Bound? | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| Add Task (admin) | (none) | (native) | n/a | `<input type="file" multiple onChange={(e) => setFiles([...e.target.files])}/>` L219 | none | file | No accept or size limit. Unsigned Cloudinary upload. |
| Add Task (admin) | `assignedTo` | **none** (Select has a bogus `name="assignedTo"`) | No | `Select placeholder="Select a Assign To"` with a bogus `required`. Options from users: value `_id`, label `email`. L248-266 | `rules={[{ required: true, message: "Please select an task assigned to member!" }]}` **ineffective** (no name) | select | The label is the raw key `assignedTo`. |

- Buttons:
  - `Submit`: `type="primary"`, `style={{margin: "50px", color :"white", background:"#213555" }}`.
  - `Cancel`: `type="primary"`, `style={{backgroundColor:"#ff7875"}}`.
- **Field count: 2.**

##### 7.6 Upgrade hazards
- moment import (L5).
- L182 reload.
- Static `message` at L56, L59, L160, L166.
- `formRef` undefined (L127).

##### 7.7 Quirks
Dead. Do not port. Flag it for deletion with the owner.

---

#### 8. `NoticeForm.js` (406 lines)

##### 8.1 Identity
- **Purpose:** a modal that creates or updates a notice (name, description, details, department and client audiences, attachments). The dashboard displays notices as "openings".
- `"use client"`: yes.
- **Export:** named `export const NoticeForm` (L13).
- **Props:** `{showForm, setShowForm, noticeRecord, reloadData}`.
- **Imported by:** `src/app/notices/page.js:4`, rendered at `:211`. Pencil button calls `setNoticeRecord(record)` (page L163). `Add Notice` does **not** clear the record.
- Records come from GET `/api/notices`, populated with `departments` (full doc) and `clients` (`clientName clientIndustry`).
- **Dead:**
  - `noticeDate` state and handler (L19, L95-99) and the commented datetime input (L331-340).
  - `files` state (L20; set from the record at L89 but never used on submit).
  - The commented Cloudinary code.
- `selectedClients` is initialised to `noticeRecord?.email` (L15), which is meaningless.

##### 8.2 Libraries
- **antd:** Modal 1, Form 1, Form.Item 6, Input 2, TextArea 1 (deep import L6), Select 2, Option 2, Button 2, Row 2, Col 6, Upload.Dragger 1. Static `message`.
- `Loader` from `./Loader` (not `./Loaders`). Firebase helper.

##### 8.3 API calls
| Line | Method / endpoint | Notes |
|---|---|---|
| L35 | GET `/api/clients` | Runs in `useEffect([noticeRecord])` L76-93. Toast `Got All The Clients` on mount and on every record change. |
| L56 | GET `/api/departments` | Same effect. Toast with the server message. |
| L141 / L193 | Firebase upload | `selectedFiles` |
| L156 | PUT `/api/notices` | header JSON, body `{ _id: noticeRecord._id, name, description, reason, clients: selectedClients, departments: selectedDepartment, files: fileUrls }` |
| L207 | POST `/api/notices` | header JSON, body `{ name, description, reason, clients: selectedClients, departments: selectedDepartment, files: fileUrls }` |

- On success: close, `message.success(response.data.message)` (`Notice Update Successfully` / `Notice created successfully`), then `reloadData()`.
- On error: `message.success(err)` (L170, L221).

##### 8.4 Actions
Create, edit, upload. Cancel = reload (L28, L394).

##### 8.5 Form & fields
- Form `layout="vertical" initialValues={noticeRecord}`.
- Modal title `Update  notice` (two spaces) or `Create notice`; width 800; `destroyOnClose`.
- `useEffect` sets state from the record: `setnoticeDate(noticeRecord.eventDate)`, `setSelectedClients(noticeRecord.clients)`, `setSelectedDepartment(noticeRecord.departments)`, `setFiles(noticeRecord.files)`. It uses the comma operator (L85, L88).

| Form | Label | name | Bound? | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| Notice | (Dragger text `Click To Upload or Drag Your selectedFiles Here`) | (none) | n/a | `Upload.Dragger multiple listType='picture-card' beforeUpload={() => false}`, controlled `fileList` from `selectedFiles` (displayed as `image-N.png`). L293-315 | none | file | No accept or size limit. Edit **overwrites existing files** with the new list (`[]` if none). `selectedFiles` persists across opens. |
| Notice | `notice Name` (lower-case n) | `name` | Yes | `Input` L322-324 | none | free text | No cap, not required. |
| Notice | `Description` | `description` | Yes | `Input` L327-329 | none | free text | No cap. |
| Notice | `Notice Details` | `reason` | Yes | `TextArea rows={16}` L342-347 | none | notes | No cap. |
| Notice | `Departments` | `departments` | Yes | `Select mode='multiple' placeholder="Select a Department"`. Options from `/api/departments`: value `_id`, label `name`. L352-368 | none | select | Form value pre-filled with **populated department objects**, so the tags render wrong. Payload uses state (pre-set from the record's populated objects; Mongoose casts `{_id}` back to an ObjectId). |
| Notice | `Clients` | `clients` | Yes | `Select mode='multiple' placeholder="Select Clients"`. Options from `/api/clients`: value `_id`, label `clientName`. L372-386 | none | select | Same as Departments (populated objects). |

- **Field count: 6.**
- Model note: `src/models/Notice.js` declares `departments` and `clients` **twice** (first as a String array, then as an ObjectId ref array). The later declaration wins.

##### 8.6 Upgrade hazards
- L6 deep antd import.
- L28 reload.
- L251 `destroyOnClose`.
- Static `message` at L38, L43, L47, L59, L65, L69, L164, L170, L215, L221.
- Unused `next/navigation` import.

##### 8.7 Quirks
- Edit wipes attachments.
- Select tags show populated objects.
- Stale record on Add.
- Repeated "Got All The Clients" toasts.
- Label casing `notice Name`.

---

#### 9. `NoticeFormAdmin.js` (285 lines)

##### 9.1 Identity
- **Purpose:** misnamed. It is a near-identical copy of `EventFormAdmin` (admin "Add Task" → POST `/api/tasks`).
- `"use client"`: yes.
- **Export:** `export default function NoticeFormAdmin` (L13).
- **Props:** `{ showAdminTaskForm, setAdminShowTaskForm, reloadData }`.
- **Imported by:** **none. DEAD CODE.**
- Same unused state and helpers as EventFormAdmin. `formRef` is undefined (L115). The `moment` import (L5) is unused.

##### 9.2 Libraries
Same as EventFormAdmin: Modal 1, Form 1, Form.Item 2, Select 1, Option 1, Button 2, Row 4, Col 4, native file input 1.

##### 9.3 API calls
| Line | Method / endpoint | Notes |
|---|---|---|
| L59 | GET `/api/users/allusers` | `.then/.catch` style. On error, `message.error(err)` with the error object. |
| L98 | POST `https://api.cloudinary.com/v1_1/dwhhx2vhc/raw/upload` | Preset `test-cloudinary-uploads`. |
| L140 | POST `/api/tasks` | Body `{ assignedTo, createdBy, assignedBy, files }`. |

##### 9.4 Actions
Create task. Cancel = reload (L170).

##### 9.5 Fields
- Native `<input type="file" multiple>` (L207). KIND: file. No validation.
- `assignedTo` Select (L236-254). Label `assignedTo`; no name on the Form.Item. Its `rules` (required, `Please select an task assigned to member!`) are **ineffective**. KIND: select.
- **Field count: 2.**

##### 9.6 Upgrade hazards and 9.7 Quirks
- moment (L5), reload (L170), static `message` (L62, L67, L148, L154).
- Dead. Do not port.

---

#### 10. `ShowEvent.js` (80 lines)

##### 10.1 Identity
- **Purpose:** a read-only dashboard widget that lists upcoming events as collapsible panels with attachment links.
- `"use client"`: **no** (relies on the client importer `src/app/page.js`, which is `"use client"`).
- **Export:** `export default ShowEvent`. It is imported under the name `ShowEvents`.
- **Props:** `{allEvents}`.
- **Imported by:** `src/app/page.js:5`, rendered at `:167`.
- **Dead:** imports `message`, `axios`, `useEffect`, `useState`, `SetLoading`; and `dispatch`.

##### 10.2 Libraries
- **antd:** Button 1, Collapse 1 (rendered once **per event**), Collapse.Panel 1, Divider 3, Avatar 1, Avatar.Group 1.
- `next/link` 1. `Loader` from `./Loader`.

##### 10.3 API calls
None (data comes in through props).

##### 10.4 Actions
None (view only). There is an admin-only link button.

##### 10.5 Forms
None.

UI strings (verbatim):
- Heading `Upcoming  Events ` (two spaces, trailing space), shown only when `allEvents?.length >0`.
- Panel header `{event.name}`.
- Dividers `Details :-` → `{event.reason}`, `Description :-` → `{event.description}`, `Attachments :-` (only when `files.length > 0`).
- Each file renders as an `<a href={file} target="_blank" rel="noopener noreferrer" download>` that wraps `Avatar.Group > <a …> > <Avatar src="/uploads/005-file.png"/>`.
- Admin button `View All Events`, which links to **`/notices`** (wrong target), with a bogus `Style={{fontColor:"white"}}` prop (L75).

##### 10.6 Upgrade hazards
- No `"use client"`.
- `Collapse.Panel` (L32) is deprecated in antd ≥5.6 (use `items`).
- `Divider orientation="left" orientationMargin="0"` (L36, L39, L44) is renamed or deprecated in newer antd.
- **Nested `<a>` inside `<a>`** (L47/L50). This is invalid HTML and causes a hydration error in React 18 and 19.
- Missing `key` on the mapped `<Collapse>` (L30) and the mapped `<a>` (L47).
- `Style` (capital S) is passed to the DOM (L75).

##### 10.7 Quirks
- **`/uploads/005-file.png` does not exist** in `public/uploads/`, so the avatar icon is broken.
- One Collapse per item, so accordion behaviour never applies across items.
- "View All Events" points to `/notices`.
- A redux `loading` Loader is rendered inside the widget.

---

#### 11. `ShowNotice.js` (93 lines)

##### 11.1 Identity
- **Purpose:** a read-only dashboard widget that lists notices (titled as openings), with collapsible panels and attachments.
- `"use client"`: **no** (relies on `src/app/page.js`).
- **Export:** `export default ShowNotice`.
- **Props:** `{allNotices}`.
- **Imported by:** `src/app/page.js:4`, rendered at `:161`.
- **Dead:** an empty `useEffect` (L20-23), `dispatch`, and the imports `message`, `axios`, `useState`, `SetLoading`.

##### 11.2 Libraries
- **antd:** Button 1, Collapse 1 (per item), Collapse.Panel 1, Divider 3, Avatar 1, Avatar.Group 1.
- `next/link`. `Loader` from `./Loader`.
- Tailwind wrappers written with **`class=`** (L27-29): `min-h-60 flex flex-col bg-white border shadow-sm rounded-xl mb-3` / `flex flex-auto flex-row  items-center p-4 md:p-5 mb-3` / `flex justify-center mb-3`.

##### 11.3 API calls, 11.4 Actions, 11.5 Forms
None, view only, none.

UI strings (verbatim):
- Heading ` LATEST OPENINGS LIST ` (leading and trailing spaces), shown when `allNotices?.length>0`.
- Dividers `Details :-` (`{notice.reason}`), `Description :-` (`{notice.description}`), `Attachments :-`.
- Admin button `View All Notices`, linking to `/notices`.

##### 11.6 Upgrade hazards
- `class=` instead of `className` (L27-29), which React warns about.
- `Collapse.Panel` (L40).
- Divider `orientation`/`orientationMargin` (L46, L49, L55).
- Nested `<a>` (L58/L61), causing a hydration error.
- Missing keys (L39, L58).
- No `"use client"`.

##### 11.7 Quirks
- Same broken icon `/uploads/005-file.png`.
- Notices are presented as job "openings".

---

#### 12. `LeaveRequestForm.js` (250 lines)

##### 12.1 Identity
- **Purpose:** a modal that creates or updates a leave request. Admins (`employer`) also see an approval status and remarks.
- `"use client"`: **no** (it relies on the importer `src/app/leave-requests/page.js`).
- **Export:** `export default function LeaveRequestForm` (L9).
- **Props:** `{showForm, setShowForm, leaveRequestRecord, reloadData}`.
- **Imported by:** `src/app/leave-requests/page.js:4`, rendered at `:370`. Pencil buttons in both the admin and employee columns set the record (page L204-205, L324-325). `Add Leave Request` does **not** clear the record.
- **Dead:**
  - `getAntdFormInputRules` import (L3, **never used**), plus the unused imports `Divider` and `Switch`.
  - `date` state and `handleDateInterviewChange` (L11, L104-107).
  - `allUsers`, which is fetched but never rendered. `selectedUser` is only set from the record.
  - The commented `handleUserSelect`.

##### 12.2 Libraries
- **antd:** Modal 1, Form 1 (`form={form}` bound), Form.Item 4, Input 1, TextArea 1 (`Input.TextArea`), Select 1, Option 3, Button 2, Row 3, Col 5. Static `message`.
- **Native:** `<input type="datetime-local">` 2.
- axios. react-redux.

##### 12.3 API calls
| Line | Method / endpoint | Notes |
|---|---|---|
| L30 | GET `/api/users/allusers` | Runs in `useEffect([leaveRequestRecord])` L45-57. Toast `Got All The Users` on mount and on every record change. The result is unused. |
| L67 | PUT `/api/leave-requests` | Body = antd `values` (`reason`, plus `approvalStatus` and `approvalRemarks` when admin) + `_id: leaveRequestRecord._id` + **`approvedBy: currentUser._id`** + `startDate: selectedStartDate` + `endDate: selectedEndDate`. No try/catch and no loader. |
| L87 | POST `/api/leave-requests` | Body = `values` + `requestedBy: currentUser._id` + `approvedBy: selectedUser` (**always `undefined` on create**, since no field sets it) + `startDate` + `endDate`. |

- On success: **`message.success(response.message)`** (L70, L89). axios responses have no `.message`, so the toast is **empty**. Then close and `reloadData()`.
- On error: `message.error(error.message)`.
- Server messages that are never shown: `Leave Request Updated Successfully` / `Leave Requests created successfully`.
- Model defaults (`src/models/LeaveRequest.js`): `approvalStatus: "inprocessing"`, `reason: "nil"`, `approvalRemarks: "nil"`, `startDate`/`endDate: null`.

##### 12.4 Actions
Create, edit, and approve or reject (admin, via the `approvalStatus` select). Cancel = reload (L24, L238).

##### 12.5 Form & fields
- Form `form={form} layout="vertical" initialValues={leaveRequestRecord}`.
- Modal uses **`visible={showForm}`** (L142), with the wrong comment `// The prop name should be "visible", not "open"`. Title `Update Leave Request` or `Create Leave Request`; width 1200; `footer={null}`; **no `destroyOnClose`**. As a result the Form mounts once and `initialValues` apply only on first open: a second record shows **stale reason, status and remarks**.

| Form | Label (verbatim) | name | Bound? | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|
| Leave request | none visible (bogus `label="Start Date"` attribute on the input); debug `Selected Date : {selectedStartDate}` | native `id/name="startDate"` | n/a (state) | `<input type="datetime-local" className="datetime">` L164-173 | none | date (datetime) | Not required. No `min`. No end ≥ start check. Edit pre-fill is `leaveRequestRecord?.startDate.slice(0, 16)` (L52), which **throws a TypeError if `startDate` is null** and shows the **UTC** wall-clock time in a local input (timezone shift). The value is sent as a naive `YYYY-MM-DDTHH:mm` string, so the server parses it in server-local time. |
| Leave request | none visible (`label="End Date"` attribute); debug `Selected Date : {selectedEndDate}` | native `id/name="endDate"` | n/a | `<input type="datetime-local">` L181-189 | none | date (datetime) | Same as Start Date. |
| Leave request | `Reason` | `reason` | Yes | `Input` L199-202 | none | free text | No cap, not required. |
| Leave request (admin only) | `Approval Status ` (trailing space) | `approvalStatus` | Yes | `Select placeholder="Select a Approval Status"` with static options: `""` → `Select One`, `yes` → `Yes`, `no` → `No` (L208-213). Also has a bogus `value={leaveRequestRecord?.approvalStatus}` on the Form.Item (L205). | none (rule commented: `Please select a Interview Status`) | select | The option set (`""`/`yes`/`no`) doesn't match the server default `inprocessing`, so the existing status shows as a raw value. Rendered only when `isAdmin`. |
| Leave request (admin only) | `Approval Remarks` | `approvalRemarks` | Yes | `TextArea rows={3} placeholder="Input your Description Here" maxLength={10000}` L224-230 | `maxLength={10000}` (typing cap only) | notes | The only cap anywhere in these files. There is no server-side cap. |

- **Computed fields:** **none.** There is no leave-day count and no duration calculation.
- **Conditional fields:** `approvalStatus` and `approvalRemarks` render only for `isAdmin`.
- **onFinish transform:** mutates `values` in place (adds `_id`, `approvedBy`, `requestedBy`, `startDate`, `endDate`).
- **Field count: 5.**

##### 12.6 Upgrade hazards
- L142 `visible`: deprecated in antd 5 (prints a warning) and removed in antd 6. Use `open`.
- L24 `window.location.reload`.
- Static `message` at L33, L38, L41, L70, L75, L89, L94, L99.
- L3 import of a moment-based helper module.
- No `"use client"`.
- Invalid `label` attribute on `<input>` (L167, L183).
- Uncontrolled→controlled warnings on the date inputs.

##### 12.7 Quirks
- **Any update stamps `approvedBy = currentUser._id`, including when an employee edits their own request.** Employees can therefore set themselves as approver.
- On create, `approvedBy` is always `undefined`.
- Success toasts are empty.
- Stale form values across records (no destroyOnClose).
- Stale record on Add.
- A null `startDate` crashes the effect.
- No date validation.

---

#### Summary

##### Forms and field counts
| # | File | Form | Status | Fields |
|---|---|---|---|---|
| 1 | SalesTaskAddForm.js | Add Task (sales) | live | 6 |
| 2 | SalesTaskEditForm.js | Update Task (sales) | live | 6 |
| 3 | SalesStatusForm.js | Create/Update sales status | live | 2 |
| 4 | StatusForm.js | Create/Update status | live | 3 |
| 5 | StatusComponent.js | Form.Item fragment (no own Form) | **dead and broken** | 11 instances (9 names) |
| 6 | EventForm.js | Create/Update event | live | 7 |
| 7 | EventFormAdmin.js | "Add Task" (admin copy) | **dead** | 2 |
| 8 | NoticeForm.js | Create/Update notice | live | 6 |
| 9 | NoticeFormAdmin.js | "Add Task" (admin copy) | **dead** | 2 |
| 10 | LeaveRequestForm.js | Create/Update leave request | live | 5 |
| – | ShowEvent.js / ShowNotice.js | none (read-only widgets) | live | 0 |

- **10 form surfaces** (9 antd `<Form>` plus 1 Form.Item fragment).
- **50 field instances** in total.
- **35 live fields** (excluding StatusComponent, EventFormAdmin and NoticeFormAdmin).

KIND tally (all 50 field instances; the counts add up to 50):

| KIND | Count | Fields |
|---|---|---|
| select | 20 | SalesTaskAdd ×3, SalesTaskEdit ×3, Status ×1, StatusComponent ×6, Event ×2, EventFormAdmin ×1, Notice ×2, NoticeFormAdmin ×1, Leave approvalStatus ×1 |
| free text | 11 | SalesStatus name + description; Status name + description; StatusComponent agelimitexceeded + joinedOrganisation; Event name + description; Notice name + description; Leave reason |
| date | 8 | 5 native (SalesTaskAdd date, SalesTaskEdit date, Event eventDate (datetime), Leave startDate + endDate (datetime)) and 3 free-text `Input`s in StatusComponent (follow-up dates) |
| file | 6 | SalesTaskAdd, SalesTaskEdit, Event, Notice (Dragger); EventFormAdmin, NoticeFormAdmin (native file input) |
| notes | 5 | SalesTaskAdd remarks, SalesTaskEdit remarks, Event reason, Notice reason, Leave approvalRemarks |

No field in these files has KIND phone, pincode, pan, gstin, ifsc, aadhaar, account-number, upi, email, password, url, integer, year or percent. The CTC selects are amount buckets but are tagged `select`.

**Validation reality:** across all 50 fields there are only these validations:
- **One effective `required`:** SalesTaskEditForm `assignedTo`.
- **Three ineffective `required` rules:** SalesTaskAddForm, EventFormAdmin and NoticeFormAdmin `assignedTo` (the Form.Item has no name).
- **One length cap:** LeaveRequestForm `approvalRemarks` `maxLength={10000}`.
- `getAntdFormInputRules` is imported (LeaveRequestForm:3) but never used.
- **No input filters anywhere. No server-side validation** in the matching routes: they `create` / `findByIdAndUpdate` the raw `reqBody`.

##### Consolidated red flags (file:line)
**P0, functional**
1. SalesTaskEditForm.js:90 + `src/app/api/sales-tasks/route.js:54`: the PUT sends `id`, the server reads `_id`, so the edit never updates and the UI still shows success.
2. SalesTaskEditForm.js:95, EventForm.js:168, NoticeForm.js:153: every edit replaces `files` with the newly picked files (`[]` if none), which wipes existing attachments.
3. EventForm.js:166-167: edit sends `clients`/`departments` from state (default `[]`), which clears the audiences unless they are re-selected.
4. LeaveRequestForm.js:63: an update always sets `approvedBy = currentUser._id`, even for employees. LeaveRequestForm.js:83: `approvedBy` is always undefined on create.
5. LeaveRequestForm.js:52-53: `startDate.slice` / `endDate.slice` throws when the value is null.
6. StatusComponent.js:61: `includeStatusSlugs` is undefined (ReferenceError). The component is also never rendered.

**Validation and FFR**
7. No required rule and no cap on: SalesStatusForm.js:124 and :130; StatusForm.js:162 and :174; EventForm.js:337 and :342; NoticeForm.js:322 and :327; LeaveRequestForm.js:199. An empty status name makes `.replace` throw (SalesStatusForm.js:39/68, StatusForm.js:39/68).
8. No cap on any TextArea except Leave remarks: SalesTaskAddForm.js:275, SalesTaskEditForm.js:252, EventForm.js:363, NoticeForm.js:343.
9. Ineffective `required` (Form.Item without name): SalesTaskAddForm.js:238-245, EventFormAdmin.js:248-255, NoticeFormAdmin.js:236-243.
10. Unbound selects (Form.Item with name + a `<p>` sibling): SalesTaskAddForm.js:201 and :219; SalesTaskEditForm.js:177 and :194; StatusForm.js:182; StatusComponent.js:118, :322 and :356.
11. Dates typed as free text: StatusComponent.js:146, :151, :156.
12. Date handling: SalesTaskEditForm.js:246 (moment `formatYMD`, shows today when undefined); EventForm.js:112-117 and :352 (`new Date` local, NaN output); LeaveRequestForm.js:52-53 (UTC slice shown as local); no end ≥ start check (LeaveRequestForm.js:164-189). Native date and datetime inputs have no visible labels: SalesTaskAddForm.js:264, SalesTaskEditForm.js:240, EventForm.js:347, LeaveRequestForm.js:164 and :181.
13. Edit-mode date inputs pinned to the record value: SalesTaskEditForm.js:246, EventForm.js:352.
14. Uploads have no `accept` and no size limit: SalesTaskAddForm.js:177, SalesTaskEditForm.js:153, EventForm.js:308, NoticeForm.js:293, EventFormAdmin.js:219, NoticeFormAdmin.js:207. Firebase path `products/${file.name}` collides (`src/helpers/fileUploadHandling.js`). Cloudinary cloud name and unsigned preset are hard-coded: EventFormAdmin.js:30-31 and :110, NoticeFormAdmin.js:30-31 and :98.
15. The amount (CTC) is stored as bucket strings, and `defaultValue` inside Form.Item is ignored: StatusComponent.js:180, :229, :282.
16. Entity stored by name instead of id: StatusForm.js:188 (department name), StatusComponent.js:332 and :367 (client name).

**UX and state**
17. The stale record means Add opens in edit mode, with Cancel's full page reload as the only reset. This affects the sales-status, status, events, notices and leave-requests pages (pages do not clear the record). Reload calls: SalesTaskAddForm.js:31, SalesTaskEditForm.js:31, SalesStatusForm.js:23, StatusForm.js:23, EventForm.js:30, EventFormAdmin.js:182, NoticeForm.js:28, NoticeFormAdmin.js:170, LeaveRequestForm.js:24.
18. Errors shown as success toasts carrying an Error object: SalesTaskAddForm.js:140, SalesTaskEditForm.js:109, EventForm.js:185 and :239, NoticeForm.js:170 and :221, EventFormAdmin.js:166, NoticeFormAdmin.js:154. Empty success toasts: LeaveRequestForm.js:70 and :89. No error toast at all: SalesStatusForm.js:53-58 and :83-90, StatusForm.js:53-58 and :83-90.
19. Noise toasts on load or record change: SalesTaskAddForm.js:42, SalesTaskEditForm.js:42, StatusForm.js:110, EventForm.js:40 and :60, NoticeForm.js:38 and :59, LeaveRequestForm.js:33, StatusComponent.js:78.
20. Debug text visible in the UI: SalesTaskAddForm.js:212 and :231; SalesTaskEditForm.js:187 and :205; StatusForm.js:196; StatusComponent.js:141, :339, :374; LeaveRequestForm.js:174 and :190.
21. EventForm.js:276 `name={form}` (instance never connected) and :95 `setFieldsValue` has no effect. EventForm.js:391 `name="Departments"` doesn't match the record key `departments`.
22. LeaveRequestForm.js:142-148 has no destroyOnClose and uses `initialValues`, so form values are stale across records.
23. ShowEvent.js:75: "View All Events" links to `/notices`. ShowEvent.js:52 and ShowNotice.js:63 use `/uploads/005-file.png`, which is missing from `public/uploads`.

##### Upgrade hazards (consolidated)
- **mongoose in client bundle:** SalesTaskAddForm.js:9, SalesTaskEditForm.js:9.
- **antd deep import `antd/es/input/TextArea`:** SalesTaskAddForm.js:6, SalesTaskEditForm.js:6, EventForm.js:6, NoticeForm.js:6.
- **moment:** EventFormAdmin.js:5, NoticeFormAdmin.js:5 (unused); SalesTaskEditForm.js:10/:246 (via `formatYMD`); LeaveRequestForm.js:3 (helper module).
- **`visible`:** LeaveRequestForm.js:142.
- **`destroyOnClose`:** SalesTaskAddForm.js:165, SalesTaskEditForm.js:132, SalesStatusForm.js:106, StatusForm.js:144, EventForm.js:266, NoticeForm.js:251.
- **`Collapse.Panel`:** ShowEvent.js:32, ShowNotice.js:40.
- **Divider `orientation`/`orientationMargin`:** ShowEvent.js:36, :39, :44; ShowNotice.js:46, :49, :55.
- **Static `message`** (needs the antd React-19 patch or `App.useApp`; in the rebuild, a toast service): in all files except ShowEvent and ShowNotice.
- **Nested `<a>` (hydration error):** ShowEvent.js:47/50, ShowNotice.js:58/61.
- **Missing keys:** ShowEvent.js:30 and :47, ShowNotice.js:39 and :58.
- **Wrong attributes:** `class=` at ShowNotice.js:27-29; `Style=` at ShowEvent.js:75; `className={{…}}` at StatusComponent.js:296 and :311; `label` on `<input>` at LeaveRequestForm.js:167 and :183; Modal `initialValues` at EventForm.js:258.
- **No `"use client"` despite hooks:** StatusComponent.js, ShowEvent.js, ShowNotice.js, LeaveRequestForm.js.
- **Undefined identifiers:** `formRef` at EventFormAdmin.js:127 and NoticeFormAdmin.js:115; `setSelectedSalesStatus`/`setSelectedClient` at SalesTaskEditForm.js:71-72; `includeStatusSlugs` at StatusComponent.js:61.
- **Not used in these files:** `next/router`, `useSearchParams`, `findDOMNode`, `defaultProps`, string refs, `localStorage`, `dropdownClassName`, `Tabs.TabPane`, `bodyStyle`. `next/navigation` `useRouter`/`useParams` are imported but unused (harmless).

##### API endpoints touched
| Method | Endpoint | Files |
|---|---|---|
| GET | `/api/users/allusers` | SalesTaskAddForm:39, SalesTaskEditForm:39, EventFormAdmin:54, NoticeFormAdmin:59, LeaveRequestForm:30 |
| GET | `/api/clients` | EventForm:37, NoticeForm:35, StatusComponent:75 |
| GET | `/api/departments` | StatusForm:107, EventForm:57, NoticeForm:56 |
| GET | `/api/status` | StatusComponent:51 |
| POST / PUT | `/api/sales-tasks` | SalesTaskAddForm:126 (POST), SalesTaskEditForm:100 (PUT) |
| POST / PUT | `/api/sales-tasks/status` | SalesStatusForm:73 (POST), :44 (PUT) |
| POST / PUT | `/api/status` | StatusForm:73 (POST), :44 (PUT) |
| POST / PUT | `/api/events` | EventForm:225 (POST), :171 (PUT) |
| POST / PUT | `/api/notices` | NoticeForm:207 (POST), :156 (PUT) |
| POST / PUT | `/api/leave-requests` | LeaveRequestForm:87 (POST), :67 (PUT) |
| POST | `/api/tasks` | EventFormAdmin:152, NoticeFormAdmin:140 (dead) |
| POST | `https://api.cloudinary.com/v1_1/dwhhx2vhc/raw/upload` | EventFormAdmin:110, NoticeFormAdmin:98 (dead) |
| — | Firebase Storage `products/<name>` | SalesTaskAddForm:114, SalesTaskEditForm:87, EventForm:157/:209, NoticeForm:141/:193 |

- All calls use axios. None use react-query or fetch.
- Delete actions for these entities live in the parent pages, not in these components.

##### antd component totals (JSX usages, comments excluded)
| Component | Count |
|---|---|
| Select.Option | 73 (StatusComponent only) |
| Col | 55 |
| Form.Item | 48 |
| Row | 27 |
| Select | 20 |
| Button | 20 |
| Option (destructured) | 16 |
| Input | 14 |
| Modal | 9 |
| Form | 9 |
| Divider | 6 |
| TextArea | 5 |
| Upload.Dragger | 4 |
| Collapse | 2 |
| Collapse.Panel | 2 |
| Avatar | 2 |
| Avatar.Group | 2 |

- Static `message`: 54 call sites.
- Native `<input>`: 7 (2× `date`, 3× `datetime-local`, 2× `file`).
- `next/link`: 2.
- Icons: **none** in these files (no `@ant-design/icons`, no remixicon classes; the `ri-*` pencil and delete buttons live in the parent pages).


---

## Appendix F. Components: payslips and payslip PDF (10 files)

_Source: per-file reader report, included verbatim (headings demoted two levels)._

### Payslip components inventory (compsPayslips)

Project root: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms` (read-only; nothing modified).
Stack today: Next `^14.0.2`, React `^18.2.0`, antd `^5.11.1`, html2canvas `^1.4.1`, jspdf `^2.5.1`, num-words `^1.2.3`, moment `^2.29.4`, axios `^1.5.0`, tailwindcss `3.3.3`. `node_modules` is not installed, so library behaviour below is from source reading, not from a run.

**Byte-level facts for the ICPR copy rule**
- Every file in scope uses **CRLF** line endings (PayslipForm 556/556 lines, PaySlipEditForm 514/514, PayslipRequestForm 303/303, PayslipViewForm 261/261, PayslipRequestViewForm 261/261, SalaryForm 27/27, Old_PayslipViewForm 303/303, Old_InvoiceFromatCompleted 278/278, ViewPayslip/page.js 427/427, style.css 2368/2368).
- `PayslipViewForm.js:222` and `PayslipRequestViewForm.js:222` contain a literal **TAB** after `Total Earnings` (`>Total Earnings\t</td>`). `Old_InvoiceFromatCompleted.js:232` has the same TAB after `Grand Total`.
- Non-ASCII: `₹` (U+20B9) appears 13 times in each live view (12 in the JSX plus 1 in a comment at line 60). `PayslipForm.js`, `PaySlipEditForm.js` and `PayslipRequestForm.js` each have curly quotes `“…”` in one comment (line 215 / 172 / 198).
- sha256: `PayslipViewForm.js` = `eabc6ad1d4fa01c5801b4d9ccb28be8728e9ba254aa0f435488241dc857ef72c`, `PayslipRequestViewForm.js` = `c4b86e467cf0ca1161ed6bb885e13d54281ba604543799ea6e7512f91dd62702`.

---

#### 0. Overview

| File | Lines | "use client" | Export | Props | Imported by | Status |
|---|---|---|---|---|---|---|
| `src/components/PayslipForm.js` | 556 | yes (L1) | named `PayslipForm` | `{payslipRecord, showForm, setShowForm, reloadData}` | `src/app/payslips/page.js:5` (rendered L221-226) | **LIVE** |
| `src/components/PaySlipEditForm.js` | 514 | yes | named `PaySlipEditForm` | same as above | nobody | **DEAD** |
| `src/components/PayslipRequestForm.js` | 303 | yes | default `PayslipRequestForm` | `{editRecord, showForm, setShowForm, reloadData}` | `src/app/payslip-requests/page.js:6` (rendered L450-455) | **LIVE** |
| `src/components/PayslipViewForm.js` | 261 | yes | default `PayslipViewForm` | `{showViewForm, setShowViewForm, viewRecord}`. The parent also passes `reloadData`, which is never used. | `src/app/payslips/page.js:6` (rendered L228-233) | **LIVE**: this is the payslip template |
| `src/components/PayslipRequestViewForm.js` | 261 | yes | default `PayslipRequestViewForm` | `{showViewForm, setShowViewForm, viewRecord}`. The parent also passes `isOwner`, which is never used. | `src/app/payslip-requests/page.js:8` (rendered L456-461) | **LIVE**: same template, fed from a request record |
| `src/components/SalaryForm.js` | 27 | yes | default `SalaryForm` | `{payslipRecord, showForm, setShowForm}` | nobody | **DEAD**, empty stub |
| `src/components/Old_PayslipViewForm.js` | 303 | **no** | default `PayslipViewForm` (same name as the live one) | `{showViewForm, setShowViewForm, record}` | nobody | **DEAD** |
| `src/components/Old_InvoiceFromatCompleted.js` | 278 | **no** | default `InternshipViewForm` (clashes with the real `InternshipViewForm.js`) | `{showViewForm, setShowViewForm, record}` | nobody | **DEAD**: a demo invoice |
| `src/components/ViewPayslip/page.js` | 427 | **no** | default `ViewIntershipLetter` (name is misspelt and misleading) | none | nobody | **DEAD**: a static demo invoice. It is not a route, because it sits under `src/components`. |
| `src/components/ViewPayslip/style.css` | 2368 | n/a | n/a | n/a | only `ViewPayslip/page.js:2` (which is itself dead) | **DEAD** |

How this was checked: `grep -rn` over `src` for every file and export name. The only hits are the four live imports listed above. `ViewPayslip` and `style.css` are not referenced anywhere else. Note that `src/components/ViewInternshipLetter/style.css` is a **different, trimmed copy**: 593 lines, with line 260 `url('../images/hotel/txt-img.png')` commented out. That copy *is* live, through `src/app/internships/page.js:6`.

**Adjacent finding outside my file list:** `src/components/ViewInternshipLetter/payslipTemplate.js` (535 lines) is a payslip-named template that is not imported anywhere. Its default export is again `ViewIntershipLetter`, and it imports `../../../public/assets/images/agency/logo.png` and `./style.css`. Whoever owns ViewInternshipLetter should inventory it.

---

#### 1. `src/components/PayslipForm.js` (LIVE): create/update payslip modal

##### 1.1 Purpose and wiring
- **Purpose:** an admin modal that creates a new payslip or updates an existing one for a selected user. It pre-fills the user's profile and salary fields, takes the deduction amounts by hand, and computes the totals on the client.
- `"use client"` at L1. Named export `PayslipForm` (L6). Props: `payslipRecord` (undefined means create mode), `showForm`, `setShowForm`, `reloadData`.
- **Parent:** `src/app/payslips/page.js`. The "Add Payslip" button (L196-205) calls `setShowForm(true)` **without clearing `payslipRecord`**. The pencil button (L159-164) calls `setPayslipRecord(record); setShowForm(true)`. `reloadData` is passed as `()=>GetAllPayslips()`.

##### 1.2 Libraries
- antd import (L3): `Modal, Form, Input, Button, message, Select, Row, Col, Divider, InputNumber`. **`InputNumber` is unused.**
- Live antd usage counts: `Modal` 1 · `Form` 1 (+ `Form.useForm` L13) · `Form.Item` 41 (40 fields + 1 button wrapper; a 42nd, "Branch", is commented out at L402-406) · `Input` 36 · `Select` 4 (`const { Option } = Select`, L7) · `Option` 12 static + 1 mapped · `Row` 3 · `Col` 39 · `Divider` 3 · `Button` 2 · `message.*` 6 calls (L39, 69, 74, 96, 101, 105).
- One native `<input type="month">` (L263).
- Other libraries: `axios` (L4). It does not use moment, jspdf, html2canvas, num-words or uuid. Icons: none.

##### 1.3 API calls
| # | Method | Endpoint | Line | Body | Mechanism | Success / error handling |
|---|---|---|---|---|---|---|
| 1 | GET | `/api/users/allusers` | L29 | none | axios inside `useEffect([payslipRecord])` (L26-52). Runs on mount and whenever `payslipRecord` changes. | `setAllUsers(response.data.data)`. Errors are only `console.log`'d (L35). The outer catch would call `message.error` but cannot be reached. |
| 2 | PUT | `/api/payslips` | L67 | antd `onFinish` values (see 1.5) plus `_id` (L59), `user` = selectedUser (L60), `payslipDateAndTime` = payslipDate (L61), `totalEarnings` (L62), `totalDeductions` (L63), `netEarnings` (L64) | axios, update branch when `payslipRecord` is truthy | `message.success(response.data.message)` (server sends `"Payslip Update Successfully"`), then `setShowForm(false)`, `reloadData()`. On error, `message.error(error.message)`. |
| 3 | POST | `/api/payslips` | L94 | same as PUT without `_id` (L88-92) | axios, create branch | `message.success(...)` (server sends `"payslip created successfully"`), close, reload. On error, `message.error`. |

There are no auth headers. The request relies on the cookie and middleware.

**What the server keeps.** `src/models/Payslip.js` holds only `user, payslipDateAndTime(Date), lossOfPay, lossOfPayDays, pf, esi, tds, otherDeductions, totalEarnings, totalDeductions, netEarnings, status`, all as String apart from the date. `Payslip.create(reqBody)` and `findByIdAndUpdate(reqBody._id, {...reqBody})` run under Mongoose strict mode. As a result, **`basicSalary`, `hra`, `conveyance`, `telephoneAllowance`, `otherAllowance`, `stipend` and all the profile fields are dropped silently.** Payslips created through this form therefore store no earnings breakdown (see section 4, quirks).

##### 1.4 Actions
Create (POST), update (PUT), and Cancel, which calls `window.location.reload()` (L22-24, L545). The modal's X calls `setShowForm(false)` (L202-204). This form has no delete, approve or print.

##### 1.5 FORM F1: "Create Payslip" / "Update Payslip" (Modal title L200: `{payslipRecord ? 'Update Payslip' : 'Create Payslip'}`)
- `<Form form layout="vertical" onValuesChange={handleFormChange} onFinish={handleSubmit} initialValues={{...payslipRecord, titles: payslipRecord?.user?.titles, …}}>` (L211-260). The initialValues map nested `payslipRecord.user.*` onto flat names at L225-257.
- **No `rules` on any Form.Item.** The only rule, on User, is commented out at L276.
- antd `onFinish` includes **disabled** fields. The POST/PUT body therefore carries every named field below, including PII such as aadhar, PAN and account number, even though the server throws them away.

| # | Label (verbatim) | Line | `name` | Input component | Editable? | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|---|
| 1 | `Date` (a `<p>`, not a Form.Item) | 262-272 | native `name="payslipDate"`, id `payslipDate`; the value lives in state `payslipDate`, not in the form | native `<input type="month" className="datetime" required>` | yes | native HTML `required`, which blocks submit through browser validation | date · month | In edit mode the value is seeded with `payslipDateAndTime.slice(0,16)` (`"YYYY-MM-DDTHH:mm"`, L45). That is invalid for `type=month`, so the box shows empty while the stale string is still submitted. Debug echo `Selected Date : {payslipDate}` is shown at L273. |
| 2 | `User` | 275-288 | Form.Item has **no name**. Select has `name="userId"` (inert); the value lives in state `selectedUser` | antd `Select placeholder="Select a User"`, `value={selectedUser}`, `onChange={handleUserSelect}`. Options are mapped from GET `/api/users/allusers` as `<Option key={_id}>{email}</Option>`, with **no `value` prop** (rc-select falls back to the key) | yes | none. The `required` prop on Select is inert and the rules are commented out | code · select (API: users) | A payslip can be submitted with no user. Every user is listed, active or not. Debug echo `Selected option: {selectedUser}` (an ObjectId) at L286. |
| 3 | `Title` | 293-302 | `titles` | `Select defaultValue="mr" disabled`. Options: `Select One`→`"null"`, ` Mr`→`mr`, ` Mrs`→`mrs`, ` Miss`→`miss`, ` Ms`→`ms`; the option text has a leading space | no | none | code · select | `defaultValue` is ignored inside a named Form.Item and antd warns about it. The sentinel is the string `"null"`. |
| 4 | `First Name` | 305-307 | `firstName` | `Input disabled` | no | none | name | no cap |
| 5 | `Last Name` | 311-313 | `lastName` | `Input disabled` | no | none | name | no cap |
| 6 | `Email` | 318-320 | `email` (the Form.Item also has a bogus `value={findUser?.email}`) | `Input disabled autoComplete="off"` | no | none | email | no cap |
| 7 | `Mobile` | 324-326 | `mobileNumber` | `Input disabled` | no | none | phone | no filter, no cap |
| 8 | `Alternate Mobile` | 330-332 | `altMobileNumber` | `Input disabled` | no | none | phone | no filter, no cap |
| 9 | `Location` | 335-337 | `location` | `Input disabled` | no | none | free text | The User model has no `location` field (it uses the `workLocation` ref), so this is always blank. |
| 10 | `Designation` | 341-348 | `role` | `Select defaultValue="employee" disabled`. Options: `Select One`→`"null"`, ` Owner`→`owner`, ` Manager`→`manager`, ` Employee`→`employee` | no | none | code · select | The label says Designation but the field binds `role`. `defaultValue` is ignored. |
| 11 | `Joined Date` | 352-354 | `joinedDate` | `Input disabled` (text) | no | none | date | Shows the raw ISO string, for example `2023-05-01T00:00:00.000Z`. |
| 12 | `Relieved Date ` (with a trailing space) | 357-359 | `relievedDate` | `Input disabled` | no | none | date | The User model stores this as a String. |
| 13 | `Relieved Reason` | 363-365 | `relievedReason` | `Input disabled` | no | none | free text | no cap |
| 14 | `Shift` | 368-375 | `shift` | `Select defaultValue="day" disabled`. Options: `Select One`→`"null"`, ` Day`→`day`, ` Night`→`night` | no | none | code · select | The payslip view shows `workingShift`, not `shift`. |
| — | Divider: `Bank And Professional Details :-` (h4) | 377 | — | `Divider orientation="left" orientationMargin="0"` | — | — | — | — |
| 15 | `Bank name` | 383-385 | `bankName` | `Input disabled` | no | none | name | no cap |
| 16 | `Acount Holder Name` (typo kept) | 388-390 | `accountHolderName` | `Input disabled` | no | none | name | no cap |
| 17 | `Account Number` | 393-395 | `accountNumber` | `Input disabled type="number"` | no | none | account-number | **RED: `type="number"` on an identifier.** Leading zeros can be lost and the wheel or arrow keys change the value. |
| 18 | `IFSC Code` | 398-400 | `ifscCode` | `Input disabled` | no | none | ifsc | no format check, no upper-casing |
| 19 | `ESI Number` | 408-410 | `esiNumber` | `Input disabled type="number"` | no | none | code | **RED: `type="number"` on an identifier.** |
| 20 | `PF Number` | 413-415 | `pfNumber` | `Input disabled type="number"` | no | none | code | **RED: `type="number"`.** PF numbers are alphanumeric (for example a `XX/XXX/…` format). A non-numeric value makes the browser render the box **empty**. |
| 21 | `AAdhar Number` (typo kept) | 418-420 | `aadhar` | `Input disabled type="number"` | no | none | aadhaar | **RED: `type="number"` on an identifier.** |
| 22 | `PAN Number` | 423-425 | `panNumber` | `Input disabled` | no | none | pan | no format check, no upper-casing |
| 23 | `ESI Percentage` | 428-430 | `esiPercentage` | `Input disabled type="number"` | no | none | percent | Not used in any calculation. |
| 24 | `PF Percentage` | 433-435 | `pfPercentage` | `Input disabled type="number"` | no | none | percent | Not used in any calculation. |
| 25 | `TDS Percentage` | 438-440 | `tdsPercentage` | `Input disabled type="number"` | no | none | percent | Not used in any calculation. |
| 26 | `LOP Per Day` | 443-445 | `lopPerDay` | `Input disabled type="number"` | no | none | amount | Not used in any calculation. |
| — | Divider: `Other Details :-` (h4) | 450 | — | `Divider orientation="left" orientationMargin="0"` | — | — | — | — |
| 27 | `Loss Of Pay Days` | 455-457 | `lossOfPayDays` | `Input type="number"` | **yes** | none | integer (half-days would need a decimal; owner decides) | **RED:** `type=number` accepts `1e5`, negatives and decimals; no min, max or cap. Stored as a String and never used in any formula. |
| 28 | `Basics` | 460-462 | `basicSalary` | `Input type="number" disabled` | no | none | amount | Included in total earnings. |
| 29 | `HRA` | 465-467 | `hra` | `Input type="number" disabled` | no | none | amount | **Displayed, but the formula reads `findUser?.user?.hra`, which is always undefined, so HRA is excluded from the total.** |
| 30 | `Conveyance` | 470-472 | `conveyance` | `Input type="number" disabled` | no | none | amount | — |
| 31 | `Telephone` | 475-477 | `telephoneAllowance` | `Input type="number" disabled` | no | none | amount | **The formula reads `findUser?.telephone`, but the User field is `telephoneAllowance`, so telephone is excluded from the total.** |
| 32 | `Other Allowance` | 480-482 | `otherAllowance` | `Input type="number" disabled` | no | none | amount | — |
| 33 | `Stipend` | 486-488 | `stipend` | `Input type="number" disabled` | no | none | amount | Included in the total but never printed on the payslip. |
| 34 | `Loss Of Pay` | 491-493 | `lossOfPay` | `Input type="number"` | **yes** | none | amount | **RED:** no strict numeral check (`1e5`, `-`, unbounded decimals), no cap. Entered by hand and not derived from LOP days × LOP per day. |
| 35 | `PF Calculation` | 496-498 | `pf` | `Input type="number"` | **yes** | none | amount | **RED:** same issues. Entered by hand; `pfPercentage` is ignored. |
| 36 | `ESI Calculation` | 501-503 | `esi` | `Input type="number"` | **yes** | none | amount | **RED:** same issues. |
| 37 | `TDS Calculation` | 507-509 | `tds` | `Input type="number"` | **yes** | none | amount | **RED:** same issues. |
| 38 | `Other Deductions ` (with a trailing space) | 513-515 | `otherDeductions` | `Input type="number"` | **yes** | none | amount | **RED:** same issues. |
| 39 | `Total Earnings` | 519-521 | **no name**; `value={totalEarnings}` (state) | `Input type="number" disabled` | no (computed) | — | amount | — |
| 40 | `Total Deductions` | 524-526 | **no name**; `value={totalDeductions}` | `Input type="number" disabled` | no (computed) | — | amount | Can show `NaN`. |
| 41 | `Net Earnings` | 529-531 | **no name**; `value={netEarnings}` | `Input type="number" disabled` | no (computed) | — | amount | Can show `NaN`. |
| — | Buttons | 541-548 | — | `Button htmlType="submit" style={{margin:"50px"}}` with text `Submit`; `Button type="primary" danger htmlType="button" onClick={()=>reloadPage()}` with text `Cancel` | — | — | — | Cancel does a full page reload. |

Totals: **41 fields** (1 native + 40 Form.Items); **8 editable** (#1, #2, #27, #34-38).

##### 1.6 Salary computation, exact business logic (must be preserved)

**Total earnings** come from an effect at L155-163, deps `[selectedUser]`:
```js
const totalEarningValue = (Number(findUser?.user?.hra) || 0) + (Number(findUser?.basicSalary) || 0) + (Number(findUser?.conveyance) || 0) + (Number(findUser?.telephone) || 0) + (Number(findUser?.otherAllowance) || 0) + (Number(findUser?.stipend) || 0);
setTotalEarnings(totalEarningValue);
```
- `findUser` is the user object picked from `/api/users/allusers` (set in `handleUserSelect`, L115-128). The User model fields are `basicSalary, hra, conveyance, telephoneAllowance, otherAllowance, stipend`, all String.
- **Effective formula today:** `TE = basicSalary + conveyance + otherAllowance + stipend`. HRA drops out because of the wrong `.user.` path, and telephone drops out because of the wrong key `telephone`. Each term uses `Number(x) || 0`.

**Total deductions** come from `handleFormChange` (the Form `onValuesChange`), L185:
```js
const totalDeductionsValue = + Number(allValues.lossOfPay)  + Number(allValues.esi) + Number(allValues.pf)+ Number(allValues.tds) + Number(allValues.otherDeductions);
```
- `TD = lossOfPay + esi + pf + tds + otherDeductions`. There is **no `|| 0` guard**: a field that was never touched (`undefined`) gives `NaN`; a field that was cleared (`""`) gives 0. The leading unary `+` has no effect.

**Net earnings**, L189: `const netEarningsValue = totalEarnings - totalDeductionsValue;` uses the `totalEarnings` **state** as of that render. It is recomputed only when a form value changes. Picking a different user does **not** recompute net, because `form.setFieldsValue` does not fire `onValuesChange`.

**On submit** (L62-64 and L90-92), the three state numbers are written into the body. `NaN` becomes JSON `null`. The server stores them as Strings, with no rounding and no formatting; JS float artefacts such as `0.30000000000000004` are possible.

**Not implemented:** an LOP formula (`lopPerDay` and `lossOfPayDays` are display or storage only), PF/ESI/TDS from percentages, and amount-in-words. `/api/payslips/CalculatePayslipTotal/route.js` exists but none of my files call it.

The commented-out earlier versions of the formula (L139-153, L166-183) are not executed.

**Edit-mode effect race (behaviour today):**
1. When `payslipRecord` changes, L46 sets `totalEarnings` from the record.
2. L44 also changes `selectedUser`.
3. That change re-runs the L155 effect while `findUser` is still undefined, or still holds a user picked earlier in this session.
4. The result is that **Total Earnings is reset to 0** (or to the stale user's total), and that value is what gets submitted. Total and net deductions keep their stored values until a deduction field is edited.

##### 1.7 PDF / print
None.

##### 1.8 Template copy
None (form copy only; see the table).

##### 1.9 Next 15/16 and React 19 upgrade hazards
- L201 `visible={showForm}`: deprecated in antd 5 in favour of `open`, removed in v6. The inline comment `// The prop name should be "visible", not "open"` is wrong.
- L3, L39, L69, L74, L96, L101, L105: static `message.*`. antd 5 warns that it cannot consume context; the recommended route is `App.useApp`.
- L294, L342, L369: `Select defaultValue` inside a named `Form.Item` triggers an antd warning and has no effect.
- L281: `<Option key>` without `value`, using the legacy children API.
- L278: Select `name` and `required` props have no effect. L318: Form.Item `value` prop has no effect.
- L210: Tailwind arbitrary `w-[1420px]` inside a 1200px Modal gives horizontal overflow. It still works in Tailwind v4.
- L23 and L545: `window.location.reload()`, which runs only in a handler, so it is SSR-safe.
- No next/router, useSearchParams, useParams, findDOMNode, defaultProps, string refs or moment.

##### 1.10 Quirks a faithful rebuild must know
1. The earnings formula drops HRA and telephone (L157). See 1.6.
2. In edit mode, Total Earnings is reset to 0 or a stale value (the effect race in 1.6).
3. Deductions are `NaN` until all five deduction boxes have been touched in create mode.
4. Net pay goes stale after re-picking the user.
5. **The parent never clears `payslipRecord`.** After one edit, "Add Payslip" (payslips/page.js:196-205) opens as "Update Payslip" and **PUTs over the previously edited record.**
6. The Modal has no `destroyOnClose` and the component never unmounts. `initialValues` apply only on the first mount, so opening a second record shows the first record's values (stale form store).
7. Cancel reloads the whole page; X only closes the modal.
8. Debug text is visible in the UI: `Selected Date : …` (L273) and `Selected option: …` (L286). This is UI copy, so under ICPR it is kept unless the owner says otherwise.
9. PII (aadhar, PAN, account number) is sent in the POST/PUT body and then discarded by the server.
10. A `type="month"` value `"YYYY-MM"` reaches the server as a Date at UTC midnight on the 1st. Display uses local time (`moment`), so a negative-UTC-offset client would see the previous month.
11. Unused state: `user`, `lopCalc`, `loading`, `earnigPerMonth` (L11, L17-19).

---

#### 2. `src/components/PaySlipEditForm.js` (DEAD): an edit-only fork of PayslipForm

- `"use client"`. Named export `PaySlipEditForm` (L6). Same props. **Not imported anywhere.**
- antd usage is the same as PayslipForm: Modal 1, Form 1, Form.Item 41, Input 36, Select 4, Option 12+1, Row 3, Col 39, Divider 3, Button 2, `message.*` 3 (L40, 69, 74). `InputNumber` is imported and unused.
- API: GET `/api/users/allusers` (L30) and PUT `/api/payslips` (L67) only, with the same body shape plus `_id`. There is no POST. `handleSubmit` dereferences `payslipRecord._id` at L59 **outside** the try, so if it were used for create it would throw an unhandled rejection.
- Differences from PayslipForm (full `diff` reviewed):
  - L222: the date input is `type="datetime-local"` (KIND date · datetime), not month. The `slice(0,16)` seeding is valid here.
  - L113-120: earnings effect deps are `[selectedUser, payslipRecord]`, and the formula uses `Number(findUser?.hra)`, so **HRA is included**. Telephone is still the wrong key. Effective `TE = hra + basicSalary + conveyance + otherAllowance + stipend`.
  - L142: identical deductions formula. L146: identical net formula.
  - L477, L482, L487: the totals Form.Items **have names** (`totalEarnings`, `totalDeductions`, `netEarnings`). The Form store value overrides the child's `value=` prop, so the boxes show the stored record values, not the live computation. On submit the state values are sent, so what is displayed and what is saved can differ.
  - Extra unused state `lopDays` (L19).
- Field table: identical to F1 (41 fields, same labels, names, KINDs and red flags at the same relative positions). Line numbers: Date L220-230, User L233-246, Title L251-260, First L263-265, Last L269-271, Email L276-278, Mobile L282-284, Alt L288-290, Location L293-295, Designation L299-306, Joined L310-312, Relieved L315-317, Reason L321-323, Shift L326-333, Bank L341-343, Holder L346-348, **Account No `type="number"` L351-353**, IFSC L356-358, **ESI No `type="number"` L366-368**, **PF No `type="number"` L371-373**, **Aadhar `type="number"` L376-378**, PAN L381-383, ESI% L386-388, PF% L391-393, TDS% L396-398, LOP/day L401-403, LOP days L412-415, Basics L418-420, HRA L423-425, Conveyance L428-430, Telephone L433-435, Other Allow. L438-440, Stipend L443-445, Loss Of Pay L449-451, PF L454-456, ESI L459-461, TDS L465-467, Other Ded. L471-473, Totals L477-489, Buttons L499-506.
- Hazards: `visible` (L158), static message, `defaultValue` in a Form.Item, `window.location.reload` (L24). These are the same as PayslipForm.
- **Recommendation for the rebuild:** do not port it. PayslipForm covers create and update. Ask the owner whether the HRA fix in this fork was intended for the live form. That is a spec decision; do not pick a side silently.

---

#### 3. `src/components/PayslipRequestForm.js` (LIVE): create/update a payslip request

##### 3.1 Purpose and wiring
- **Purpose:** an employee asks for a payslip for a month. An admin (`currentUser.userType === "employer"`, L27) can also assign an approver, attach an existing payslip and add remarks.
- `"use client"` (L1). Default export `PayslipRequestForm` (L13). Props: `{editRecord, showForm, setShowForm, reloadData}`.
- **Parent:** `src/app/payslip-requests/page.js`. "Add Request" (L425-432) calls `setShowForm(true)` **without clearing `editRecord`**. Edit calls `setEditRecord(record); setShowForm(true)` (L250-251, L393-394).

##### 3.2 Libraries
- antd import (L3): `Modal, Form, Input, Button, message, Select, Row, Col, Divider, Switch`. **`Divider` and `Switch` are unused.** `const { TextArea } = Input` (L20).
- Live counts: `Modal` 1 · `Form` 1 (+ `useForm`) · `Form.Item` 4 (3 fields + buttons; a "Status" item is commented out at L226-237) · `Select` 2 · mapped `Option` 2 · `TextArea` 1 · `Row` 3 · `Col` 4 · `Button` 2 · `message.*` 9 calls (L42, 47, 62, 67, 108, 113, 139, 144, 149).
- `react-redux` `useSelector((state) => state.users)` gives `currentUser` (L8, L21).
- Helpers: `getAntdFormInputRules` is imported and **unused** (L7). `getMonthYearFormat` (L9) uses moment with `"MMMM - YYYY"`. Both come from `src/helpers/dateAndTimeFormatting.js`, imported twice.
- `axios` (L10). Commented-out imports of `apicalls/*` at L4-6.

##### 3.3 API calls
| # | Method | Endpoint | Line | Body | Trigger | Handling |
|---|---|---|---|---|---|---|
| 1 | GET | `/api/users/allusers` | L39 | — | `useEffect([editRecord])` (L35-86): on mount and on every edit-record change | `setAllUsers(response.data.data)` and **`message.info("Users List Refreshed")`** each time. Error: `message.error(err)` is passed an Error object (L47). |
| 2 | GET | `/api/payslips` | L59 | — | same effect | `setAllPayslips(response.data.data)` and **`message.info(response.data.message)`**, which shows `"All payslips Fetched Successfully"`. Error: `message.error(err.message)`. |
| 3 | PUT | `/api/payslip-requests` | L105 | `values` (only `remarks`, for admins) + `_id` + `approvedBy: seletedUser` + `payslipPeriod: selectedMonth` + `payslip: selectedPayslip`. Also `status: "yes"` **only if** `seletedUser` is truthy (L92-99). | submit when `editRecord` is truthy | `message.success(response.data.message)` (`"Payslip Requests Updated Successfully"`), close, `reloadData()`. Error: `message.error(error.message)`. **Not wrapped in try.** |
| 4 | POST | `/api/payslip-requests` | L136 | `values` + `requestedBy: currentUser?._id` + `approvedBy` + `payslipPeriod` + `payslip` (L121-132; the `if` block is redundant) | create | `message.success(...)` (`"Payslip Requests Created Successfully"`), close, reload. |

Keys whose value is `undefined` are dropped by `JSON.stringify`, so the server applies its defaults (`src/models/PayslipRequest.js`): `status: "inprocessing"`, `remarks: "nil"`, `approvedBy: null`, `payslip: null`, `payslipPeriod: null`.

##### 3.4 Actions
Create request, update request (admin approval by picking an approver, which sets status `"yes"`), and Cancel (`window.location.reload()`, L29-31 and L292).

##### 3.5 FORM F3: "Create Request" / "Update Request" (title L184)
`<Form form layout="vertical" onFinish={handleSubmit} initialValues={editRecord}>` (L195-200). There are **no rules**.

| # | Label (verbatim) | Line | `name` | Input component | Shown to | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|---|---|
| 1 | `Payslip Month` (h4) | 206-217 | native `name="payslipMonth"`, `id="startDate"`, bogus attribute `label="Payslip Month"`; the value lives in state `selectedMonth` | native `<input type="month" className="datetime">` | everyone | **none** (not `required`) | date · month | A request can be submitted with no month. In edit mode it is seeded with `payslipPeriod.slice(0,16)` (L83), which is invalid for a month input, so the box shows blank and the stale value is resubmitted. Debug echo `Selected Date : {selectedMonth}` at L217. |
| 2 | `Approved By` | 240-253 | Form.Item has no name. Select has `name="user"` (inert); `value={selectedUser}` but `onChange` sets **`seletedUser`** (typo, a different state) | antd `Select placeholder="Select a User"`. Options from GET `/api/users/allusers`: `value=_id`, text `email` (L245-249) | admin only | none (`required` is inert) | code · select (API: users) | **Bug:** the displayed value and the submitted value are separate states. In edit mode with an existing approver the Select is controlled by `selectedUser`, so a new pick does not show. Debug echo `Selected option: {selectedUser}` at L251. |
| 3 | `Payslips` | 256-270 | no name. Select `name="payslip"` (inert), `value={selectedPayslip}`, `onChange` sets `selectedPayslip` | antd `Select placeholder="Select a Playslip"` (typo kept). Options from GET `/api/payslips`: `value=_id`, children `` ` ${allPayslip?.user?.email}-${getMonthYearFormat(allPayslip?.payslipDateAndTime)}` `` (note the **leading space**), plus an unused `label` prop `` `${allPayslip?.payslipDateAndTime} - ${allPayslip?.basics}` `` | admin only | none | code · select (API: payslips) | Lists every payslip of every user, with no filter by the requester. Debug echo `Selected option: {selectedPayslip}` at L268. |
| 4 | `Remarks` | 278-284 | `remarks` | antd `TextArea rows={3} placeholder="Input your Description Here" maxLength={10000}` | admin only | `maxLength` 10000 only | notes | No trim (correct for notes under ICPR). The server default is `"nil"`. |
| — | Buttons | 288-295 | — | `Submit` (`htmlType="submit"`, `style={{margin:"50px"}}`); `Cancel` (`type="primary" danger`, `onClick={reloadPage}`) | — | — | — | Cancel does a full reload. |

Totals: **4 fields**. A non-admin sees field 1 only.

##### 3.6 Hazards
- `visible` (L185).
- Static `message` (9 calls).
- `message.error(err)` with an Error object (L47).
- An unknown `label` attribute on the native input (L210). React passes it to the DOM.
- `useSelector` (Redux) must be replaced or kept.
- `window.location.reload` (L30).
- Unused state and handlers: `date`, `handleDateInterviewChange`, `allUsers`/`seletedUser` naming.

##### 3.7 Quirks
1. The `selectedUser`/`seletedUser` typo (above).
2. `status:"yes"` is set **only** on update, and only when an approver is picked in this session. Create never sets status, even for admins.
3. Info toasts fire on every page load, because the component is always mounted.
4. Non-admins still download every user and every payslip (data exposure; the options are only rendered for admins).
5. The `editRecord` is never cleared, which causes stale updates (same pattern as F1).
6. `initialValues={editRecord}` applies only on first mount, giving a stale form store.

---

#### 4. `src/components/PayslipViewForm.js` (LIVE): THE PAYSLIP TEMPLATE plus PDF and print

##### 4.1 Purpose and wiring
- **Purpose:** a read-only modal that renders a payslip as an invoice-style A4 document, with **Print** (`window.print`) and **Download** (html2canvas → jsPDF PNG) buttons.
- `"use client"` (L1). Default export `PayslipViewForm` (L10). Props `{showViewForm, setShowViewForm, viewRecord}`.
- `viewRecord` is a Payslip document from GET `/api/payslips`, with `user` populated as `firstName lastName email mobileNumber userCode designation{name} workLocation{name} workingShift panNumber pfNumber bankName accountNumber` (`src/app/api/payslips/route.js:15-22`).
- Parent: `src/app/payslips/page.js:228-233`. It opens through the external-link icon (L170-174), `setShowRecord(record); setShowViewForm(true)`.

##### 4.2 Libraries
- antd import (L3): `Modal, Badge, Descriptions, Button, Divider`. **Only `Modal` is used (1).** Badge, Descriptions, Button and Divider are unused.
- `@ant-design/icons` `DownloadOutlined` (L4) is **unused**. `@ant-design/icons` is also **not a direct dependency** in package.json; it comes in transitively through antd.
- `html2canvas` (L5) and `jspdf` (L6) are used in `downloadPDF`.
- `num-words`: `const numWords = require('num-words')` (L19) is **declared but never called**. The live payslip has **no amount-in-words**.
- Helpers (L8): `getMonthYearFormat` is used. `getDateMonthYearFormat` and `getDateFormat` are unused. Moment format: `"MMMM - YYYY"`.
- Static image import `import logo from "../../public/uploads/windzardtech.png"` (L7) is **unused**. The `<img>` uses the string path instead.
- `useRef` gives `pdfContentRef` (L18). `month` (L11-17, `new Date(...).toLocaleString("default",{month:"long",year:"numeric"})`) is computed and unused. `reloadPage` (L85-87) is unused.
- Remix Icon font classes (`ri-global-line`, `ri-smartphone-line`, `ri-mail-line`) come from the CDN `<link>` at `src/components/LayoutProvider.jsx:213` (`remixicon@3.2.0`).

##### 4.3 API calls
None. All data comes in through props.

##### 4.4 Actions
- **Print:** `<a href="javascript:window.print()" className="tm_invoice_btn tm_color1">` (L239-244).
- **Download PDF:** `<button id="tm_download_btn" className="tm_invoice_btn tm_color2" onClick={downloadPDF}>` (L245-250).
- **Close:** Modal `onCancel` calls `setShowViewForm(false)` (L95-97).

##### 4.5 Forms
None.

##### 4.6 PDF / print pipeline (exact)
`downloadPDF`, L66-83:
1. `const content = pdfContentRef.current;` The ref is on **`div.tm_container`** (L103). It wraps the whole invoice **and the `.tm_invoice_btns` button bar** (L238-251).
2. `const canvas = await html2canvas(content);` is called with **no options**, so html2canvas 1.4.1 defaults apply: `scale = window.devicePixelRatio`, `useCORS:false`, `allowTaint:false`, `backgroundColor:'#ffffff'`, `logging:true`.
   - The logo is same-origin (`/uploads/windzardtech.png`), so there is no CORS problem.
   - The output resolution depends on the device DPR.
3. `const imgData = canvas.toDataURL('image/png');` produces a PNG, which is lossless and makes large files.
4. `new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })` gives a 210 × 297 mm page.
5. `imgProps = pdf.getImageProperties(imgData)`, `pdfWidth = pdf.internal.pageSize.getWidth()` (210), `pdfHeight = (imgProps.height * pdfWidth) / imgProps.width`.
6. `pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);` places the image full-bleed at 0,0 with **no margins** (the visual margin comes from `.tm_container`'s `padding: 30px 15px`).
   - **One page only, no splitting.** If `pdfHeight > 297`, the overflow is clipped.
7. `pdf.save(`${getMonthYearFormat(viewRecord?.payslipDateAndTime)}`)` gives a filename like `January - 2024`, with **no `.pdf` extension**. Whether an extension gets added depends on the browser and OS.
   - If the date is missing, `moment(undefined)` gives **the current month**.
   - There is no try/catch and no loading state.

Commented-out alternatives (not executed):
- L21-38: `new jsPDF()`, JPEG at `10,10,190,250`, saved as `output.pdf`.
- L42-62: portrait mm a4, JPEG at `10,10,280,200`, saved as `payslip_₹{month}.pdf`.

**Print** (`window.print()`, L239):
- Prints the **entire page**: app shell, sidebar, antd modal mask and the modal.
- There is **no `@page` rule** and **no print isolation** of the payslip.
- Print-only rules come from `src/stylesheets/layout.css:2400-2700` (`@media print`):
  - `.tm_hide_print {display:none !important}` hides the button bar.
  - `-webkit-print-color-adjust: exact` is set on `.tm_gray_bg` (#f5f6fa), `.tm_primary_bg` (#111), `.tm_accent_bg` (#d82c2c), `.tm_white_color` and `.tm_ternary_color`.
  - `.tm_mobile_hide {display:block}`.
  - `.tm_invoice {padding:10px}`, footer 58% / 42%.

**Layout dependencies.** The payslip is styled entirely by the global `tm_*` invoice CSS in `src/stylesheets/layout.css`, imported in `src/app/layout.js:7`. None of it is antd styling, and it must be ported:
- `.tm_container`: `max-width:880px; padding:30px 15px; margin:auto; position:relative` (L1071).
- `.tm_invoice.tm_style1.tm_type1`: `padding:0px 50px 30px; overflow:hidden` (L1416). Its `.tm_invoice_head` is `height:110px` (L1422).
- `.tm_shape_bg`: `position:absolute; width:70%; height:100%; transform:skewX(35deg); right:-100px`, filled with accent `#d82c2c` (L1426, L943). This is the red slanted header block behind the company name.
- `.tm_invoice_seperator`: a skewed red bar, `width:57.5%; right:-60px` (L1451).
- `.tm_invoice_right`: `width:60%` (L1242).
- `.tm_width_2` = 16.67%, `_3` = 25%, `_4` = 33.33% (L864-878).
- `.tm_invoice_footer .tm_left_footer` 58% / `.tm_right_footer` 42% (L1197-1212).
- Typography (L422-430): body `font-family:"Inter",sans-serif; 14px; line-height:1.6em; color:#666`. `.tm_primary_color` #111, `.tm_ternary_color` #b5b5b5, `.tm_gray_bg` #f5f6fa, `.tm_primary_bg` #111, `.tm_semi_bold` 600, `.tm_bold` 700, `.tm_medium` 500, `.tm_f16` 16px, `.tm_f50` 50px (overridden inline to 25px).
- The Inter `@import` sits at `layout.css:103`, **after other rules**, so browsers are expected to ignore it. Separately, `next/font` Inter in `layout.js` is never applied. The actual rendered font may be a fallback sans-serif; verify in a browser and pin the font explicitly in the rebuild.

**Viewport-dependent output (so the PDF differs from device to device):**
- At **≤767px**, `.tm_mobile_hide {display:none}` (layout.css:2095) **hides the company name and the red header shape** on screen and in the PDF. They reappear in print.
- At **≥1000px**, `.tm_invoice_btns` is `position:absolute; left:100%` (layout.css:1892-1912). The buttons sit outside the 880px box, so they are clipped out of the canvas.
- At **≤999px** they are in normal flow (layout.css:2006-2025), so **the Print/Download buttons are captured into the PDF**.
- The capture width equals the rendered `.tm_container` width. Inside the antd Modal (`width={1200}`) that width is up to 880px; on narrower screens the Modal shrinks.

**Inline fixed sizes:**
- Logo `width={140}` (L109).
- Company name: inline `style={{color:'white', fontSize:'25px',lineHeight: '40px', fontWeight:'bold' }}` (L112).
- `paddingTop` of `'30px'` (L132), `'50px'` (L152) and **`'250px'`** before the footer note (L230).
- Footer icons: inline `color:"#d82c2c"`.

**Hidden DOM nodes:** none. The modal has `destroyOnClose={true}` (L100), so the template DOM exists only while the modal is open.

##### 4.7 TEMPLATE COPY LOCATION (verbatim; do not alter)

The template copy lives in `src/components/PayslipViewForm.js` **L103-251**: header L107-117, CIN/GSTIN/period L118-131, employee and account blocks L132-151, earnings/deductions table L152-203, totals L204-228, footer contact line L230-234, buttons L238-251. The source bytes are below, as JSX fragments.

| Line | Verbatim source fragment |
|---|---|
| 109 | `<div ><img src="/uploads/windzardtech.png"  width={140}  alt="Logo" /></div>` |
| 112 | `<div className="tm_f50 tm_text_uppercase tm_white_color"  style={{color:'white', fontSize:'25px',lineHeight: '40px', fontWeight:'bold' }}> WINDZARD TECHNOLOGIES PRIVATE LIMITED</div>` |
| 119 | `<div className="tm_card_note tm_ternary_color"> <span><b style={{color:'black'}}> CIN: U51909TN2019PTC133187</b></span> <br /> ` (trailing space before CRLF) |
| 120 | `<span> <b style={{color:'black'}}> GSTIN: 33AACCW5651JIZ7</b></span>` |
| 124 | `<p className="tm_invoice_number tm_m0"><b>PAYSLIP Period: </b>  <b> {getMonthYearFormat(viewRecord?.payslipDateAndTime) }</b></p>` |
| 134 | `<p className="tm_mb2"><b className="tm_primary_color">Employee Details:-</b></p>` |
| 136 | `<b className="tm_primary_color tm_medium"> <b>Employee ID: </b> </b>{ viewRecord?.user?.userCode } <br/>` |
| 137 | `<b className="tm_primary_color tm_medium"><b>Designation:</b></b> { viewRecord?.user?.designation?.name } <br/>` |
| 138 | `<b className="tm_primary_color tm_medium"><b>Location: </b></b> { viewRecord?.user?.workLocation?.name } <br/>` |
| 139 | `<b className="tm_primary_color tm_medium"><b>Shift: </b></b> { viewRecord?.user?.workingShift } </p>` |
| 143 | `<p className="tm_mb2"><b className="tm_primary_color">Account Details:-</b></p> ` |
| 145 | `<b className="tm_primary_color tm_medium"><b>Pan No:</b></b> { viewRecord?.user?.panNumber } <br/>` |
| 146 | `<b className="tm_primary_color tm_medium"><b>PF. No:</b></b> { viewRecord?.user?.pfNumber } <br/>` |
| 147 | `<b className="tm_primary_color tm_medium"><b>Bank Name: </b></b> { viewRecord?.user?.bankName } <br/>` |
| 148 | `<b className="tm_primary_color tm_medium"><b>Account No: </b></b> { viewRecord?.user?.accountNumber } </p>` |
| 158-161 | `>Earnings</th>`, `>Amount</th>`, `>Deductions</th>`, `>Amount</th>` (the last is `tm_text_right`) |
| 166-169 | `<td className="tm_width_4"> Basic <br /> </td>` · `₹{viewRecord?.basics}` · `<td className="tm_width_2">TDS for salaries</td>` · `₹{viewRecord?.tds}` |
| 172-175 | `<td className="tm_width_4"> HRA <br /> </td>` · `₹{viewRecord?.hra}` · `<td className="tm_width_2">Loss of Pay</td>` · `₹{viewRecord?.lossOfPay}` |
| 178-181 | `<td className="tm_width_4"> Conveyance <br /> </td>` · `₹{viewRecord?.conveyance}` · `<td className="tm_width_2">PF </td>` · `₹{viewRecord?.pf}` |
| 184-187 | `<td className="tm_width_4"> Telephone Bill<br /> </td>` · `₹{viewRecord?.telephone}` · `<td className="tm_width_2">ESI </td>` · **`₹2{viewRecord?.esi}`** |
| 190-191 | `<td className="tm_width_4"> Other Allowance <br /> </td>` · `₹{viewRecord?.otherAllowance}` (2-cell row) |
| 195-196 | `<td className="tm_width_4"> Other Deductions <br /> </td>` · `₹{viewRecord?.otherDeductions}` (2-cell row, in the *earnings* columns) |
| 213-214 | `<td className="tm_width_3 tm_primary_color tm_bold">Total Amount Paid</td>` · `₹{viewRecord?.totalEarnings}` (row `tm_gray_bg `) |
| 217-218 | `<td className="tm_width_3 tm_primary_color tm_bold">Total Deductions</td>` · `₹{viewRecord?.totalDeductions}` (row `tm_gray_bg `) |
| 222-223 | `<td className="tm_width_3 tm_border_top_0 tm_bold tm_f16 tm_white_color">Total Earnings<TAB></td>` · `₹{viewRecord?.netEarnings}` (row `tm_primary_bg`, black with white text) |
| 233 | `<p className="tm_m0"> <i class="ri-global-line" style={{color:"#d82c2c"}}></i> windzardtechnologies.com \|<i class="ri-smartphone-line"  style={{color:"#d82c2c"}}></i> +91 9150656757 \| <i class="ri-mail-line"  style={{color:"#d82c2c"}}></i> info@windzardtechnologies.com</p>` (the `\|` is a markdown escape; the source has a bare `|`) |
| 243 | `<span className="tm_btn_text">Print</span>` |
| 249 | `<span className="tm_btn_text">Download</span>` |

Also: empty `tm_left_footer` placeholders at L206-207 (`<p className="tm_m0"> <br /> <br /> </p>`) and an empty `<b className="tm_primary_color"> </b>` at L232. These keep vertical spacing and must be kept.

What the payslip does **not** contain: employee **name**, Stipend, LOP days, amount in words, signature, company address, an "Authorised Signatory" line, or a "computer generated" note.

##### 4.8 Next 15/16 and React 19 hazards
- **L239 `href="javascript:window.print()"`: React 19 blocks `javascript:` URLs**, replacing them with a URL that throws. **The Print button breaks on React 19.** Use an `onClick` that calls `window.print()`.
- L233: `class=` instead of `className` (3×). React warns and still renders.
- L142-149: `<p>` nested inside `<p>` (`<p className="tm_m0_md"><p className="tm_mb2">…</p><p>…</p></p>`). This is invalid DOM nesting. React 19 / Next 15 dev reports it, and it is a hydration error if ever server-rendered. Browsers auto-close the outer `<p>`, so the real DOM differs from the JSX; a rebuild must reproduce the *rendered* structure.
- L94 `visible` is deprecated (use `open`). L100 `destroyOnClose` is deprecated in later antd 5.x (`destroyOnHidden`). Both are moot without antd.
- L19 `require('num-words')` inside an ESM client component: works in webpack, unused, so drop it.
- L7 imports an image from `../../public/...` and never uses it.
- L11-17 `new Date(undefined).toLocaleString(...)` runs during SSR of the client component (the result is `"Invalid Date"`, unused). This is harmless but locale-dependent.
- html2canvas and jsPDF are statically imported in a `"use client"` module, so they are evaluated during SSR. That works today; the rebuild should `await import()` them inside the click handler (DOM-only, smaller bundle).
- moment is used through `getMonthYearFormat`. A replacement must produce exactly `MMMM - YYYY` with English month names (moment's default locale `en`), for example `January - 2024`.

##### 4.9 Quirks a faithful rebuild must know (business and copy decisions, so escalate rather than "fix")
1. **The ESI amount is rendered as `₹2` + value** (L187). For example, ESI `150` shows `₹2150`. This is almost certainly a bug, but under ICPR it is template copy. **Escalate to the owner.**
2. **Labels do not match the values:**
   - "Total Amount Paid" shows `totalEarnings`.
   - "Total Earnings" (the black row) shows `netEarnings`.
   - "Other Deductions" sits in the Earnings column.
3. **Earnings rows Basic, HRA, Conveyance and Telephone Bill render as bare `₹`** for any payslip created by the current form. The Payslip schema does not persist those fields. Also, `telephone` and `basics` are not names the form ever sends (it sends `telephoneAllowance` and `basicSalary`). Legacy DB documents may still hold them; verify against data.
4. The GSTIN string is `33AACCW5651JIZ7`, with the letter `I` where GSTIN structure normally has the digit `1` before `Z`. **Keep it byte-for-byte and flag it to the owner**; do not correct it.
5. A missing `payslipDateAndTime` makes the "PAYSLIP Period" and the filename show the **current** month.
6. Amounts are printed raw: no thousands separators, no decimals formatting, and float artefacts are possible.
7. The PDF depends on the viewport: below 768px the company name and red band are missing; below 1000px the buttons appear inside the PDF.
8. Print outputs the whole app page, not just the payslip.
9. The company-name text is white (inline) on the red skewed shape. If the shape is hidden (≤767px), the name is hidden with it, because both carry `tm_mobile_hide`.

---

#### 5. `src/components/PayslipRequestViewForm.js` (LIVE): the same template for a request

- **Identical to PayslipViewForm byte-for-byte except the lines below** (full `diff` reviewed). Everything in 4.2-4.9 applies.
  - L10 export name `PayslipRequestViewForm`.
  - Data source is `viewRecord.payslip.*` for amounts and period, and `viewRecord.requestedBy.*` for employee and account details.

| Line | Changed binding |
|---|---|
| 82 | `pdf.save(`${getMonthYearFormat(viewRecord?.payslip?.payslipDateAndTime)}`)` |
| 124 | `{getMonthYearFormat(viewRecord?.payslip?.payslipDateAndTime) }` |
| 136-139 | `viewRecord?.requestedBy?.userCode` / `.designation?.name` / `.workLocation?.name` / `.workingShift` |
| 145-148 | `viewRecord?.requestedBy?.panNumber` / `.pfNumber` / `.bankName` / `.accountNumber` |
| 167-196 | `viewRecord?.payslip?.basics`, `.tds`, `.hra`, `.lossOfPay`, `.conveyance`, `.pf`, `.telephone`, **`₹2{viewRecord?.payslip?.esi}`** (L187), `.otherAllowance`, `.otherDeductions` |
| 214, 218, 223 | `viewRecord?.payslip?.totalEarnings`, `.totalDeductions`, `.netEarnings` |

- Data comes from GET `/api/payslip-requests`. `requestedBy` is populated with `firstName lastName email mobileNumber userCode designation{name} workLocation{name} workingShift panNumber pfNumber bankName accountNumber`. `payslip` is fully populated, but its `user` is **not** populated (`src/app/api/payslip-requests/route.js:10-24`).
- Extra quirk: for a request with **no payslip attached** (`payslip: null`, which is the default), every amount renders as bare `₹`, ESI as `₹2`, and the period and filename fall back to the **current month**. Nothing prevents the view and download of such a request.
- The parent passes `isOwner={isAdmin}`, which is not used.
- Template copy location: `src/components/PayslipRequestViewForm.js` L103-251. The same verbatim strings as section 4.7 are at the same line numbers.
- **Rebuild recommendation:** a single `PayslipDocument` component with an adapter, `(payslip, employee)`. The two views differ only in data paths.

---

#### 6. `src/components/SalaryForm.js` (DEAD): an empty stub

- `"use client"`. Default `SalaryForm({payslipRecord, showForm, setShowForm})`.
- antd import: `Modal, Form, Input, Button, message, Select, Row, Col, Divider, InputNumber`. Only `Modal` is used (1), with `visible={showForm}` (L10, deprecated), `width={1200}`, `footer={null}`, title `{payslipRecord ? 'Update Payslip' : 'Create Payslip'}` (L9).
- The body is empty divs with `w-[1420px]`. No fields, no API calls, no actions. Not imported anywhere, so **do not port it.**

---

#### 7. `src/components/Old_PayslipViewForm.js` (DEAD): Bootstrap-styled payslip, superseded

- **No `"use client"`**, yet it uses `useRef` (L1, L16). If it were imported into a server component it would fail.
- Default export **`PayslipViewForm`**, the same name as the live file. Props `{showViewForm, setShowViewForm, record}` (prop `record`, not `viewRecord`). Not imported anywhere.
- antd import: `Modal, Badge, Descriptions, Button, Divider`. Used: `Modal` 1, `Button` 2. `DownloadOutlined` is unused.
- Libraries: html2canvas, jspdf, and **num-words, which is actually used here** (L274).
- Logo: `import logo from "../../public/assets/logo.png"` used as `<img src={logo}>` (L187-193, `width:"150px"`). In Next 13+ a static image import is an **object**, so `src` becomes `[object Object]` and the image is broken.
- Loads **Bootstrap 5.0.1 from a CDN** with a `<link>` inside the modal (L79-82). That leaks globally while mounted, and a React 19 `<link rel=stylesheet>` without `precedence` is not hoisted.
- **PDF** (L40-56):
  - `new jsPDF("landscape")` (mm, a4 default).
  - `html2canvas(pdfContent)` with no options.
  - `toDataURL("image/jpeg", 1.0)`.
  - `addImage(imgData, "JPEG", 10, 10, 280, 200)` at **fixed size, so the aspect ratio is distorted**.
  - `pdf.save(`payslip_${month}.pdf`)`, where `month = new Date(record.payslipDateAndTime).toLocaleString("default",{month:"long",year:"numeric"})` (L9-15).
- Computation:
  - L58 `const totalEarnings= record?.totalPaid- record?.netEarnings` and L59 `const totalDeductions=""` are both unused.
  - L274 **number-to-words**: `numWords(record?.netEarnings).toUpperCase()`. num-words 1.2.3 is not installed here so it could not be verified. The package converts a number to English words (Indian lakh/crore style); a missing `netEarnings` would throw inside `numWords`.
- Template copy (L84-287), quoted verbatim:
  - `Payslip` (L88)
  - `Payment slip for the month of {month} ` (L90)
  - `EMP Code` (L100), `EMP Name` (L107), `Designation` (L116), `Branch` (L124), `Department` (L133), `Shift` (L141), `ESI No` (L150), `PF No` (L157), `Bank` (L166), `Ac No.` (L173)
  - Table header `Earnings`/`Amount`/`Deductions`/`Amount` (L203-206)
  - Rows (earning label / deduction label, by line):

    | Line | Earnings label | Deductions label |
    |---|---|---|
    | 211/213 | `Basic` | `lossOfPayDays` |
    | 217/219 | `HRA` | `LOP` |
    | 223/225 | `Conveyance` | `lossOfPay` |
    | 230/232 | `Telephone` | `ESI` |
    | 237/239 | `otherAllowance` | `TDS Percetage` (typo) |
    | 244/246 | `Stipend` | `TDS Deducted` |
    | 255/257 | `Total Earning` | `Total Deductions` |

  - `Net Earnings : {record?.netEarnings}` (L267)
  - `In Words :  {…}` (L274, two spaces)
  - `For Business Name` (L281), `Authorised Signatory` (L282)
  - Buttons `Download` and `Cancel`, both with `className="ri-file-download-line "`. Cancel has an invalid inline style `color:"bg-red-600 !important"` (L294).
- Hazards: `visible` (L71). `window.location.reload` (L63).
- **Value for the rebuild:** this is the only place that shows **employee name, stipend, LOP days, amount-in-words and an "Authorised Signatory" block**. If the owner wants any of those on the new payslip, this file is the reference. Otherwise drop it.

---

#### 8. `src/components/Old_InvoiceFromatCompleted.js` (DEAD): Laralink demo invoice

- No `"use client"`. Default export **`InternshipViewForm`** (a name clash). Props `{showViewForm, setShowViewForm, record}`. Not imported anywhere.
- antd: `Modal` 1, with `visible` at L100. Unused: Badge, Descriptions, Button, Divider, DownloadOutlined. Uses html2canvas and jspdf. `numWords` is required (L17) and unused. `logo` from `../../public/assets/logo.png` (L6) is unused.
- **PDF** (L67-84): the same portrait/mm/a4 PNG width-fit pipeline as the live view. The ref is on **`.tm_invoice`** (L121), not the container, so the buttons are excluded. Saved as `payslip_${month}.pdf`.
- A watermark `<div className="watermark"><img src="/uploads/windzardtech.png"/></div>` (L124-126) is styled by `layout.css:2740` (`opacity 0.1`, `rotate(-45deg)`, centred). The logo `<img src="/uploads/windzardtech.png">` is at L131.
- Renders `<meta charSet>`, `<meta httpEquiv>`, `<meta name="viewport">`, `<meta name="author" content="Laralink">` and **`<title>Test</title>`** inside the modal body (L112-117). **React 19 hoists `<title>` and `<meta>` into `<head>`**, so opening this modal would retitle the tab "Test".
- Copy is entirely demo data, for example `Invoice` (L134), `Payment Method: `/`Paypal, Western Union` (L139), `Invoice No: <b>#LL93784</b>` (L141), `Lowell H. Dominguez` (L150), `Laralink Ltd` (L158), `Subtoal` (L224, typo), `Grand Total<TAB>` (L232), and `Terms &amp; Conditions:` (L252). There is no payslip data binding.
- The `javascript:window.print()` print link (L258) breaks on React 19.
- **Do not port it.** It is only evidence of the template origin (the "Laralink" `tm_*` invoice kit that layout.css is based on).

---

#### 9. `src/components/ViewPayslip/page.js` (DEAD): a static "Digital Invoica" demo; NOT a route

- **It is a component file named `page.js` under `src/components/`**, so it is **not** an App Router route. Only `src/app/**/page.js` files are routes. If it were moved under `app/` it would become a route.
- No `"use client"`. Default export **`ViewIntershipLetter`** (misspelt and misleading). No props, no state, no handlers. Not imported anywhere.
- Imports `./style.css` (L2), a 2368-line global stylesheet; see section 10.
- Renders head tags inside the body (L8-21):
  - `<meta charSet>`, `<meta httpEquiv="X-UA-Compatible">`, `<meta name="viewport">`
  - **`<title>Digital Invoica</title>`**, which React 19 hoists into `<head>`
  - `<link rel="icon" href="assets/images/favicon/icon.png">`
  - a Google Fonts `<link>` for Inter 100-900 and Lato
  - `<link rel="stylesheet" href="assets/css/custom.css">` and `assets/css/media-query.css`. **Neither CSS file exists in `public/`**, and all these relative hrefs resolve against the current route path.
- antd and other libraries: none. API: none.
- Actions:
  - Print, through `<a href="javascript:window.print()" className="print-btn">` (L274), which **breaks on React 19**.
  - Download, through `<a className="download-btn" id="generatePDF">` (L315), which has **no handler** (the original template used a jQuery script that is not present), so it is a no-op.
- Template copy (demo, no data binding), verbatim:
  - `INVOICE` (L38)
  - `Invoice No:` (L46), `#DI56789` (L48), `Invoice Date:` (L52), `15/12/2024` (L54)
  - `Invoice To:` (L67), `Jordon Smith` (L68), `121 E Parkview St, IN 45240` (L70)
  - `Pay To:` (L78), `Digital Invoica` (L79), `4510 E Dolphine St, IN 3526 ` (L81)
  - Table `Service`/`Description`/`Qty`/`Price`/`Total` (L93-98)
  - `Dektop &amp; Mobile Web App Design` (L115, typo), `Mobile Adroid &amp; iOS App Design` (L124, typo)
  - `Additional Information:` (L138), `Sub Total:` (L151), `Grand Total:` (L165)
  - `+1 234 567 8899` (L218), `contact@invoice.com` (L256)
  - `Note:` (L410)
  - `This is computer generated receipt and does not require physical` / `signature.` (L413-414). It spans two lines; JSX collapses the newline and indent to one space.
- Images: `assets/images/agency/logo.png` (L32). It exists at `public/assets/images/agency/logo.png`, but the href is relative.
- **Do not port it**, unless the owner says this "Digital Invoica" Agency layout was the intended future payslip design. The folder name suggests it might have been. **Escalate.**

---

#### 10. `src/components/ViewPayslip/style.css` (DEAD): the "Digital Invoica" theme CSS

- Header (L1-40): `Project:Digital Invoica`, `Author: The_Krishna`, `Last change: 6 December, 2023`. Table of contents for 19 invoice variants (Agency, Hotel, Bus, Money Exchange, Car, Movie, Stadium, Internet, Flight, Train, Ecommerce, Fitness, Hospital, Photostudio, Cleaning, Travel, Student, Coffee). Only **"1.Default CSS" (L42-257), "2.Header CSS" (L258-301) and "2.Agency Invoice CSS" (L302-503)** are relevant to `page.js`.
- **Global and leaky rules** (they would override Tailwind app-wide if the file were ever imported):
  - `html{scroll-behavior:smooth}`
  - `body{background:#F8F9FD;color:#ffffff;font-family:'Inter',sans-serif;margin:0}`
  - `h1-h6,p{margin:0;padding:0}`, `*,::after,::before{box-sizing:border-box}`, `a{outline:none;text-decoration:none}`
  - `.container{max-width:850px;margin:0 auto;padding:0 50px}`, which collides with Tailwind's `.container`
  - Utility names that **collide with Tailwind but have different values**:
    - `.pt-10{padding-top:10px}` (Tailwind pt-10 = 2.5rem), `.pt-20`, `.pt-40`, `.pt-0`, `.pt-32`
    - `.pl-10`/`.pr-10` `{…10px !important}`, `.pr-20`
    - `.text-right`/`.text-center`/`.text-left` (`!important`)
    - `.bg-black{#12151C}`, `.bg-red{#EF4444}`, `.bg-green{#00D061}`, `.bg-yellow{#F59E0B}`, `.bg-blue{#1D4ED8}`
    - `.d-none`, `.width-50`
- **Print:** exactly one rule, `@media print { .d-print-none { display:none!important; } }` (L457-461). **No `@page`**, no mm units and no other `@media`.
- **Widths:**
  - `.invoice-container{max-width:880px;padding:30px 15px}` (L280-285)
  - `.container{max-width:850px}` (L272)
  - `.invoice-table{width:100%;max-width:750px;white-space:nowrap}` (L325-331)
  - `.agency-logo{width:230px;height:150px;clip-path:polygon(0 1%,100% 0%,100% 67%,0% 100%);background:#1D4ED8;position:absolute;padding:30px}` (L310-318)
  - Column widths serv 32% / desc 36% / qty 10% / price 12% / total 10%
  - `.wid-40{width:102px}`
  - Further fixed px widths in the other variants (135, 230, 247, 120, 100, 176, 260px)
- **Fonts:** `Inter` everywhere. Classes: `.font-sm` 14/22 400 #505050, `.font-md` 16/24 700, `.font-md-grey` 16/24 400, `.font-18` 18/24 #FFF, `.font-18-700`, `.font-18-500`, `.font-lg` 20/24 700, `.invoice-txt` 40/40 400 #FFF right-aligned.
- **Colours:** #F8F9FD, #FFFFFF, #12151C, #505050, #1D4ED8, #EF4444, #00D061, #F59E0B, #60A917, #F5F5F5, #7E22CE, #FFA801, #E11D48, #3742FA. Print button bg #EF4444; download button bg #00D061; button bar box-shadow `0px 25px 20px -20px rgba(18,21,28,0.25)`.
- **Broken asset references:** 23 `url(../images/…)` references (hotel/, car/, internet/, flight/, travel/, student/, coffee-shop/, domain/, e.g. L260, L506, L514, L524, L917, L922…). They resolve to `src/components/images/…`, **which does not exist**. If this file were imported, Next's css-loader would most likely fail the build with "Module not found". The live sibling `ViewInternshipLetter/style.css` has L260 commented out, which is consistent with someone having hit this.
- Tabs: 1210 lines are tab-indented.
- **Do not port it.**

---

#### 11. `public/` images referenced by these files (paths only; binaries not opened)

| Path as referenced | Where | Exists? | Size |
|---|---|---|---|
| `/uploads/windzardtech.png` (string `src`) | PayslipViewForm:109, PayslipRequestViewForm:109, Old_InvoiceFromatCompleted:125, :131 | yes, `public/uploads/windzardtech.png` | 8144 B |
| `../../public/uploads/windzardtech.png` (static import, unused) | PayslipViewForm:7, PayslipRequestViewForm:7 | yes | 8144 B |
| `../../public/assets/logo.png` (static import) | Old_PayslipViewForm:6 (used, but renders broken as an object), Old_InvoiceFromatCompleted:6 (unused) | yes, `public/assets/logo.png` | 104927 B |
| `assets/images/agency/logo.png` (relative) | ViewPayslip/page.js:32 | yes, `public/assets/images/agency/logo.png`, but the relative URL 404s off `/` | 2546 B |
| `assets/images/favicon/icon.png` (relative) | ViewPayslip/page.js:15 | yes, `public/assets/images/favicon/icon.png` | 1681 B |
| `assets/css/custom.css`, `assets/css/media-query.css` | ViewPayslip/page.js:20-21 | **no** | — |
| `url(../images/{hotel,car,internet,flight,travel,student,coffee-shop,domain}/…)` ×23 | ViewPayslip/style.css | **no** | — |

`public/assets/windzardtech.png` (8144 B, the same size as the uploads copy) and `public/uploads/logo.png` (104927 B) look like duplicates (same sizes). Only `/uploads/windzardtech.png` matters for the live payslip.

---

#### Summary

**Forms and fields**
- **Live forms: 2.**
  - F1 `PayslipForm` (create/update payslip): **41 fields**, 8 editable.
  - F3 `PayslipRequestForm`: **4 fields** (3 admin-only).
  - **45 live fields.**
- **Dead forms: 1.** F2 `PaySlipEditForm`: 41 fields, a near-clone of F1. Counting it, **86 fields** in total.
- `SalaryForm` has no fields.
- **Validation:** zero antd `rules` anywhere (all commented out). The only constraints are native `required` on the F1/F2 date input and `maxLength={10000}` on Remarks.

**Consolidated red flags (file:line)**
- `type="number"` on identifiers:
  - Account Number: PayslipForm.js:394, PaySlipEditForm.js:352
  - ESI Number: PayslipForm.js:409, PaySlipEditForm.js:367
  - PF Number (alphanumeric in reality, so it renders blank): PayslipForm.js:414, PaySlipEditForm.js:372
  - Aadhaar: PayslipForm.js:419, PaySlipEditForm.js:377
- Amounts and percents as `Input type="number"` with no strict-numeral filter (accepts `1e5`, `-`, unbounded decimals), no min/max and no cap:
  - Editable: PayslipForm.js:456, 492, 497, 502, 508, 514 (lossOfPayDays, lossOfPay, pf, esi, tds, otherDeductions); same in PaySlipEditForm.js:414, 450, 455, 460, 466, 472.
  - Read-only: PayslipForm.js:429-444, 461-487.
- No caps on any text input (PayslipForm.js:306-424; PaySlipEditForm.js:264-382). The only cap is Remarks at PayslipRequestForm.js:282.
- PAN and IFSC have no format check or upper-casing (PayslipForm.js:399, 424). Phones have no filter (PayslipForm.js:325, 331).
- Required selects are not enforced: User (PayslipForm.js:278), Approved By and Payslips (PayslipRequestForm.js:243, 259). The month is not required in PayslipRequestForm.js:207-216.
- The month input is seeded with an ISO `slice(0,16)` value that is invalid for `type=month` (PayslipForm.js:45, PayslipRequestForm.js:83).
- Business-logic bugs:
  - Earnings formula: `findUser?.user?.hra` and `telephone` vs `telephoneAllowance` (PayslipForm.js:157).
  - `NaN` deductions (PayslipForm.js:185).
  - Edit-mode total-earnings reset (PayslipForm.js:155-163).
  - Stale-record PUT from "Add" (payslips/page.js:196-205, payslip-requests/page.js:425-432).
  - The `seletedUser` typo (PayslipRequestForm.js:24, 243).
- Template copy bugs, which must be escalated rather than silently fixed:
  - `₹2{…esi}` (PayslipViewForm.js:187, PayslipRequestViewForm.js:187)
  - "Total Amount Paid"/"Total Earnings" labels swapped against their values (L213/L222)
  - GSTIN `33AACCW5651JIZ7` (L120)
  - Earnings components are not persisted by the Payslip schema, so Basic, HRA, Conveyance and Telephone print as bare `₹`.

**API endpoints used by these files**
- `GET /api/users/allusers`: PayslipForm.js:29, PaySlipEditForm.js:30, PayslipRequestForm.js:39
- `GET /api/payslips`: PayslipRequestForm.js:59
- `POST /api/payslips`: PayslipForm.js:94
- `PUT /api/payslips`: PayslipForm.js:67, PaySlipEditForm.js:67
- `POST /api/payslip-requests`: PayslipRequestForm.js:136
- `PUT /api/payslip-requests`: PayslipRequestForm.js:105
- All calls use axios with `.then` inside `async`/`await`. There is no TanStack Query in these files.

**antd totals, live files only** (Form.Item counts exclude the button wrappers)

| Component | PayslipForm | PayslipRequestForm | PayslipViewForm | PayslipRequestViewForm | Total |
|---|---|---|---|---|---|
| Modal | 1 | 1 | 1 | 1 | 4 |
| Form | 1 | 1 | — | — | 2 |
| Form.Item | 40 | 3 | — | — | 43 |
| Input | 36 | — | — | — | 36 |
| TextArea | — | 1 | — | — | 1 |
| Select | 4 | 2 | — | — | 6 |
| Option (static + mapped) | 12 + 1 | 2 mapped | — | — | 15 |
| Row | 3 | 3 | — | — | 6 |
| Col | 39 | 4 | — | — | 43 |
| Divider | 3 | — | — | — | 3 |
| Button | 2 | 2 | — | — | 4 |
| `message.*` calls | 6 | 9 | — | — | 15 |

- Imported but unused: InputNumber, Switch, Divider (request form), Badge, Descriptions, Button (views), and the `DownloadOutlined` icon.
- Dead files add Modal ×4, the F2 set, and Old_PayslipViewForm's Button ×2.

**PDF approach (current, in 5 bullets)**
- The DOM is snapshotted with `html2canvas(div.tm_container)` with **no options** (DPR scale, no `useCORS`). The snapshot includes the button bar, which shows up in the PDF on viewports below 1000px.
- The canvas becomes `toDataURL('image/png')`, then goes into `new jsPDF({orientation:'portrait', unit:'mm', format:'a4'})`. It is added with `addImage(img,'PNG',0,0,210,(h*210)/w)`: full width, no margins, **single page, no splitting**.
- The filename is `getMonthYearFormat(date)` (moment `"MMMM - YYYY"`, e.g. `January - 2024`) **with no `.pdf` extension**. It falls back to the current month when the date is missing.
- Print is `<a href="javascript:window.print()">`. **React 19 blocks this.** It prints the whole page. Only `.tm_hide_print` and the color-adjust rules in `src/stylesheets/layout.css` `@media print` apply, and there is **no `@page`**.
- The layout depends on the global Laralink `tm_*` CSS in `src/stylesheets/layout.css`: 880px container, 110px header, red `#d82c2c` skewed shapes, `#111` net-pay bar, `#f5f6fa` total rows, Inter 14px. It also depends on the Remix Icon CDN font (LayoutProvider.jsx:213) and the logo `/uploads/windzardtech.png` at width 140. None of it depends on antd styling, apart from the Modal frame (width 1200), which is not captured in the PDF.

**Dead files to skip, after owner confirmation:** PaySlipEditForm.js, SalaryForm.js, Old_PayslipViewForm.js, Old_InvoiceFromatCompleted.js, ViewPayslip/page.js, ViewPayslip/style.css, plus the adjacent, out-of-scope `ViewInternshipLetter/payslipTemplate.js`.


---

## Appendix G. Components: internship / employee letters and letter PDF (13 files)

_Source: per-file reader report, included verbatim (headings demoted two levels)._

### compsLetters — Letters / Internship / Employee-letter / Experience components (frontend inventory)

Project: `/Users/supremacytechnologies/Desktop/test-dummy-builds/Windzard-hrms` (read-only extraction, 2026-10-11).
Locked versions (package-lock.json): next 14.0.2, react ^18.2.0, antd 5.11.1, rc-field-form 1.40.0, html2canvas 1.4.1, jspdf 2.5.1, num-words 1.2.3, moment ^2.29.4, tailwindcss 3.3.3. No `node_modules` present (nothing executed).
All 13 assigned files were read line-by-line in full. Line numbers are 1-based. **All 13 files use CRLF line terminators.**

Legend: **LIVE** = rendered by an App Router page at runtime. **DEAD** = not imported anywhere, or imported but its JSX use is commented out.
KIND vocabulary per FFR v1.0: phone, pincode, pan, gstin, ifsc, aadhaar, account-number, upi, amount, percent, integer, year, date, email, name, code, free text, notes, password, url, plus `select` for pickers.

---

#### 0. Cross-cutting facts (read first)

##### 0.1 Who imports what (liveness)

| File | Export | Imported by | Rendered at | Status |
|---|---|---|---|---|
| `src/components/InternshipForm.js` | `export default function InternshipForm` | `src/app/internships/page.js:4` | internships/page.js:205-209 (props `showForm`, `setShowForm`, `reloadData`) | LIVE — create modal |
| `src/components/InternshipEditForm.js` | `export default function InternshipForm` (same identifier as the create form) | `src/app/internships/page.js:5` | internships/page.js:210-215 (`showEditRecord`, `setShowEditRecord`, `reloadData`, `editInternshipRecord`) | LIVE — edit modal |
| `src/components/InternshipViewForm.js` | `export default function InternshipViewForm` | `src/app/internships/page.js:9` | JSX use commented out at internships/page.js:216-223 | **DEAD** (still bundled, never rendered) |
| `src/components/EmployeeLetterForm.js` | `export default function EmployeeLetterForm` | `src/app/employee-letters/page.js:5` | employee-letters/page.js:207-212 | LIVE — create + edit modal |
| `src/components/EmployeeLetterViewForm.js` | `export default function EmployeeLetterViewForm` | nobody | — | **DEAD** |
| `src/components/EmployeeOfferLetterView.js` | `export default function EmployeeOfferLetterView` | `src/app/employee-letters/page.js:6` | employee-letters/page.js:214-219; opened by row button when `letterType` is `"offer"`/`"Offer"`/`"OFFER"` (page.js:158) | LIVE |
| `src/components/EmployeeRelievingLetterView.js` | `export default function EmployeeRelievingLetterView` | `src/app/employee-letters/page.js:7` | employee-letters/page.js:220-225; opened when `letterType` is `"relieving"`/`"Relieving"`/`"RELIEVING"` (page.js:151) | LIVE |
| `src/components/ExperienceForm.js` | `export const ExperienceForm` (named) | `src/app/experiences/page.js:4` | experiences/page.js:151-156 | LIVE |
| `src/components/Old_InterViewForm.js` | `export default function RelievingLetterViewForm` | nobody | — | **DEAD** |
| `src/components/Old_RelievingLetterViewForm.js` | `export default function RelievingLetterViewForm` | nobody | — | **DEAD**; byte-identical to Old_InterViewForm.js (md5 `5f1cdb5fd525947f0b785d0d960c2eb5` for both) |
| `src/components/ViewInternshipLetter/page.js` | `export default function ViewIntershipLetter` (sic) | `src/app/internships/page.js:6` (`import ViewInternshipLetter from '../../components/ViewInternshipLetter/page'`) | internships/page.js:224-230 | LIVE — **the real internship joining/completion letter renderer** |
| `src/components/ViewInternshipLetter/payslipTemplate.js` | `export default function ViewIntershipLetter` (same name) | nobody | — | **DEAD** |
| `src/components/ViewInternshipLetter/style.css` | — | ViewInternshipLetter/page.js:7, payslipTemplate.js:7 | global CSS | LIVE via page.js |

Out of scope but related: `src/components/Old_InvoiceFromatCompleted.js:8` also declares a function named `InternshipViewForm` (not in my file list; not imported).

**There is no "experience letter" template anywhere in `src/`** (grep for "experience letter", "experienceLetter", "To Whomsoever", "This is Certify" etc.). `ExperienceForm.js` is master-data CRUD for the `Experience` lookup (name/description) used by `Task.experienceIn` (src/models/Task.js:77-79; consumed by taskForm.js:222, taskFormEmployee.js:224, tasks/Search/page.js:123). The closest thing to an experience certificate is the **relieving letter** (EmployeeRelievingLetterView.js). Escalate if the rebuild brief expects an experience-letter template.

##### 0.2 Images referenced by path (public/)

| Path as written | Resolves to (on disk) | Size / dims / md5 | Referenced at | Role |
|---|---|---|---|---|
| `/uploads/windzardtech.png` (absolute) | `public/uploads/windzardtech.png` | 8144 B, PNG 279×201, md5 `21879d3c1dfe247b9fc4529b1d9253b3` | InternshipViewForm.js:138,144; EmployeeLetterViewForm.js:171,177; **EmployeeOfferLetterView.js:171 (watermark), :177 (logo width 140)**; **EmployeeRelievingLetterView.js:158 (watermark), :164 (logo width 140)** | Letterhead logo + watermark of tm_ letters |
| `assets/windzardtech.png` (**relative**, no leading slash) | `public/assets/windzardtech.png` (byte-identical copy, same md5) — works only because the route is top-level `/internships` | same | **ViewInternshipLetter/page.js:62 (header logo, forced `height="110px" width="110px"` → distorts 279×201), :143 (joining watermark), :186 (completion watermark)** | Internship letter logo + watermark |
| `assets/images/ecommerce/logo.png` (relative) | `public/assets/images/ecommerce/logo.png` | 3210 B | payslipTemplate.js:60 (DEAD) | demo invoice logo |
| `assets/images/signature/sign.svg` (relative) | on disk the file is **`Sign.svg`** (capital S) → 404 on case-sensitive hosts | 19214 B | payslipTemplate.js:267 (DEAD); commented in page.js:309 | demo signature |
| static import `../../public/assets/logo.png` | `public/assets/logo.png` (= `public/uploads/logo.png`, md5 `ce6d3b5f…`) | 104927 B, PNG 1293×612 | imported, unused: InternshipViewForm.js:6, EmployeeLetterViewForm.js:6, EmployeeOfferLetterView.js:6, EmployeeRelievingLetterView.js:6. Used as `src={logo}` in Old_InterViewForm.js:188 / Old_RelievingLetterViewForm.js:188 → a Next static-import **object** → broken `[object Object]` src | — |
| static import `../../../public/assets/images/agency/logo.png` | `public/assets/images/agency/logo.png` | 2546 B, PNG 162×40 | page.js:6, payslipTemplate.js:6 — unused | — |

No LIVE letter uses a signature image, a seal or a scanned letterhead: the letterhead is HTML/CSS (red skewed band + white company name, or a dark header bar in the internship letter); the signature is the typed `signedBy` name only.

##### 0.3 CSS outside my files that the letters depend on (needed for a faithful rebuild)

* `src/stylesheets/layout.css` (global, imported at src/app/layout.js:7) defines every `tm_*` class (Laralink "Invoma"-style invoice theme): `.tm_container` max-width 880px, padding 30px 15px (1071-1077); `.tm_invoice` #fff, radius 10px, padding 50px (1191-1195); `.tm_invoice.tm_style1.tm_type1` padding `0px 50px 30px`, `overflow: hidden`, radius 0 (1416-1421); `.tm_invoice_head` height 110px (1422-1425); `.tm_shape_bg` absolute, width 70%, `skewX(35deg)`, right -100px (1426-1435) + `.tm_accent_bg` #d82c2c (943-946) → the red slanted header band; `.tm_invoice_seperator` skewed red bar 57.5% (1451-1462); `.tm_invoice_in` relative, z-index 100 (1066-1069); `.tm_primary_color` #111, `.tm_secondary_color` #666, `.tm_ternary_color` #b5b5b5, `.tm_white_color` #fff, `.tm_primary_bg` #111, `.tm_gray_bg` #f5f6fa; `.tm_border_top` 1px #dbdfea; `.tm_table_responsive > table {min-width:600px}`; `.tm_invoice_footer` flex, left 58% / right 42%; `.tm_invoice_btns` floats absolutely to the right of the letter at ≥1000px (1892-2005); `.watermark` (2740-2751): absolute, centred, z-index -1, opacity 0.1, `translate(-50%,-50%) rotate(-45deg)`.
  `@media print` (2400-2735): `.tm_hide_print {display:none !important}`, forces backgrounds with `-webkit-print-color-adjust: exact` (`.tm_accent_bg` #d82c2c, `.tm_primary_bg` #111, `.tm_white_color` #fff…), `.tm_mobile_hide{display:block}`, `.tm_invoice{padding:10px}`. `@media (max-width: 767px)`: `.tm_mobile_hide{display:none}` (hides the header company name AND the red band) and `.tm_invoice{padding:30px 20px}`.
  Base typography (422-590): body/html #666, Inter 14px, line-height 1.6em, bg #f5f6fa; h1-h6 #111, weight 500, margin `0 0 20px`; h4 24px; h6 16px; `p` margin-bottom 15px; `ol` padding-left 20px (list-style **not** set); `table` width 100%, collapse; `td,th` padding 10px 15px; `td` border-top 1px #dbdfea; `hr` 1px #dbdfea.
* `src/app/globals.css`: `@tailwind base` (preflight: `ol, ul {list-style:none}`, heading resets), Google Fonts **Poppins weight 200 only**, `* { font-family: "poppins", sans-serif; }` (universal selector ⇒ every element without a more specific font rule — i.e. letter `p`, `b`, `h4`, `li` — renders in Poppins), `table { border: 1px solid #a9a9a9 !important; margin-top: 20px; }` (affects the Annexure tables).
* **antd Modal reset** (antd 5 CSS-in-JS on `.ant-modal`): `color: rgba(0,0,0,0.88)`, font-size 14px, line-height 1.5714, `list-style: none`. ⇒ **The body-text colour of every LIVE letter comes from antd**, not from letter markup. Without antd the inherited colour is #666 (layout.css) — or **#ffffff** once ViewInternshipLetter/style.css has been loaded (style.css:48-55) → white text on white paper. The rebuild must set explicit letter colours.
* Remixicon 3.2.0 CSS from jsDelivr (`src/components/LayoutProvider.jsx:212-214`) supplies the `ri-global-line`, `ri-smartphone-line`, `ri-mail-line` footer icons.
* Ordered lists render **without numbers** (Tailwind preflight + antd `list-style:none`); the numbering visible in the offer letter is hand-typed text ("1.", none, "2.", "3.", "4.").
* `src/components/LayoutProvider.jsx:219-225` ConfigProvider token `{ color: '#e6494c' }` is not a real antd token → no visual effect.

##### 0.4 How to read the verbatim quotes in this file

* Every `VERBATIM` block below was generated by a script from the source bytes (no hand-typing). Each block shows the raw JSX source lines with the trailing CR removed (CRLF → LF for display). The `sha256` printed above each block is computed over the **raw byte range including CRLF**, so a rebuild can verify byte equality.
* This is JSX **source**, not rendered text. Rendered text follows JSX whitespace rules: whitespace inside one source line is kept (then HTML-collapsed); a line break plus indentation between two text fragments becomes a single space; whitespace-only lines vanish; `{" "}` inserts an explicit space. Typos, odd spacing, curly quotes (`’ ” –`), `₹` and the one TAB in "Total Earnings<TAB>" (EmployeeOfferLetterView.js:337) are content — preserve them (ICPR).

---

#### 1. `src/components/InternshipForm.js` (439 lines) — LIVE

**1. Identity.** Modal form "Create Intership Letter" that creates an `Internship` record (letter metadata) for a selected user. `"use client"` at line 1. `export default function InternshipForm({ showForm, setShowForm, reloadData })` (10). Imported by `src/app/internships/page.js:4`, rendered at :205-209. Not dead.

**2. Libraries.** antd (line 3): `Modal`×1, `Form`×1 (+`Form.useForm`×1), `Form.Item`×14, `Input`×7, `Select`×6, `Select.Option`×15 (12 static + 3 mapped), `Row`×2, `Col`×12, `Divider`×1, `Button`×2, static `message` 8 calls (success×2: 39, 89; info×1: 53; error×5: 42, 59, 63, 94, 97). Icons: none. Other: axios (5), react-redux `useSelector/useDispatch` (6), `SetLoading` from `../redux/loadersSlice` (7), `Loader` from `./Loaders` (8). `getAntdFormInputRules` imported (4) but unused — it still pulls `src/helpers/dateAndTimeFormatting.js`, which imports **moment**. No jspdf/html2canvas/num-words/uuid. Tailwind classes: `grid grid-cols-1`, `flex justify-center items-center`, `w-[1420px]`, `my-2 text-center`.

**3. API calls.**

| Method | Endpoint | When | Body | Mechanism | Lines |
|---|---|---|---|---|---|
| GET | `/api/users/allusers` | mount (`useEffect([])` 70-76) | — | `axios.get().then(setAllUsers(response.data.data); message.success(response?.data?.message))` | 34-44 |
| GET | `/api/departments` | mount | — | `dispatch(SetLoading(true))` → axios `.then` (sets loading true *again* at 51) → `setAllDepartments(response.data.data)`, `message.info("Got All The departments")`; `finally` SetLoading(false) | 46-67 |
| POST | `api/internships` (**relative URL, no leading slash**) | Submit | antd registered values `{titles, firstName, lastName, email, mobileNumber, remarks, workingFor, institutionName, registerNumber, internshipLetterType}` + `user` (selectedUser `_id`), `internshipRelievedDate` (always `undefined` → dropped by JSON), `signedBy` (`_id`), `completionDate` (`"YYYY-MM-DD"` or undefined), `department` (`_id`) | `axios.post(...).then(message.success(response?.message); setShowForm(false); reloadData())` | 78-100 |

(rc-field-form 1.40 `validateFields()` returns only registered `Form.Item name`s, so unregistered keys put into the store by `setFieldsValue(user)` are not posted. Server `Internship.create(reqBody)` drops non-schema keys: titles/firstName/lastName/email/mobileNumber.)

**4. Actions.** Create (Submit, 421-427). **Cancel** button (428) → `window.location.reload()` (30-32) — full page reload, not a modal close. Modal ✕ → `setShowForm(false)`.

**5. Form & fields** (form: `<Form form={form} layout="vertical" onFinish={handleSubmit} initialValues={''}>` 170-175)

| # | Label (verbatim; quotes show spaces) | name / binding | Input component | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|
| 1 | `"User"` (179) | Form.Item has **no name**; `<Select name="userId" required>` (not antd props) → state `selectedUser` → payload `user` | antd Select; options from API GET /api/users/allusers: `<Option key={_id}>{email}</Option>` (value = `_id` via key fallback); placeholder `"Select a User"`; `onChange=handleUserSelect` → `form.setFieldsValue(<entire user object>)` | none (rules commented at 180; `required` ignored) | select | outside the form store → never validated; initial value `[]`; prints debug `Selected option: {id}` (196); `setFieldsValue(user)` also overwrites field #10 `workingFor` with the user's own value |
| 2 | `"Title"` (201) | `titles` | antd Select **disabled**, `defaultValue="mr"` (ignored inside a named Form.Item); options value→label: `"null"`→`Select One`, `"mr"`→` Mr`, `"mrs"`→` Mrs`, `"miss"`→` Miss`, `"ms"`→` Ms` | none | select | read-only mirror of `user.titles`; still posted |
| 3 | `"First Name"` (212) | `firstName` | antd Input disabled | none | name | read-only mirror; posted then dropped server-side |
| 4 | `"Last Name"` (218) | `lastName` | antd Input disabled | none | name | same |
| 5 | `"Email"` (224) | `email` | antd Input disabled, `autoComplete="off"` | none | email | same |
| 6 | `"Mobile"` (229) | `mobileNumber` | antd Input disabled | none | phone | same |
| 7 | `"Joined Date "` (native `<label htmlFor="joinedDate">`, trailing space, 270) | native, not in store, not posted | native `<input type="date" id="joinedDate" name="joinedDate" disabled>` value = local `formatDate(findUser?.joinedDate)` (272-278) | none | date | before a user is picked the value is `"NaN-NaN-NaN"` (invalid → console warning, blank); local-time getters (142-151) can shift a UTC date by a day |
| 8 | `"Completion Date"` (native label, 283) | state `selectedCompletionDate` → payload `completionDate` | native `<input type="date" id="completionDate" name="completionDate">` controlled (284-291) | none | date | no `min` (≥ joined date), no `max`, not required, outside antd store |
| 9 | `"Remarks"` (299) | `remarks` | antd Input | none | notes | no cap, no trim |
| 10 | `"WORKING FOR"` (312) | `workingFor` | antd Select `defaultValue="null"` (ignored); options: `"null"`→`Select One`; `"Windzard Technologies Private Limited"`→` Windzard Technologies Private Limited`; `"Windzard Ecommerce Private Limited"`→` Windzard Ecommerce Private Limited`; `"Ternate Souls"`→` Ternate Souls ` (trailing space here; the Edit form's label has none) | none | select | sentinel `"null"` is postable; the value is interpolated verbatim into internship-letter copy (company name) |
| 11 | `"Department"` (339) | Form.Item no name; `<Select name="department" required>` → state `selectedDepartment` → payload `department` (ObjectId) | antd Select; options from API GET /api/departments `<Option key={_id}>{name}</Option>`; placeholder `"Select Department"` | none (rules commented 340) | select | not validated; debug `Selected option: {id}` (356) |
| 12 | `" Institution name"` (leading space, 362) | `institutionName` | antd Input | none | name | no cap / filter; organisation names need `. , & ' ( ) -` and digits |
| 13 | `" Register Number"` (leading space, 371) | `registerNumber` | `<Input type="number" />` (375) | none | code | **`type="number"` for an identifier**: rejects alphanumeric roll numbers (e.g. 21CS045), accepts `1e5`, `-`, `.`, wheel/arrow increments; Internship model stores `String`; no cap |
| 14 | `"LETTER TYPE "` (trailing space, 383) | `internshipLetterType` | antd Select `defaultValue="SELECT"` (ignored); options: `"nil"`→`SELECT`, `"joining"`→` Joining Letter`, `"completion"`→` Completion  Letter ` (double space + trailing space) | none (rules commented 385-390) | select | can stay unset or `"nil"` → ViewInternshipLetter then renders **no letter body** |
| 15 | `"Signed By"` (400) | Form.Item no name; `<Select name="internSignedBy" required>` → state `internSignedBy` → payload `signedBy` | antd Select; options from users API (email / `_id`); placeholder `"Select a User"` | none (rules commented 401) | select | not validated; debug `Selected option: {id}` (417) |

Other on-screen copy: stray `<p>Date</p>` (176); Divider heading `Other Details:- ` (308); buttons `Submit` (426), `Cancel` (429); Modal title `"Create Intership Letter"` (158, typo "Intership"). Commented-out (not rendered): Alternate Mobile, Location, Role, User Code, Start Date (233-265), `DEPARTMENT` select (322-336).

**6. PDF/print.** None.

**7. Template copy.** None here; but fields 10-15 + 8 feed ViewInternshipLetter/page.js copy (`workingFor`, `department.name`, `institutionName`, `registerNumber`, `completionDate`, `internshipLetterType`, `signedBy`).

**8. Next 15/16 + React 19 hazards.** `visible` Modal prop (159; antd-5 deprecated); `destroyOnClose` (165); `window.location.reload()` (31) used as Cancel; static `message.*` (39, 42, 53, 59, 63, 89, 94, 97) — static API can't consume ConfigProvider context; Select `defaultValue` inside named Form.Item (202, 313, 392) → antd dev warning; native date value `"NaN-NaN-NaN"` (276). No `next/router`, `useSearchParams`, `useParams`, direct moment, `findDOMNode`, `defaultProps`, string refs. `window` only inside a click handler (SSR-safe). Modal `width={1200}` but inner `div.w-[1420px]` (169) → content wider than the modal (horizontal overflow).

**9. Quirks a faithful rebuild must know.**
* `message.error(err)` (59) passes an AxiosError **object** as toast content.
* Success toast uses `response?.message` (89) → `undefined` (axios responses have no `.message`) → empty success toast.
* Page-load toast storm: InternshipForm **and** InternshipEditForm are both mounted on /internships, each fires the users toast + `Got All The departments`.
* User/Department/SignedBy selections live in component state outside the Modal → they survive close/reopen while the antd fields reset (`destroyOnClose`).
* Unused: `internshipEndDate` (12), `user/setUser` (16), `selectedJoinedDate` (25), `joinedDate` state (26; set at 115, never read), `handleInternshipEndDate` / `handleInternshipRelievedDate` (102-107; never wired → `internshipRelievedDate` always undefined), `initialValues={''}` (174; string instead of object).
* No submit-in-flight guard (double submit possible).

---

#### 2. `src/components/InternshipEditForm.js` (502 lines) — LIVE

**1. Identity.** Edit modal for an Internship record ("Update Intership Letter"; falls back to create/POST when the record has no `_id`). `"use client"` (1). `export default function InternshipForm({ editInternshipRecord, showEditRecord, setShowEditRecord, reloadData })` (10) — same function name as the create form. Imported by `src/app/internships/page.js:5`, rendered :210-215; opened by the row pencil button (internships/page.js:144-148: `setEditInternshipRecord(record); setShowEditRecord(true)`). Not dead. ~95% copy-paste of InternshipForm.js.

**2. Libraries.** Same imports as InternshipForm (3-8). antd: `Modal`×1, `Form`×1 (+useForm), `Form.Item`×14, `Input`×7, `Select`×6, `Option`×15, `Row`×2, `Col`×12, `Divider`×1, `Button`×2, static `message` 10 calls (success×3: 39, 110, 128; info×1: 53; error×6: 42, 59, 63, 115, 133, 136). `getAntdFormInputRules` (4) unused → moment via helper.

**3. API calls.**

| Method | Endpoint | When | Body | Lines |
|---|---|---|---|---|
| GET | `/api/users/allusers` | mount **and every time `editInternshipRecord` changes** (`useEffect([editInternshipRecord])` 70-83) | — | 34-44 |
| GET | `/api/departments` | same | — | 46-67 |
| PUT | `api/internships` (relative) | Submit when `editInternshipRecord._id` | registered values (as §1) + `_id`, `user`, `internshipRelievedDate`, `signedBy`, `completionDate`, `department` | 85-116 |
| POST | `api/internships` (relative) | Submit when no `_id` (unreachable from the page today) | as §1 | 117-138 |

Mechanism: axios `.then/.catch`, `message.success(response?.message)` (empty), `setShowEditRecord(false)`, `reloadData()`.

**4. Actions.** Edit (PUT) / create fallback; Cancel → `window.location.reload()` (30-32, 491).

**5. Form & fields.** Same 15 fields, labels, names, components, options and (absent) validation as §1, at these lines: User 241-260 (debug 259), Title 264-272, First Name 275-277, Last Name 281-283, Email 287-289, Mobile 292-294, Joined Date 333-341, Completion Date 346-354, Remarks 361-366, WORKING FOR 375-382, Department 401-420 (debug 419), Institution name 424-429, Register Number 433-439 (`type="number"` at 438), LETTER TYPE 445-460, Signed By 462-481 (debug 480). Differences vs §1:

| Field | Difference |
|---|---|
| Form | `initialValues` (217-238) = `{...editInternshipRecord, titles, firstName, lastName, email, mobileNumber, altMobileNumber, location, role, joinedDate, internshipEndDate, internshipRelievedDate, userCode}` taken from `editInternshipRecord.user` |
| Joined Date (339) | `value={editInternshipRecord?.joinedDate ? formatDate(editInternshipRecord?.joinedDate) : formatDate(findUser?.joinedDate)}` — Internship docs have **no top-level `joinedDate`** and `findUser` is unset until the user re-picks a User → shows `NaN-NaN-NaN`/blank on every edit (**bug**) |
| Completion Date (351) | `value={editInternshipRecord ? editInternshipRecord?.completionDate : selectedCompletionDate}` — always the record's raw ISO datetime (`2024-03-31T00:00:00.000Z`) → invalid for `type=date` → blank; typing updates state but display stays blank; if untouched, payload `completionDate` is `undefined` → key dropped → server keeps the old date |
| WORKING FOR option label | `" Ternate Souls"` (380, no trailing space) |
| Modal title | `editInternshipRecord._id ? "Update Intership Letter" : "Create Intership Letter"` (197-201) |
| Stray `<p>Date</p>` | absent |
| useEffect | pre-selects `selectedUser = record.user._id`, `internSignedBy = record.signedBy._id`, `selectedDepartment = record.department._id` (75-82) |

**6. PDF.** None. **7. Template copy.** None.

**8. Hazards.** As §1 (visible 202, destroyOnClose 208, reload 31, static message, defaultValue 265/376/455). `editInternshipRecord._id` without `?.` (87, 198) crashes if the prop is ever `undefined` (page initialises it to `[]`, so safe today).

**9. Quirks.** Refetch + 2 toasts on every Edit click; `console.log(values)` (86); unused `userUpdate` block commented (97-106); the rest as §1.

---

#### 3. `src/components/InternshipViewForm.js` (261 lines) — DEAD

**1. Identity.** Earlier internship letter viewer (tm_ invoice theme) with Print + PDF, superseded by ViewInternshipLetter/page.js. No `"use client"`. `export default function InternshipViewForm({ showViewForm, setShowViewForm, showRecord })` (8). Imported by internships/page.js:9 but its JSX is commented out (216-223) → dead at runtime, still bundled.

**2. Libraries.** antd imports `Modal, Badge, Descriptions, Button, Divider` (2) — only `Modal`×1 used. `DownloadOutlined` (3) unused. html2canvas (4), jsPDF (5), `logo` static import (6) unused, `require('num-words')` (17) unused.

**3. API.** None. **4. Actions.** Print (`<a href="javascript:window.print()">` 241); Download PDF (button 247 → `downloadPDF` 67-84); `reloadPage` (91-93) defined, never used.

**5. Forms.** None.

**6. PDF/print.** `html2canvas(pdfContentRef.current)` (69; ref on `.tm_invoice` at 134) default options → `toDataURL('image/png')` → `new jsPDF({orientation:'portrait', unit:'mm', format:'a4'})` (72-76) → width = page width (210mm), height proportional → `addImage(imgData,'PNG',0,0,pdfWidth,pdfHeight)` (81) full-bleed, single page, overflow cut → `pdf.save(\`internship_completion{month}.pdf\`)` (83; literal `{month}`, `$` missing). Commented alternatives: jsPDF() JPEG 190×250 (20-36), JPEG 280×200 (43-63).

**7. Template copy.** Subject 180; completion paragraph 183-187; hard-coded offer for "Syed Sameer" 189-208; "Best Wishes, " 210; "For Windzard Technologies Private Limited" 218; signer 227 + literal `"Designation"` 228; contact 236. Interpolated: `internshipLetterType`, `user.titles/firstName/lastName`, `institutionName`, `registerNumber`, `formatDate(user.joinedDate)`, `formatDate(completionDate)`, `totalSalary` (106: `Number(user.basicSalary)+…+Number(user.stipend)`), `user.userCode`, `user.firstName`, `signedBy.firstName/lastName`.

VERBATIM `src/components/InternshipViewForm.js:180-185` — sha256 (raw bytes incl. CRLF): `5cca1cfae69eb6aa91c0285181cdd9b7123544751b7f2c4f80c5c66602e9db3e`

````jsx
              <h4 style={{marginLeft: "110px", paddingBottom:"50px",  textDecoration:"underline"}} >Subject:  {showRecord?.internshipLetterType} Letter</h4>
              

              <p>
                We are glad to inform you that <b>{showRecord?.user?.titles}.{showRecord?.user?.firstName} {showRecord?.user?.lastName}</b> from<b> {showRecord?.institutionName}</b>, with<b> Register Number :</b> <b> {showRecord?.registerNumber} </b> , has successfully completed her internship at Windzard Technologies Private Limited from <b> {formatDate(showRecord?.user?.joinedDate)} To {formatDate(showRecord?.completionDate)} </b>
                During her intemship, she was exposed to the various activities under the Human Resources Recruiting & Staffing, We found her extremely inquisitive and hard working. She was very much interested to learn the functions of our core division and willing to put his efforts and get into the depth of the subject to understand it better. Her association with us was very fruitful and we wish her all the best in his future endeavors.
````

VERBATIM `src/components/InternshipViewForm.js:189-194` — sha256 (raw bytes incl. CRLF): `a94ee3d937bb0fea7d8738b63cf584a71a145a4dd7a3a0a99a2c8ed731453a42`

````jsx
                  <h4> Dear Syed Sameer</h4>

                  <p>
                  We are pleased to offer you the position of Business Development Executive at Windzard 
                  Technologies Private Limited, Chennai Branch, we believe your skills and experience are 
                  suitable to work in our organization. 
````

**8. Hazards.** React 19 blocks `javascript:` URLs (241) → Print breaks; `<meta>`/`<title>Test</title>` in the body (125-130) → React 19 hoists them into `<head>` (document title becomes "Test" while open); `class=` on `<i>` (236); boolean `className` on `<div className style=…>` (179); `visible` (112); `require` in render (17).

**9. Quirks.** Combines a completion letter and a hard-coded offer in one document; "intemship" typo; her/his mix; raw `internshipLetterType` in the subject ("joining Letter").

---

#### 4. `src/components/EmployeeLetterForm.js` (347 lines) — LIVE

**1. Identity.** Create/Update modal for an `EmployeeLetter` (Offer or Relieving). `"use client"` (1). `export default function EmployeeLetterForm({ employeeLetterEditRecord, showForm, setShowForm, reloadData })` (9-14). Imported by `src/app/employee-letters/page.js:5`, rendered :207-212; opened by "Add Record" (employee-letters/page.js:187) and by the row pencil (employee-letters/page.js:140-144). Not dead.

**2. Libraries.** antd (3): `Modal`×1, `Form`×1 (+useForm), `Form.Item`×14, `Input`×8, `Select`×5, `Option`×14 (12 static + 2 mapped), `Row`×1, `Col`×11, `Button`×2, static `message` 7 calls (success×3: 39, 67, 84; error×4: 42, 72, 89, 92). `getAntdFormInputRules` (4) and `getMonthYearFormat, getDateMonthYearFormat, getDateFormat` (6) imported, all unused (moment pulled transitively). No redux/Loader. Icons: none.

**3. API calls.**

| Method | Endpoint | When | Body | Lines |
|---|---|---|---|---|
| GET | `/api/users/allusers` | mount and on every `employeeLetterEditRecord` change (`useEffect` 33-53) | — | 34-45 |
| PUT | `api/employee-letters` (relative) | Submit when `employeeLetterEditRecord?._id` | registered values `{letterType, titles, firstName, lastName, email, mobileNumber, workLocation, role, userCode, joinedDate, reason}` + `_id`, `user`, **`employeeLetterEditRecord` (the entire previously fetched record, incl. populated user/signedBy)**, `relievedDate`, `signedBy` | 55-73 |
| POST | `api/employee-letters` (relative) | Submit otherwise | same minus `_id` | 74-94 |

Mechanism: axios `.then/.catch`, `message.success(response?.message)` (empty), `setShowForm(false)`, `reloadData()`. Server `EmployeeLetter.create/findByIdAndUpdate(...reqBody)` keeps only `user, letterType, signedBy, relievedDate, reason`.

**4. Actions.** Create / edit; Cancel (336) → `window.location.reload()` (27-29).

**5. Form & fields** (`<Form form layout="vertical" onFinish initialValues={{...employeeLetterEditRecord, titles, firstName, lastName, email, mobileNumber, altMobileNumber, workLocation: user.workLocation.name, role, joinedDate, internshipEndDate, internshipRelievedDate, institutionName, userCode}}>` 144-171)

| # | Label (verbatim) | name / binding | Input component | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|
| 1 | `"User"` (175) | no name; `<Select name="userId" required>` → `selectedUser` → payload `user` | antd Select; options API GET /api/users/allusers (`key=_id`, label email); placeholder `"Select a User"`; onChange → `form.setFieldsValue(user)` | none (rules commented 176) | select | outside store; debug `Selected option: {id}` (192) |
| 2 | `"LETTER TYPE "` (196) | `letterType` | antd Select `defaultValue="SELECT"` (ignored); options: `"nil"`→`SELECT`, `"Offer"`→` Offer Letter`, `"Relieving"`→` Relieving Letter ` (trailing space) | none (rules commented 198-203) | select | `"nil"`/unset postable → the list page then shows no view button; stored capitalised `"Offer"`/`"Relieving"` |
| 3 | `"Title"` (214) | `titles` | antd Select disabled, `defaultValue="mr"` (ignored); options `"null"`→`Select One`, `"mr"`→` Mr`, `"mrs"`→` Mrs`, `"miss"`→` Miss`, `"ms"`→` Ms` | none | select | read-only mirror |
| 4 | `"First Name"` (225) | `firstName` | Input disabled | none | name | read-only mirror |
| 5 | `"Last Name"` (231) | `lastName` | Input disabled | none | name | — |
| 6 | `"Email"` (237) | `email` | Input disabled, `autoComplete="off"` | none | email | — |
| 7 | `"Mobile"` (242) | `mobileNumber` | Input disabled | none | phone | — |
| 8 | `"Location"` (247) | `workLocation` | Input disabled | none | name | after picking a User, `setFieldsValue(user)` puts the populated `{_id,name}` object here → displays `[object Object]` |
| 9 | `"Role"` (253) | `role` | antd Select disabled, `defaultValue="employee"` (ignored); options `"null"`→`Select One`, `"owner"`→` Owner`, `"manager"`→` Manager`, `"employee"`→` Employee` | none | select | GET /api/employee-letters doesn't select `role` → blank in edit mode |
| 10 | `"User Code"` (264) | `userCode` | Input disabled | none | code | — |
| 11 | `"Start Date"` (270) | `joinedDate` | antd **Input** disabled (text) | none | date | shows the raw ISO timestamp (`2023-06-01T00:00:00.000Z`) — a date rendered as free text |
| 12 | `"Relieved Date"` (native `<label for="Relieved Date">`, 283) | state `selectedRelievedDate` → payload `relievedDate` | native `<input type="date" className="datetime" id="relievedDate" name="relievedDate" required>` (284-292) | **native HTML `required` only** (blocks submit via browser constraint validation) | date | required **even for Offer letters**; in edit mode `value={new Date(record.relievedDate).toISOString().split('T')[0]}` (290) → throws `RangeError` if the record has no/invalid `relievedDate` (modal crash), and the input can't visibly change (controlled by record; state does change); UTC split vs local display |
| 13 | `" Remarks"` (leading space, 298) | `reason` | antd Input | none | notes | label "Remarks" but field `reason`; no cap/trim |
| 14 | `"Signed By"` (309) | no name; `<Select name="internSignedBy" required>` → `internSignedBy` → payload `signedBy` | antd Select from users | none (rules commented 310) | select | debug `Selected option: {id}` (326) |

Other copy: stray `<p>Date</p>` (172); `Submit` (334), `Cancel` (337); Modal title `"Update Employee Letter"` / `"Create Employee Letter"` (128-132). Commented: antd Relieved Date Input (275-279).

**6. PDF.** None. **7. Template copy.** None (feeds `letterType`, `relievedDate`, `signedBy` into the two viewers).

**8. Hazards.** `visible` (133); `<label for=…>` (283) → React warns (`htmlFor`), and `for` value doesn't match `id="relievedDate"`; `toISOString()` crash (290); static message; `defaultValue` in named Form.Items (205, 215, 254); `window.location.reload` (28). No SSR access to window/document at render.

**9. Quirks.** Page never clears `employeeLetterEditRecord` after an edit → "Add Record" afterwards opens **Update** mode and PUTs over the last edited record (employee-letters/page.js:207-212 passes the stale record). Unused: `internshipEndDate`, `internshipRelievedDate`, `user`, `findUser` (set, never read), local `formatDate` (116-122). `console.log(values)` (56). Users refetched + toast on every edit click.

---

#### 5. `src/components/EmployeeLetterViewForm.js` (414 lines) — DEAD

**1. Identity.** Earlier combined Offer/Relieving viewer (tm_ theme), superseded by EmployeeOfferLetterView + EmployeeRelievingLetterView. No `"use client"`. `export default function EmployeeLetterViewForm({ showEmployeeViewForm, setShowEmployeeViewForm, showRecord })` (8). **No importers.**

**2. Libraries.** antd `Modal, Badge, Descriptions, Button, Divider` (2) — only `Modal`×1 used; `DownloadOutlined` (3) unused; html2canvas, jsPDF, unused `logo` (6), unused `require('num-words')` (17).

**3. API.** None. **4. Actions.** Print (`javascript:window.print()` 394), Download (400 → 87-120). **5. Forms.** None.

**6. PDF.** Page 1 = `getElementById('printpagetopdf1')` (88; `.tm_invoice_in` 168), page 2 = `getElementById('printpagetopdf2')` (89; div 278). jsPDF portrait/mm/a4 (94-98); width 190mm at (10,10) (101-105); **inverted condition** `if (showRecord?.letterType !== 'offer')` (107) adds page 2 for NON-offer letters, while the Annexure only renders for `letterType === 'offer'` (280). `pdf.save(\`internship_completion{month}.pdf\`)` (119).

**7. Template copy.** Subject 217 (`showRecord?.internshipLetterType` — wrong field for employee letters); relieving branch 219-223 contains **internship-completion** text; offer branch 225-268 hard-coded ("Dear Syed Sameer", "Business Development Executive", "12/08/2021", "Rs.8500/-"); Annexure 278-358 hard-coded ₹100/₹200/₹400/₹440; footer 361-384.

VERBATIM `src/components/EmployeeLetterViewForm.js:219-220` — sha256 (raw bytes incl. CRLF): `85c984aaddcded113a5e5d507edfc46b2ac073f239f4e033cda667b15de45044`

````jsx
              { showRecord?.letterType === 'relieving' &&  <p>
                We are glad to inform you that <b>{showRecord?.user?.titles}.{showRecord?.user?.firstName} {showRecord?.user?.lastName}</b> of from  <b> {showRecord?.institutionName}</b> , with<b> Register Number: </b> <b> {showRecord?.registerNumber} </b> , has successfully completed her internship at Windzard Technologies Private Limited from <b> {formatDate(showRecord?.user?.joinedDate)} To {formatDate(showRecord?.completionDate)} </b>
````

VERBATIM `src/components/EmployeeLetterViewForm.js:227-231` — sha256 (raw bytes incl. CRLF): `2a97faa9f0a2b0623e612d36dd82347e4d34db82795d4e91f1a36b2f7a1634c1`

````jsx
                      <p>Dear Syed Sameer,</p>
                      <p>
                      We are pleased to offer you the position of Business Development Executive at Windzard 
                      Technologies Private Limited, Chennai Branch, we believe your skills and experience are 
                      suitable to work in our organization
````

**8. Hazards.** `javascript:` URL (394); `<meta>/<title>` (158-163); `class=` (383); boolean className (216); `visible` (145); `textAlign: "left !important"` inline (282, invalid → dropped).

**9. Quirks.** Branches compare lowercase `'relieving'`/`'offer'` but stored values are `"Relieving"`/`"Offer"` → empty body for real data.

---

#### 6. `src/components/EmployeeOfferLetterView.js` (399 lines) — LIVE

**1. Identity.** Offer-letter viewer modal: page 1 = letter, page 2 = "Annexure - 1 / Compensation Details" + signature; Print + Download PDF. No `"use client"` (client because its importer page is). `export default function EmployeeOfferLetterView({ showEmployeeOfferLetterViewForm, setShowEmployeeOfferLetterViewForm, showRecord })` (8); the page also passes `reloadData` (unused). Imported by employee-letters/page.js:6, rendered :214-219. Not dead.

**2. Libraries.** antd `Modal, Badge, Descriptions, Button, Divider` (2) — only `Modal`×1 used; `DownloadOutlined` (3) unused; html2canvas (4); jsPDF (5); `logo` static import (6) unused; `require('num-words')` (17) unused; `month` (9-15) computed from `user.joinedDate` but never used (filename lacks `$`). No moment. No API.

**3. API.** None (data = row record from GET /api/employee-letters, which populates `user` with `titles firstName lastName email mobileNumber userCode designation workLocation workingShift panNumber pfNumber bankName accountNumber basicSalary hra conveyance telephoneAllowance otherAllowance stipend joinedDate` (+designation.name, workLocation.name) and `signedBy` with `firstName lastName email` (+designation.name) — src/app/api/employee-letters/route.js:12-27).

**4. Actions.** Print (`<a href="javascript:window.print()">` 379); Download PDF (`<button id="tm_download_btn">` 385 → `downloadPDF` 87-120). `reloadPage` (122-124) unused.

**5. Forms.** None.

**6. PDF / print pipeline.**
* Page 1 node: `document.getElementById('printpagetopdf1')` (88) = `div.tm_invoice_in` (168-268): watermark, red header band with logo + company name, Employee Id/Name/Designation/Shift, CIN/GSTIN, subject, body.
* Page 2 node: `document.getElementById('printpagetopdf2')` (89) = div (272-375): Annexure table, Total Earnings, "For Windzard…", signatory, contact footer. Inline `pageBreakBefore: 'always'` (272) only affects `window.print`.
* `html2canvas(node)` with **default options** (91, 108) — no `scale` (uses devicePixelRatio), no `useCORS`; `toDataURL('image/png')`.
* `new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })` (94-98) → 210×297 mm.
* `pdfWidth = pageWidth - 20` = 190 mm; height = img.h × 190 / img.w; `addImage(img1,'PNG',10,10,190,h1)` (105); `if (showRecord?.letterType !== 'relieving')` (107; always true here) → second canvas → `pdf.addPage()` (115) → `addImage(img2,'PNG',10,10,190,h2)` (116). No overflow check: anything taller than 277 mm runs off the page.
* `pdf.save(\`internship_completion{month}.pdf\`)` (119) → literal filename **`internship_completion{month}.pdf`** for offer letters.
* `pdfContentRef` (16) is attached to `.tm_invoice` (167) but unused by the download.
* Print: `window.print()` prints the **whole app page** (sidebar/header, the table behind, the modal mask); only `.tm_hide_print` (the button bar, 378) is hidden; layout.css `@media print` forces red/black backgrounds; no `@page` anywhere in `src/` → browser default size/margins.
* Fixed widths: `.tm_container` max-width 880px (padding 15px) inside antd Modal `width={1200}` (149) → `.tm_invoice` ≈ 850px wide; `.tm_invoice.tm_type1` padding 0 50px 30px, overflow hidden; Annexure table `min-width: 600px`. Header logo `width={140}` (177).
* Fonts/colours: Poppins via `*` rule for unclassed text; header company name inline white 25px bold, line-height 40px (180); accent #d82c2c; Annexure `<th>` inline `background:'#111111', color:'white'` (285-286); `For Windzard Technologies Private Limited` inline `color:"#d82c2c"` right-aligned (352); signer `#111111` `textAlign:'end'` (361-362); footer icons `#d82c2c` Remixicon.
* **antd dependence:** body text colour rgba(0,0,0,.88), 14px, line-height 1.5714 come from `.ant-modal`; on viewports < 768px `.tm_mobile_hide` hides the company name + red band in screen **and** PDF (capture follows current layout); PDF resolution follows devicePixelRatio.

**7. Template copy — Offer letter.** Locations: watermark 170-172; header 175-185 (company name 180); info block 186-215 (`Employee Id: ` 191 → `user.userCode`; `Employee Name:` 192 → `user.firstName` **twice**; `Designation:` 193 → `user.designation.name`; `Shift:` 194 → `user.workingShift`; CIN 204; GSTIN 206); subject 219 (`letterType`); salutation 222 (`user.firstName`, `user.lastName`); opening paragraph 223-227 (`user.designation.name`, `user.workLocation.name`); numbered points 229-257 (`formatDate(user.joinedDate)` 231 → `YYYY-MM-DD` via local getters; `totalSalary` 233); closing 258-262; Annexure 272-323 (Basic 293 `basicSalary`, HRA 298 `hra`, Conveyance 303 `conveyance`, Telephone 308 `telephoneAllowance`, Other Allowance 314 `otherAllowance`, Stipend 319 `stipend`); Total Earnings 336-339 (`totalSalary`); "For Windzard Technologies Private Limited" 352; signatory 361 (`signedBy.firstName lastName`), 362 (`(signedBy.designation.name)`); contact footer 369. `totalSalary` (137) = `Number(user.basicSalary) + Number(user.hra) + Number(user.conveyance) + Number(user.telephoneAllowance) + Number(user.otherAllowance) + Number(user.stipend)`.

VERBATIM `src/components/EmployeeOfferLetterView.js:219-227` — sha256 (raw bytes incl. CRLF): `6a4f55832288014e3d31601b0d2869630777a3a8fd7b868b3a8b133ea4d3a6e2`

````jsx
              <h4 style={{textAlign:"left" }} >Subject: {showRecord?.letterType} Letter</h4>
              
                      <div className="tm_table tm_style1">
                      <p>Dear <b> {showRecord?.user?.firstName } {showRecord?.user?.lastName },</b></p>
                      <p>
                      We are pleased to offer you the position of <b>{showRecord?.user?.designation?.name}</b> at Windzard 
                      Technologies Private Limited,<b>{showRecord?.user?.workLocation?.name}</b>, we believe your skills and experience are 
                      suitable to work in our organization
                        </p>
````

VERBATIM `src/components/EmployeeOfferLetterView.js:229-262` — sha256 (raw bytes incl. CRLF): `9bce6fc1e5abff6bcd6cc6be6a1a48a48b803646758d0fc77154bac24dac40ef`

````jsx
                        <ol>
                          <li>1. Your commencement of employment will be effective with windzard technologies 
                          private limited from <b>{formatDate(showRecord?.user?.joinedDate)} </b>
                          </li>
                          <li>Your monthly salary will be <b>Rs.₹{totalSalary}/- per month</b>, you will receive a variable amount 
                              of incentives based on your performance. After the completion of the probationary 
                              period, you will be eligible for the leave as per the companies’ policies
                          </li>
                          <br />
                          <li>
                          2. The working days will be started from <b>Monday to Friday and monthly two Saturday 
                            as a holiday</b>. The working hours would be <b>10 am to 7 pm total of 9 hours including 45 
                            minutes of break.</b> 
                          </li>
                          <br />
                          <li>
                          3. The certificates and the documents produced by you will be <b>subjected to verifications </b>
                          and in case of any discrepancies found during the scrutiny of the documents, the offer 
                          extended by the Company shall stand automatically withdrawn.
                          </li>
                          <br />

                          <p>
                          4. The certificates and the documents produced by you will be subjected to verifications 
                          and in case of any discrepancies found during the scrutiny of the documents, the offer 
                          extended by the Company shall stand automatically withdrawn.
                          </p>
                          <br />
                        </ol>
                        <p>
                        We welcome you and we are confident that you will contribute in building Windzard Technologies Private Limited into a world-class organization.
                        <br />
                       <b> Best Wishes,</b>
                        </p>
````

VERBATIM `src/components/EmployeeOfferLetterView.js:202-207` — sha256 (raw bytes incl. CRLF): `ae1204431166044ab848112aa69eaabece5e40ce3392b38ba2643b4fc4134c37`

````jsx
             
                <div className="tm_invoice_info_list tm_white_color">
                  <p className="tm_invoice_number tm_m0" ><b>CIN: U51909TN2019PTC133187</b>
                  <br />
                  <b>GSTIN:</b>33AACCW5651JIZ7
                  
````

VERBATIM `src/components/EmployeeOfferLetterView.js:274-275` — sha256 (raw bytes incl. CRLF): `2598f4e60c53a98eacd9ddc63b1f08a5a6a7e272cac2b4d5c2158300b01b5755`

````jsx
                        <h4 style={{textAlign: "left !important"}}>Annexure - 1</h4>
                        <h4 style={{textAlign: "left !important"}}>Compensation Details</h4>
````

VERBATIM `src/components/EmployeeOfferLetterView.js:369-369` — sha256 (raw bytes incl. CRLF): `cf81e5dbb386fca550b6fa4fe04b8218cb33007bed17877448b7b961fdd664be`

````jsx
                            <p className="tm_m0"> <i class="ri-global-line" style={{color:"#d82c2c"}}></i> windzardtechnologies.com |<i class="ri-smartphone-line"  style={{color:"#d82c2c"}}></i> +91 9150656757 | <i class="ri-mail-line"  style={{color:"#d82c2c"}}></i> info@windzardtechnologies.com</p>
````

**8. Hazards.** React 19 blocks `href="javascript:window.print()"` (379) → Print breaks; `<meta charSet>`, `<meta httpEquiv>`, `<meta name="viewport">`, `<meta name="author" content="Laralink">`, `<title>Offer Letter</title>` inside the modal (158-163) → React 19 hoists into `<head>` (document title changes); `class=` on `<i>` (369); boolean `className` (218); `visible` (145); `require('num-words')` in render (17); `document.getElementById` with global ids `printpagetopdf1/2` (88-89) — collide if two letter modals are mounted (dead EmployeeLetterViewForm uses the same ids); inline `textAlign: "left !important"` (274-275) is an invalid value → dropped.

**9. Quirks (preserve or decide explicitly).** Employee Name shows `firstName` twice (192); `Rs.₹{totalSalary}/-` (both "Rs." and "₹", 233); manual numbering "1.", (none), "2.", "3.", and a `<p>` "4." inside `<ol>` duplicating point 3 (229-257); `<br />` and `<p>` as direct `<ol>` children (invalid HTML); amounts printed raw (no grouping/decimals); `totalSalary` = NaN if any component is missing/non-numeric (`Number("12,000")` → NaN; `Number("1e5")` accepted); `letterType` printed raw → "Subject: Offer Letter"; CIN/GSTIN hard-coded (GSTIN text is `33AACCW5651JIZ7` — preserve as written); `paddingTop:'300px', paddingBottom:'100px'` before the contact footer (366).

---

#### 7. `src/components/EmployeeRelievingLetterView.js` (263 lines) — LIVE

**1. Identity.** Relieving letter viewer (single page; effectively the experience certificate) with Print + Download PDF. No `"use client"`. `export default function EmployeeRelievingLetterView({ showEmployeeRelievingLetterViewForm, setShowEmployeeRelievingLetterViewForm, showRecord })` (8); page also passes unused `reloadData`. Imported by employee-letters/page.js:7, rendered :220-225. Not dead.

**2. Libraries.** antd `Modal, Badge, Descriptions, Button, Divider` (2) — only `Modal`×1 used; `DownloadOutlined` (3) unused; html2canvas, jsPDF; `logo` (6) unused; `require('num-words')` (17) unused; `month` (9-15) unused.

**3. API.** None. **4. Actions.** Print (`javascript:window.print()` 243); Download (button 249 → `downloadPDF` 87-108); `reloadPage` (112-114) unused. **5. Forms.** None.

**6. PDF / print.** `getElementById('printpagetopdf1')` (88) = `div.tm_invoice_in` (155-239) containing header, info, heading, body, sign-off, signatory **and** contact footer → `html2canvas` default → PNG → `new jsPDF({orientation:'portrait', unit:'mm', format:'a4'})` (92-96) → `addImage(…,10,10,190,h)` (103) → single page, overflow cut → `pdf.save(\`internship_completion{month}.pdf\`)` (107, literal). Print as §6 (no `@page`; `.tm_hide_print` hides buttons 242). Layout: heading `marginTop: "90px"` (200); footer block `marginTop: "300px"` (213); contact `paddingTop:'50px', paddingBottom:'30px'` (232). Same antd-colour/viewport dependence as §6.

**7. Template copy — Relieving letter.** Watermark 157-159; header 162-172 (company 167); info 173-196 (`Employee ID: ` 178 → `user.userCode`; `Employee Name:` 179 → `user.firstName` only; CIN 186; GSTIN 188); heading 200; body 202-207 (`user.titles`, `user.firstName`, `user.lastName`, `user.designation.name`, `formatDate(user.joinedDate)`, `formatDate(relievedDate)` — all on 203); "For Windzard Technologies Private Limited" 218; signer 227 (`signedBy.firstName` **twice**); literal `(Designation)` 228; contact footer 235.

VERBATIM `src/components/EmployeeRelievingLetterView.js:200-207` — sha256 (raw bytes incl. CRLF): `90bab5c9e69c98f359302bc9343bed0bd9e66dea4f27d1a4b397fe41a879bf69`

````jsx
              <h4 style={{marginTop: "90px", textAlign:"centre" }} >To Whomsoever It May Concern </h4>
              
           <p>
            This is Certify that <b>{showRecord?.user?.titles}.{showRecord?.user?.firstName} {showRecord?.user?.lastName}</b> was designated as " <b>{showRecord?.user?.designation?.name}</b> " with Windzard Ecommerce Private Limited <b> {formatDate(showRecord?.user?.joinedDate)} Till {formatDate(showRecord?.relievedDate)} </b>   </p>
                <br />
                <p>We thank you for your services to this company and wish you the best of luck in all your future endeavors</p>

                <p> <b>Best Wishes,</b> </p>
````

VERBATIM `src/components/EmployeeRelievingLetterView.js:218-228` — sha256 (raw bytes incl. CRLF): `d157112fe341afae69fa938021fb24e2105e618c887eb381a802fd6fcfeeac7c`

````jsx
                <p className="tm_mb2" style={{color:"#111111",  textAlign: 'end'}}><b className="tm_primary_color" >For Windzard Technologies Private Limited</b></p>
                <p className="tm_mb2"><b className="tm_primary_color"></b></p>
                </div>
              </div>
              <div className="tm_invoice_footer tm_type1">
                <div className="tm_left_footer" />
                <div className="tm_right_footer">
                  <div className="tm_sign tm_text_center">
                   
                    <p style={{color:"#111111",  textAlign: 'end'}}> <b> {showRecord?.signedBy?.firstName} {showRecord?.signedBy?.firstName}</b></p>
                    <p style={{color:"#111111",  textAlign: 'end'}}> <h6> (Designation)</h6></p>
````

**8. Hazards.** `javascript:` URL (243, React 19 blocks); `<meta>`/`<title>Test</title>` (145-150, React 19 hoists → title "Test"); `class=` (235); boolean `className` (199); `<p><h6>` invalid nesting (228; React DOM-nesting warning); `visible` (132); `require` (17).

**9. Quirks.** `textAlign:"centre"` (200) is invalid → heading renders left-aligned; body hard-codes "Windzard Ecommerce Private Limited" regardless of the employee's `workingFor`, while letterhead/sign-off say Windzard Technologies; no "from" before the date range ("… Limited <b> 2023-01-01 Till 2024-01-01 </b>"); dates `YYYY-MM-DD` via local-time getters (116-125); `was designated as " <b>…</b> "` (spaces inside the quotes); signer first name printed twice; `(Designation)` placeholder never bound although `signedBy.designation.name` is populated by the API.

---

#### 8. `src/components/ExperienceForm.js` (136 lines) — LIVE (not a letter)

**1. Identity.** Create/Update modal for the `Experience` lookup (name + description). `"use client"` (1). `export const ExperienceForm = ({ showForm, setShowForm, experienceRecord, reloadData })` (13). Imported by `src/app/experiences/page.js:4` (named import), rendered :151-156. Not dead.

**2. Libraries.** antd (3): `Modal`×1, `Form`×1, `Form.useForm`×1 (instance **not** passed to `<Form>` → antd "not connected" warning), `Form.Item`×3, `Input`×2, `Row`×1, `Col`×3, `Button`×2, static `message.success`×2 (42, 63); `Select` imported + `Option` destructured (20) unused. `useRouter, useParams` from `next/navigation` (5) — `router` (14) unused, `useParams` unused. redux `useSelector/useDispatch`, `SetLoading`, `Loader` (6-9).

**3. API.**

| Method | Endpoint | When | Body | Lines |
|---|---|---|---|---|
| PUT | `/api/experiences` | Submit when `experienceRecord` truthy | `{name, description, _id}` | 31-55 |
| POST | `/api/experiences` | otherwise | `{name, description}` | 56-78 |

Mechanism: `dispatch(SetLoading(true))` → `await axios…then(setShowForm(false); message.success(response.data.message); reloadData())` → `finally SetLoading(false)`. Errors only `console.log` (50, 72) — **no user feedback on failure**.

**4. Actions.** Create / update; Cancel (122) → `window.location.reload()` (21-24).

**5. Form & fields** (`<Form layout="vertical" initialValues={experienceRecord} onFinish={onFinish}>` 97-102; Modal `open={showForm}` width 400, title `experienceRecord ? "Update  Experience" : "Create Experience"` (85, double space))

| # | Label | name | Input | Validation today | KIND | Red flags |
|---|---|---|---|---|---|---|
| 1 | `"Name"` (108) | `name` | antd Input | none | free text | no required, no cap, no trim; experience bands may contain digits ("0-1 Years") so a person-name filter is wrong |
| 2 | `"Description"` (113) | `description` | antd Input (single-line) | none | notes | no cap |

Other copy: `Submit` (120), `Cancel` (123). Empty `<Col span={24}>` (105-106).

**6/7.** No PDF, no template copy.

**8. Hazards.** `window.location.reload` (22); unused `useRouter/useParams` (5, 14) — harmless in Next 15/16 client components; static `message`. Modal `width={400}` with inner `w-[1420px]` (96) → overflow.

**9. Quirks.** experiences page never clears `experienceRecord` → after one Edit, "Add Experience" opens **Update** mode and PUTs over the last record. Errors are silent.

---

#### 9. `src/components/Old_InterViewForm.js` (303 lines) — DEAD

**1. Identity.** Despite the name, a **payslip** viewer (Bootstrap 5 layout), not an interview/internship letter. No `"use client"`. `export default function RelievingLetterViewForm({ showViewForm, setShowViewForm, record })` (8). No importers.

**2. Libraries.** antd `Modal`×1, `Button`×2 used (`Badge, Descriptions, Divider` unused); `DownloadOutlined` unused; html2canvas, jsPDF, `logo` (used at 188 as `src={logo}` → static-import object → broken image), `num-words` **used** (274: `numWords(record?.netEarnings).toUpperCase()`).

**3. API.** None. **4. Actions.** Download PDF (289 → `generatePDF` 40-56), Cancel (294 → `window.location.reload()` 62-64). **5. Forms.** None.

**6. PDF.** `new jsPDF("landscape")` (41; default unit mm, A4) → `html2canvas(pdfContentRef.current)` (47; ref on `.container` 84) → `toDataURL("image/jpeg", 1.0)` → `addImage(…,"JPEG",10,10,280,200)` (51; fixed box, aspect distorted) → `pdf.save(\`payslip_${month}.pdf\`)` (54; month from `record.payslipDateAndTime`). Injects `<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.0.1/dist/css/bootstrap.min.css">` into the modal (79-82) → Bootstrap globally while open.

**7. Copy.** Payslip, not a letter: 87-91 heading; fields `user.userCode, firstName, role, location, department, shift, esiNumber, pfNumber, bankName, accountNumber`, `basics, hra, conveyance, telephone, otherAllowance, stipend, lossOfPayDays, lossOfPay, esi, tdsPercentage, tdsCalculation, totalEarnings, totalDeductions, netEarnings`; "For Business Name" / "Authorised Signatory" (281-282).

VERBATIM `src/components/Old_InterViewForm.js:87-91` — sha256 (raw bytes incl. CRLF): `26f78ff2df8361f2d8c21ad60d511bef512bce93950238ba64719d88c4c81bed`

````jsx
                <div className="text-center lh-1 mb-2">
                  <h6 className="fw-bold">Payslip</h6>{" "}
                  <span className="fw-normal">
                    Payment slip for the month of {month} 
                  </span>
````

**8/9.** `visible` (71); `<link>` in body (React 19 does not hoist a stylesheet link without `precedence`); `style={{color:"bg-red-600 !important"}}` (294, invalid). Delete in rebuild.

#### 10. `src/components/Old_RelievingLetterViewForm.js` (303 lines) — DEAD

Byte-identical to §9 (md5 `5f1cdb5fd525947f0b785d0d960c2eb5`, `diff` empty). Same export name `RelievingLetterViewForm`, same payslip content, same landscape JPEG PDF (`payslip_${month}.pdf`, line 54). No importers. Delete in rebuild.

---

#### 11. `src/components/ViewInternshipLetter/page.js` (584 lines) — LIVE

**1. Identity.** Internship **joining** ("SUB: INTERNSHIP OFFER OF APPOINTMENT") and **completion** ("SUB: INTERNSHIP COMPLETION LETTER") letter viewer with Download PDF (Print is a no-op). **It is a component named `page.js` inside `src/components/` — NOT an App Router route** (routes live only under `src/app/**/page.js`); keep it out of `app/` and rename in the rebuild. No `"use client"`. `export default function ViewIntershipLetter({ showViewForm, setShowViewForm, showRecord })` (11, "Intership" typo). Imported by internships/page.js:6, rendered :224-230; opened by the row view button (internships/page.js:153: `setShowRecord(record); setShowViewForm(true)`).

**2. Libraries.** antd `Modal, Badge, Descriptions, Button, Divider` (2) — only `Modal`×1 used; `DownloadOutlined` (3) unused; html2canvas (4), jsPDF (5); `logo` from `public/assets/images/agency/logo.png` (6) unused; `import './style.css'` (7) global CSS; `formatDate` (8; moment-based) imported but used only in commented code (92); `formatDateAlphabetic` (9) used — `new Date(s).toLocaleDateString(undefined, {year:'numeric', month:'long', day:'numeric'})` (helpers/dateAndTimeFormatting.js:44-47). No num-words.

**3. API.** None (record from GET /api/internships: `user` populated with `userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber joinedDate isAdmin isActive role basicSalary hra conveyance telephoneAllowance otherAllowance stipend" ` — **note the stray `"` after `stipend`** in src/app/api/internships/route.js:17 — plus `designation`, `workLocation`; `signedBy` `firstName lastName email`; `department` full doc).

**4. Actions.** Download PDF (onClick on the inner `<span>` at 568); Print `<a href="#" className="print-btn">` (490) has **no handler → does nothing**. No close/reload buttons (Modal ✕ only).

**5. Forms.** None.

**6. PDF / print pipeline.**
* Capture root: `pdfContentRef` on `div.invoice-container` (53) → header, date block, letter body, signature, red contact bar **and the "Note:" section** (414-480; `d-print-none` hides it only for `window.print`, html2canvas still captures it).
* `html2canvas(content)` default options (18) → `toDataURL('image/png')` (19).
* `new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })` (21-25).
* `pdfWidth = pageWidth` (210 mm), height proportional; `addImage(imgData,'PNG',0,0,pdfWidth,pdfHeight)` (27-30) → full-bleed, no margins, **single page; anything below 297 mm is cut**.
* `pdf.save(\`internship_completion{month}.pdf\`)` (32) → literal filename `internship_completion{month}.pdf` for both joining and completion (`month` is not even defined in this file; it's literal text, so no ReferenceError).
* Trigger is the `<span>` (568) inside `<a className="download-btn" id="generatePDF">` (531): clicks on the green padding outside the text do nothing.
* Button bar (488-571) is outside the capture root → not in the PDF.
* Width: `.invoice-container` max-width 880px, padding 30px 15px (style.css:282-286) inside antd Modal width 1200 → ≈880 CSS px wide; narrower viewports shrink the modal → different wrapping in the PDF; resolution = devicePixelRatio.
* No `@page`; style.css only has `@media print { .d-print-none { display:none!important } }` (539-543).
* Styling: header `.ecommerce-header` flex, bg #12151C, padding 30px 50px (style.css:316-322) with logo 110×110 and white right-aligned `h5`/`p` (72-74); date label `.font-md` 16px/700 #12151C, date value `h2.color-pink.font-lg` #E11D48 20px/700; signer `h6.color-pink.font-lg`, "Authorised Signatory" `h3.font-md-grey` 16px/400; contact bar `.agency-contact-sec.bg-pink` #E11D48, padding 15px 50px, inline `marginTop:'150px'` (326), white 18px `.font-18`; letter paragraphs inline `marginTop:"20px"`; headings `h4` centred with 50px margins inside `<u>`. Body text colour comes from the antd Modal reset (style.css would otherwise make it #ffffff). Unclassed text uses Poppins (globals.css `*`), classed text uses Inter.
* Watermarks (135-144, 178-187): inline `position:absolute; top/left 50%; translate(-50%,-50%); opacity 0.3; zIndex -1` + `<img src="assets/windzardtech.png">`; positioned against `.invoice-content-wrap` (relative, white background) → with `z-index:-1` it most likely paints **under** that white background (invisible on screen and in the PDF) — verify visually before deciding to reproduce.

**7. Template copy.**
* Letterhead 56-78: logo 62; company name 72; tagline 73; address 74.
* Date block 117-127: `Date:` (119), `formatDateAlphabetic(showRecord?.createdAt)` (121; letter date = record creation date, viewer-locale formatted), `Chennai, Tamilnadu` (124).
* **Joining** (rendered only when `internshipLetterType === "joining"`) 134-174: heading 146; salutation 147 (`user.titles`, `user.firstName`, `user.lastName`, `registerNumber`); paragraphs 149-171 (`department.name` 149; `workingFor` 149, 154, 170; `formatDateAlphabetic(user.joinedDate)` 154; `totalSalary` 161 = line 35 sum of `Number(user.basicSalary|hra|conveyance|telephoneAllowance|otherAllowance|stipend)`); sign-off `For {workingFor}` 173.
* **Completion** (`internshipLetterType === "completion"`) 177-211: heading 189; body 192-207 (`user.titles/firstName/lastName`, `institutionName` 192; `registerNumber`, `workingFor`, `formatDateAlphabetic(user.joinedDate)`, `formatDateAlphabetic(completionDate)` 193; `department.name` 197); sign-off `For {workingFor}` 210.
* Signature 306-322: `{signedBy.firstName} {signedBy.lastName}` (317) + `Authorised Signatory` (320; designation commented at 319).
* Contact bar 326-412: phone text 369 (href `tel:12345678899` at 368 does not match), email 406-408.
* Note 469-474.

VERBATIM `src/components/ViewInternshipLetter/page.js:72-74` — sha256 (raw bytes incl. CRLF): `b820ba218326def0d1f2cf7a442e7141df37e247f5fb62795c782498d597ca9e`

````jsx
                <h5 style={{color:"white", textAlign:"right"}} >WINDZARD TECHNOLOGIES PRIVATE LIMITED</h5>
                <p style={{color:"white", textAlign:"right"}}>"The Art of Software Development”</p>
                <p style={{color:"white", textAlign:"right"}}>No 7, 3rd Floor Meddavakkam Tank Road, Kelly’s, Chennai – 600 010</p>
````

VERBATIM `src/components/ViewInternshipLetter/page.js:119-124` — sha256 (raw bytes incl. CRLF): `d312644fc5af13eb206baff33433b8d15dd0b1a49f57716f72bf1c4bcc104f81`

````jsx
                  <p className="font-md color-light-black">Date:</p>
                  <h2 className="color-pink font-lg pt-10">
                  {formatDateAlphabetic(showRecord?.createdAt)}
                  </h2>
                  <p className="font-md-grey color-light-black pt-10">
                  Chennai, Tamilnadu
````

VERBATIM `src/components/ViewInternshipLetter/page.js:146-173` — sha256 (raw bytes incl. CRLF): `8c142630d8586f35f07c7fc35e98a0151afd57e934ae5c5743b154d556ceaf21`

````jsx
                 <u> <h4  style={{textAlign:"center", marginTop:"50px", marginBottom:"50px"}}>SUB: INTERNSHIP OFFER OF APPOINTMENT</h4> </u>
                 <p style={{marginTop:"20px"}}>Dear {showRecord?.user?.titles}.{showRecord?.user?.firstName} {showRecord?.user?.lastName} <b>[Roll No:  { showRecord?.registerNumber} ] </b>,</p>

                 <p style={{marginTop:"20px"}} >We are pleased to offer you the position of <b>{showRecord?.department?.name}</b> for 3 months at <b>{showRecord?.workingFor}, Chennai Branch,</b> we believe your skills and 
                    experience are suitable to work in our organization.
                </p>

                <p style={{marginTop:"20px"}} >
                    1.Your commencement of employment will be effective with  <b>{showRecord?.workingFor}</b> from <b> {formatDateAlphabetic(showRecord?.user?.joinedDate)}.</b>
                </p>
                <p style={{marginTop:"20px"}} >
                2.The working days will be started from Monday to Saturday. The working hours would be 
                Full-Time.
                </p>
                <p style={{marginTop:"20px"}} >
                3. Your monthly stipend will be <b>Rs.{totalSalary}/- per month,</b> you will receive a variable 
                number of incentives based on your performance. After the completion of your target.
                </p>
                <p style={{marginTop:"20px"}} >
                4. The certificates and the documents produced by you will be subjected to verifications and 
                in case of any discrepancies found during the scrutiny of the documents, the offer extended 
                by the Company shall stand automatically withdrawn.
                </p>
                <p style={{marginTop:"20px"}} >
                We welcome you and we are confident that you will contribute in building <b>{showRecord?.workingFor}</b> into a world-class organization.
                </p>

              <b>  <p style={{marginTop:"20px"}}>For {showRecord?.workingFor}</p> </b>
````

VERBATIM `src/components/ViewInternshipLetter/page.js:189-210` — sha256 (raw bytes incl. CRLF): `75a69a4decccabdef277d87373cfad30480cd83bf7a0e9a5bf46f32d14171cc9`

````jsx
                 <u> <h4  style={{textAlign:"center", marginTop:"50px", marginBottom:"50px"}}>SUB: INTERNSHIP COMPLETION LETTER</h4> </u>
               

                 <p style={{marginTop:"20px"}} >We are glad to inform you that <b>{showRecord?.user?.titles}.{showRecord?.user?.firstName} {showRecord?.user?.lastName}</b> of from <b> {showRecord?.institutionName} </b>, with Register Number: 
                 <b> {showRecord?.registerNumber} </b>, has successfully completed his internship at <b>{showRecord?.workingFor} </b> from  <b>{formatDateAlphabetic(showRecord?.user?.joinedDate)} to {formatDateAlphabetic(showRecord?.completionDate)}.</b>
                </p>

                <p style={{marginTop:"20px"}} >
                During his internship, he was exposed to the various activities under the <b>{showRecord?.department?.name} </b>,
                </p>
                <p style={{marginTop:"20px"}} >
                We found him extremely inquisitive and hard working. He was very much 
                interested to learn the functions of our core division and willing to put his 
                efforts and get into the depth of the subject to understand it better.
                </p>
                <p style={{marginTop:"20px"}} >
                His association with us was very fruitful and we wish him all the best in his future 
                endeavours.
                </p>
               

              <b>  <p style={{marginTop:"120px"}}>For {showRecord?.workingFor}</p> </b>
````

VERBATIM `src/components/ViewInternshipLetter/page.js:317-320` — sha256 (raw bytes incl. CRLF): `9835fc70ae150968e3f180eb83d101126ed9fd9a6d6beddd743d72153045679e`

````jsx
               <h6  className="color-pink font-lg pt-10">  {showRecord?.signedBy?.firstName} {showRecord?.signedBy?.lastName} </h6>
                <h3 className="font-md-grey color-light-black">
                {/* ({showRecord?.user?.designation?.name}) */}
                Authorised Signatory
````

VERBATIM `src/components/ViewInternshipLetter/page.js:368-370` — sha256 (raw bytes incl. CRLF): `5ac8e78e9563e7ef3c898be6a1f373aab3e0687e7cb023d5e4c7fb106d07a71c`

````jsx
                  <a href="tel:12345678899" className="font-18">
                  +91 9150656757
                  </a>
````

VERBATIM `src/components/ViewInternshipLetter/page.js:469-473` — sha256 (raw bytes incl. CRLF): `33293184c3969a01335b4b6bd07e47ee522f7bb325829f8887b582bfae27949b`

````jsx
      <span className="font-md color-light-black">Note:</span>
    </div>
    <h3 className="font-md-grey color-grey note-desc">
      This is computer generated receipt and does not require physical
      signature.
````

VERBATIM `src/components/ViewInternshipLetter/page.js:32-32` — sha256 (raw bytes incl. CRLF): `fda1e195344c9c9e8d58483f97038ec8afc95d7377ec4ecf1881cdd54f3bea95`

````jsx
        pdf.save(`internship_completion{month}.pdf`);
````

**8. Hazards.** Misleading `page.js` filename (see 1); global CSS import from a component (7) leaks app-wide (§13); `visible` (42) / `destroyOnClose` (48); `formatDateAlphabetic` → `toLocaleDateString(undefined, …)` gives viewer-locale-dependent letter dates ("January 26, 2024" vs "26 January 2024") and would mismatch if ever server-rendered; relative image URLs (62, 143, 186) break under nested routes; `<a href="ecommerce_invoice.html">` around the logo (60) navigates to a 404 on click; `href="#"` print (490). No `javascript:` URL, no `<meta>/<title>`, no window/document at render.

**9. Quirks.** `totalSalary` very likely renders `NaN` ("Rs.NaN/- per month,") because the API never returns `stipend` (stray `"` in the select string, internships/route.js:17) — verify with live data; also NaN whenever any salary component is missing. "for 3 months", "Monday to Saturday", "Full-Time" hard-coded; completion letter hard-codes he/his/him; "of from" typo; `[Roll No:  {` double space; `<b>  <p>For …</p> </b>` (173, 210) block inside inline; letter body absent when `internshipLetterType` is unset/`"nil"`; ids `download_section`, `invo_header`, `ecommerce_invoice`, `agency_bottom`, `generatePDF` and SVG clipPath ids `clip0_6_94`, `clip0_6_108`, `clip0_8_240`, `clip0_10_61`, `clip0_5_246` duplicate those in payslipTemplate.js; Note text says "receipt" (template leftover).

---

#### 12. `src/components/ViewInternshipLetter/payslipTemplate.js` (535 lines) — DEAD

**1. Identity.** Despite its name it renders **neither a payslip nor a letter**: it is the untouched vendor "Digital Invoica" e-commerce **INVOICE demo** (style.css header credits "Project:Digital Invoica / Author: The_Krishna") with hard-coded placeholder data — "INVOICE", "#DI56789", "15/12/2024", "Jordon Smith", "Digital Invoico Restaurant", items "Men Sunglasses", "Casual Half Shirt", "Realme c25 Phone", "In-Ear Headphone", totals $3500.00/$630.00/- $130.00/$4000.00, "Credit Card **928", "TD23651456", signature image + "Priyanka S" "(Head Human Resources)", "+1 234 567 8899", "contact@invoice.com". `showRecord` is never read. No `"use client"`. `export default function ViewIntershipLetter({ showViewForm, setShowViewForm, showRecord })` (9). No importers.

**2. Libraries.** antd `Modal`×1 used (others unused), `DownloadOutlined` unused, html2canvas, jsPDF, unused `logo` (6), `./style.css` (7).

**3. API.** None. **4. Actions.** Print (`javascript:window.print()` 374), Download (span 452). **5. Forms.** None.

**6. PDF.** Same code as page.js (14-31) but `pdfContentRef` is **never attached** to any element (51 has no `ref`) → `html2canvas(null)` rejects → Download is broken. Filename literal `internship_completion{month}.pdf` (30).

**7. Copy.** Demo invoice only (lines 68-278, 325, 363, 512-515).

VERBATIM `src/components/ViewInternshipLetter/payslipTemplate.js:68-68` — sha256 (raw bytes incl. CRLF): `5cbb0153dd7a273ea1b21f128af4a47d63af22a538d2caf3b49694b8b6a948f9`

````jsx
                <h1 className="ecommerce-txt">INVOICE</h1>
````

**8. Hazards.** `javascript:` URL (374); `assets/images/signature/sign.svg` (267) vs on-disk `Sign.svg`; relative image paths (60, 267). Delete in rebuild.

---

#### 13. `src/components/ViewInternshipLetter/style.css` (593 lines) — LIVE (via page.js)

**What it styles.** Vendor "Digital Invoica" theme CSS (header comment 1-40; table of contents lists 19 invoice variants, only "Default", "Header", "Ecommerce" and "Agency" sections are present). Used by page.js classes: `.invoice_wrap.ecommerce`, `.invoice-container` (max-width 880px; margin 0 auto; padding 30px 15px — 282-286), `.invoice-content-wrap` (bg white; relative; 276-281), `.ecommerce-header` (flex, space-between, bg #12151C, padding 30px 50px — 316-322), `.container` (max-width 850px; padding 0 50px — 271-275), `.invoice-owner-conte-wrap` (flex space-between — 402-406), `.invo-pay-to-wrap` (text-align right — 215-217), `.signature-wrap`, `.agency-contact-sec` (padding 15px 50px; margin-top 40px — 470-473), `.bg-pink` #E11D48 (323-325), `.invoice-header-contact` / `.invo-cont-wrap` / `.invo-social-name` (460-476), `.agency-bottom-content` (bg #F8F9FD, radius 0 0 20px 20px, padding 30px 0 0 — 477-481), `.invo-buttons-wrap` (centred pill, white, shadow — 486-498), `.print-btn` #EF4444 (504-511), `.download-btn` #00D061 (517-526), `.invo-note-wrap/.note-title` (527-538), typography `.font-sm` 14/400 #505050, `.font-sm-500`, `.font-md` 16/700, `.font-md-grey` 16/400, `.font-18` 18/400 #FFF, `.font-lg` 20/700 (90-163), colours `.color-light-black` #12151C, `.color-grey` #505050, `.color-pink` #E11D48 (164-202), spacing `.pt-10` 10px, `.pt-20` 20px, `.pt-40` 40px (203-235). Fonts: `font-family: Inter` in classes (not loaded by this file; Inter comes from layout.css `@import` / next/font); body `'Inter', sans-serif`.
**Print / page rules.** Only `@media print { .d-print-none { display: none!important; } }` (539-543). **No `@page`, no mm sizes, no A4 widths** — the only fixed widths are px max-widths (880/850/750 px).
**Watermark.** `.watermark` (588-594: absolute, centred, opacity 0.3, no rotation) — **collides with layout.css `.watermark`** (opacity 0.1, rotated -45°, z-index -1). page.js does not use the class, but once this file has loaded, the tm_ letters' watermark (EmployeeOfferLetterView/EmployeeRelievingLetterView) changes to opacity 0.3 and loses its rotation — so the offer/relieving watermark depends on whether /internships was visited earlier in the SPA session.
**Global leakage (rebuild must scope this).** Plain global CSS imported from a component: `html` (44-47), `body {background:#F8F9FD; color:#ffffff; font-family:'Inter'; margin:0}` (48-59), `h1…h6, p {margin:0; padding:0}` (60-69 — removes layout.css paragraph/heading spacing app-wide, incl. the tm_ letters), `*, ::after, ::before {box-sizing:border-box}` (70-72), `a {outline:none; text-decoration:none; cursor:pointer}` (73-77), and utilities that **collide with Tailwind class names**: `.container` (271), `.text-right/.text-center/.text-left` with `!important` (236-244), `.pt-10` = 10px (Tailwind = 2.5rem) (203), `.pt-20`, `.pt-40`, `.pt-0`, `.pl-10`/`.pr-10` `!important` (218-223), `.pr-20`, `.bg-black` #12151C, `.bg-red`, `.bg-green`, `.bg-yellow`, `.bg-blue`, `.d-none`, `.padding`, `.width-50`. Lines 2-41 are a comment banner; ~70% of the rules (agency/hotel/table variants) are unused by page.js.

---

#### Summary

##### S1. Forms and fields

| Form (file) | Status | Fields | Editable | Active validation |
|---|---|---|---|---|
| Create Internship letter (InternshipForm.js) | LIVE | 15 | 9 | none |
| Update Internship letter (InternshipEditForm.js) | LIVE | 15 | 9 | none |
| Create/Update Employee letter (EmployeeLetterForm.js) | LIVE | 14 | 5 | native `required` on Relieved Date only |
| Create/Update Experience (ExperienceForm.js) | LIVE | 2 | 2 | none |
| **Total** | 4 forms | **46 rows** (31 unique if create/edit internship are merged) | **25** (16 unique) | 1 native rule; **0 antd `rules`** |

KIND tally (46 rows): select 17 · name 9 · date 6 · notes 4 · email 3 · phone 3 · code 3 · free text 1. No amount/percent/integer/pan/ifsc/etc. inputs exist in these forms (salary amounts shown in letters are captured elsewhere — User forms).

##### S2. Consolidated red flags (file:line)

1. **`type="number"` for an identifier** (Register Number): InternshipForm.js:375, InternshipEditForm.js:438.
2. **No validation rules anywhere** (every `rules` commented or absent): InternshipForm.js:180, 340, 385-390, 401; InternshipEditForm.js:243, 403, 448-453, 464; EmployeeLetterForm.js:176, 198-203, 310; ExperienceForm.js:108-115.
3. **No caps on any text input**: InternshipForm.js:302, 365, 375; InternshipEditForm.js:365, 428, 438; EmployeeLetterForm.js:301; ExperienceForm.js:109, 114.
4. **No trim/normalisation at submit** (raw values posted): InternshipForm.js:78-100; InternshipEditForm.js:85-139; EmployeeLetterForm.js:55-95; ExperienceForm.js:28-80.
5. **Pickers outside the form store** (no required enforcement, initial `[]`, visible debug text `Selected option: …`): InternshipForm.js:182-196, 343-356, 403-417; InternshipEditForm.js:245-259, 406-419, 466-480; EmployeeLetterForm.js:178-192, 312-326.
6. **Sentinel strings postable** (`"null"`, `"nil"`): InternshipForm.js:203, 314, 393; InternshipEditForm.js:266, 377, 456; EmployeeLetterForm.js:206, 216, 255.
7. **Select `defaultValue` ignored inside named Form.Item**: InternshipForm.js:202, 313, 392; InternshipEditForm.js:265, 376, 455; EmployeeLetterForm.js:205, 215, 254.
8. **Dates**: `NaN-NaN-NaN` values (InternshipForm.js:276; InternshipEditForm.js:339); record-controlled inputs that can't be edited visibly (InternshipEditForm.js:351; EmployeeLetterForm.js:290); `toISOString()` crash on a missing date (EmployeeLetterForm.js:290); no min/max (InternshipForm.js:284-291; EmployeeLetterForm.js:284-292); local-time getters (InternshipForm.js:142-151; InternshipEditForm.js:181-190; EmployeeOfferLetterView.js:126-135; EmployeeRelievingLetterView.js:116-125); locale-dependent `toLocaleDateString(undefined, …)` in letters (ViewInternshipLetter/page.js:121, 154, 193); moment pulled in through unused helper imports (InternshipForm.js:4; InternshipEditForm.js:4; EmployeeLetterForm.js:4, 6; ViewInternshipLetter/page.js:8).
9. **Relieved Date natively required even for Offer letters**: EmployeeLetterForm.js:289.
10. **Amounts without strict numerals**: letter totals use `Number()` over String salary fields (`User.basicSalary…stipend` are `type: String`): ViewInternshipLetter/page.js:35, EmployeeOfferLetterView.js:137 (dead: InternshipViewForm.js:106); printed unformatted with "Rs."/"₹"; `stipend` missing from GET /api/internships (src/app/api/internships/route.js:17 stray `"`) → likely NaN in the joining letter.
11. **Read-only inputs showing wrong data**: EmployeeLetterForm.js:247-249 (`[object Object]`), 270-272 (raw ISO timestamp).
12. **Markup/a11y**: `<label for>` mismatch (EmployeeLetterForm.js:283); `class=` on icons; boolean `className`; `<p><h6>` (EmployeeRelievingLetterView.js:228).

##### S3. API endpoints used by these files

| Method | Endpoint | File:line | Body |
|---|---|---|---|
| GET | `/api/users/allusers` | InternshipForm.js:36; InternshipEditForm.js:36; EmployeeLetterForm.js:36 | — |
| GET | `/api/departments` | InternshipForm.js:49; InternshipEditForm.js:49 | — |
| POST | `api/internships` (relative) | InternshipForm.js:87; InternshipEditForm.js:126 | see §1.3 |
| PUT | `api/internships` (relative) | InternshipEditForm.js:108 | §1.3 + `_id` |
| POST | `api/employee-letters` (relative) | EmployeeLetterForm.js:82 | see §4.3 |
| PUT | `api/employee-letters` (relative) | EmployeeLetterForm.js:65 | §4.3 + `_id` |
| POST | `/api/experiences` | ExperienceForm.js:60 | `{name, description}` |
| PUT | `/api/experiences` | ExperienceForm.js:39 | `{name, description, _id}` |

All via axios directly (no TanStack Query, no Redux thunks). DELETEs and list GETs live in the pages, not in these components.

##### S4. antd usage totals (JSX occurrences, comments excluded)

| Component | LIVE files | DEAD files | Total |
|---|---|---|---|
| Modal | 7 | 5 | 12 |
| Form / Form.useForm | 4 / 4 | 0 | 4 / 4 |
| Form.Item | 45 | 0 | 45 |
| Input | 24 | 0 | 24 |
| Select | 17 | 0 | 17 |
| Select.Option | 44 | 0 | 44 |
| Row / Col | 6 / 38 | 0 | 6 / 38 |
| Divider | 2 | 0 (imported, never used, in 8 view files) | 2 |
| Button | 8 | 4 | 12 |
| static `message` | success 10 · error 15 · info 2 = 27 | 0 | 27 |
| Badge, Descriptions | imported, never used (8 files) | | 0 |
| Icon `DownloadOutlined` | imported, never used (8 files) | | 0 |
| Modal `visible` (deprecated) | 6 files | 5 files | 11 (ExperienceForm uses `open`) |

##### S5. PDF / print approach in 5 bullets

* **Raster screenshot**: `html2canvas(<DOM node inside the antd Modal>)` with default options (devicePixelRatio scale, no `useCORS`) → PNG data URL → `new jsPDF({orientation:'portrait', unit:'mm', format:'a4'})`.
* **Placement**: internship letter = one full-bleed image at (0,0), 210 mm wide (ViewInternshipLetter/page.js:16-33); offer = two pages (`#printpagetopdf1`, then `addPage()` + `#printpagetopdf2`) at (10,10), 190 mm wide (EmployeeOfferLetterView.js:87-120); relieving = one page at (10,10), 190 mm (EmployeeRelievingLetterView.js:87-108). Height is proportional; nothing paginates or checks overflow (content > page is cut).
* **Filename** is the literal string `internship_completion{month}.pdf` for every letter type (missing `$`).
* **Print** = `window.print()` of the whole app page via `href="javascript:window.print()"` (offer/relieving; blocked by React 19) or a dead `href="#"` (internship letter); only `.tm_hide_print`/`.d-print-none` are hidden; no `@page`, no print-only container, no mm layout — "fixed print layout" today is whatever the 880px-max screen layout prints as.
* **Look depends on globals**: layout.css `tm_*` theme, globals.css `*{font-family:poppins}` + `table{border…!important}`, Tailwind preflight (no list numbers), antd Modal text colour/size, the current viewport (<768px hides the letterhead band) and, for the watermark/spacing, whether ViewInternshipLetter/style.css has already been loaded. Letterhead = CSS shapes + `/uploads/windzardtech.png` (or relative `assets/windzardtech.png`); signature = typed name only.

##### S6. Template-copy location table

| Letter type | LIVE? | File | Body lines | Header / footer lines | Interpolated data |
|---|---|---|---|---|---|
| Internship joining ("SUB: INTERNSHIP OFFER OF APPOINTMENT") | LIVE | ViewInternshipLetter/page.js | 146-173 | letterhead 56-78; date 117-127; signature 306-322; contact 326-412; note 469-474 | `user.titles`, `user.firstName`, `user.lastName`, `registerNumber`, `department.name`, `workingFor`, `user.joinedDate`, `totalSalary` (user salary components), `createdAt`, `signedBy.firstName/lastName` |
| Internship completion ("SUB: INTERNSHIP COMPLETION LETTER") | LIVE | ViewInternshipLetter/page.js | 189-210 | as above | `user.titles/firstName/lastName`, `institutionName`, `registerNumber`, `workingFor`, `user.joinedDate`, `completionDate`, `department.name`, `createdAt`, `signedBy` |
| Offer letter (+ Annexure-1 compensation) | LIVE | EmployeeOfferLetterView.js | 219-262 (page 1), 274-339 (annexure) | header 170-185; info 186-215; sign-off 347-365; contact 366-370 | `letterType`, `user.userCode`, `user.firstName`(×3), `user.lastName`, `user.designation.name`, `user.workingShift`, `user.workLocation.name`, `user.joinedDate`, `basicSalary`, `hra`, `conveyance`, `telephoneAllowance`, `otherAllowance`, `stipend`, `totalSalary`, `signedBy.firstName/lastName/designation.name` |
| Relieving letter (experience certificate) | LIVE | EmployeeRelievingLetterView.js | 200-207 | header 157-172; info 173-196; sign-off 213-231; contact 232-236 | `user.userCode`, `user.firstName`, `user.titles`, `user.lastName`, `user.designation.name`, `user.joinedDate`, `relievedDate`, `signedBy.firstName`(×2) |
| Experience letter | — | **does not exist** | — | — | — |
| Old internship completion + hard-coded offer | DEAD | InternshipViewForm.js | 180-210 | 142-176, 213-237 | see §3 |
| Old combined employee letter | DEAD | EmployeeLetterViewForm.js | 217-268, 278-358 | 175-213, 361-384 | see §5 |
| Payslip (Bootstrap) ×2 identical | DEAD | Old_InterViewForm.js, Old_RelievingLetterViewForm.js | 84-287 | — | payslip fields |
| Demo invoice | DEAD | ViewInternshipLetter/payslipTemplate.js | 50-523 | — | none (hard-coded) |

##### S7. Decisions to escalate before rebuilding (do not silently "fix")

1. Debug strings `Selected option: {id}` are rendered UI text in all three forms — keep or drop?
2. Data-binding bugs that change printed letters: firstName printed twice (EmployeeOfferLetterView.js:192; EmployeeRelievingLetterView.js:227); `(Designation)` placeholder (EmployeeRelievingLetterView.js:228); hard-coded "Windzard Ecommerce Private Limited" (EmployeeRelievingLetterView.js:203); likely `Rs.NaN/-` (ViewInternshipLetter/page.js:161 + api/internships/route.js:17); title rendered as lowercase value + "." (e.g. `mr.John`, because `User.titles` stores `mr|mrs|miss|ms`).
3. Behaviour parity: Cancel = full page reload; internship Print does nothing; filename `internship_completion{month}.pdf`; Offer requires a Relieved Date; stale edit record makes "Add" update the previous record (employee letters, experiences).
4. No experience-letter template exists — confirm scope.
5. Print/PDF fidelity target: reproduce the current screenshot-in-modal output (viewport-dependent) or define a fixed A4 layout (`@page size: A4`) that renders the same copy byte-for-byte.


---

