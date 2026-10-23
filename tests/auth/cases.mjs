/**
 * The authentication and authorization case register.
 *
 * This file is the contract. It is written against the CURRENT jose
 * implementation and must produce identical results after the NextAuth
 * cut-over — that is the whole point of Phase 1. Nothing here encodes an
 * opinion about how auth is implemented, only what the API answers.
 *
 * Sources for every expectation (never guessed):
 *   src/helpers/access.ts            the PUBLIC allowlist and the employee write/delete prefixes
 *   src/server/auth/session.ts       401 unauthenticated / 403 non-admin
 *   src/server/crud/resource-route.ts  owner scoping, sanitize, admin-only POST/PUT/DELETE
 *   src/server/storage/authorize.ts  the per-module file read/delete/upload matrix
 *   src/server/http/messages.ts      the frozen message strings
 *   src/server/http/rate-limit.ts    5 failures per account, 20 per IP, 15 min window
 *
 * TIERS — what a case needs in order to run:
 *   anon      no credentials, no writes. Safe against any database, read-only.
 *   read      needs an admin and an employee session. Read-only.
 *   write     creates/updates/deletes rows. LOCAL DISPOSABLE DATABASE ONLY.
 *   limit     trips the login rate limiter. Must run last, or in its own
 *             server process — the limiter is in-memory, so a restart clears it.
 *   lifecycle needs a user's isActive/userType changed mid-session. Phase 5.
 */

export const TIERS = ["anon", "read", "write", "limit", "lifecycle"];

/**
 * Accounts created by scripts/seed.mjs. Used only against a local database.
 *
 * `negativeProbe` is a seeded staff account reserved for the wrong-password
 * cases. It exists because the login limiter counts failures PER ACCOUNT (5 per
 * 15 minutes): pointing the wrong-password cases at admin@demo.com burns the
 * bucket for the account the whole authorization matrix depends on, and the
 * matrix then silently degrades to "no session". Keep negative cases off the
 * two accounts the matrix needs.
 */
export const FIXTURE_ACCOUNTS = {
  admin: { email: "admin@demo.com", password: "Admin@123", userType: "employer" },
  employee: { email: "employee@demo.com", password: "Employee@123", userType: "employee" },
  negativeProbe: { email: "vijay.das@windzard.test", password: "Employee@123", userType: "employee" },
};

/* ------------------------------------------------------------------ *
 * A. Authentication (§10.2 of NEXTAUTH-MIGRATION-PLAN.md)
 * ------------------------------------------------------------------ */

export const authCases = [
  {
    id: "A1",
    title: "Valid admin login issues a hardened session cookie",
    tier: "read",
    role: "anon",
    request: { method: "POST", path: "/api/users/login", bodyFrom: "admin" },
    expect: {
      status: 200,
      message: "Login successful",
      // §8.2: httpOnly, sameSite=lax, maxAge=86400; secure only in production
      cookie: { httpOnly: true, sameSite: "lax", maxAge: "86400", path: "/" },
    },
  },
  {
    id: "A2",
    title: "Valid employee login; session carries the employee role",
    tier: "read",
    role: "anon",
    request: { method: "POST", path: "/api/users/login", bodyFrom: "employee" },
    expect: { status: 200, message: "Login successful" },
    // the role itself is asserted indirectly by the §10.3 matrix, since the
    // token is opaque to the client by design
  },
  {
    id: "A3",
    title: "Wrong password for a real account",
    tier: "read",
    role: "anon",
    // the reserved probe account, NOT admin@demo.com — see FIXTURE_ACCOUNTS
    request: { method: "POST", path: "/api/users/login", body: { email: "vijay.das@windzard.test", password: "WrongPassword!1" } },
    expect: { status: 401, message: "Invalid email or password" },
  },
  {
    id: "A4",
    title: "Unknown email answers IDENTICALLY to A3 (no account enumeration)",
    tier: "read",
    role: "anon",
    request: { method: "POST", path: "/api/users/login", body: { email: "no-such-user@demo.com", password: "WrongPassword!1" } },
    expect: { status: 401, message: "Invalid email or password", sameAs: "A3" },
  },
  {
    id: "A5",
    title: "Inactive account with the CORRECT password is refused",
    tier: "write", // needs a deactivated fixture user
    role: "anon",
    request: { method: "POST", path: "/api/users/login", bodyFrom: "inactive" },
    expect: { status: 403, message: "User is inactive , please contact admin" },
    note: "exact spacing before the comma is part of the contract",
  },
  {
    id: "A6",
    title: "Mixed-case email of a lower-cased account still signs in",
    tier: "read",
    role: "anon",
    request: { method: "POST", path: "/api/users/login", body: { email: "ADMIN@Demo.com", password: "Admin@123" } },
    expect: { status: 200, message: "Login successful" },
  },
  {
    id: "A7",
    title: "Regex metacharacters in the email are escaped, not executed",
    tier: "anon",
    role: "anon",
    request: { method: "POST", path: "/api/users/login", body: { email: ".*@demo.com", password: "irrelevant" } },
    expect: { statusIn: [400, 401], notStatus: [200, 500] },
    note: "escapeRegex in the login route; a 200 here would mean the regex matched a real account",
  },
  {
    id: "A8",
    title: "Malformed body is a 400, not a 500",
    tier: "anon",
    role: "anon",
    request: { method: "POST", path: "/api/users/login", body: { email: "not-an-email" } },
    expect: { status: 400 },
  },
  {
    id: "A9",
    title: "Empty body is a 400",
    tier: "anon",
    role: "anon",
    request: { method: "POST", path: "/api/users/login", body: {} },
    expect: { status: 400 },
  },
  {
    id: "A10",
    title: "6th failure for one account is rate limited (perAccount = 5)",
    tier: "limit",
    role: "anon",
    repeat: { failures: 6, distinctIps: true },
    request: { method: "POST", path: "/api/users/login", body: { email: "ratelimit-probe@demo.com", password: "WrongPassword!1" } },
    expect: { status: 429, message: "Too many login attempts. Please try again later.", headers: { "retry-after": "<positive-int>" } },
    note: "distinctIps proves the ACCOUNT bucket fired, not the IP bucket",
  },
  {
    id: "A11",
    title: "21st failure from one IP is rate limited (perIp = 20)",
    tier: "limit",
    role: "anon",
    repeat: { failures: 21, distinctAccounts: true },
    request: { method: "POST", path: "/api/users/login", body: { password: "WrongPassword!1" } },
    expect: { status: 429, message: "Too many login attempts. Please try again later." },
  },
  {
    id: "A12",
    title: "A correct password for an INACTIVE account does not count as a failure",
    tier: "lifecycle",
    role: "anon",
    expect: { note: "A5 repeated 6× still answers 403, never 429" },
  },
  {
    id: "A13",
    title: "Successful login resets the failure counters",
    tier: "limit",
    role: "anon",
    expect: { note: "4 failures, then success, then 4 more failures → still not 429" },
  },
  {
    id: "A14",
    title: "Logout clears the session cookie",
    tier: "read",
    role: "admin",
    request: { method: "POST", path: "/api/users/logout" },
    expect: { status: 200, message: "Logout Successfully", cookie: { value: "<cleared>", maxAge: "0" } },
  },
  {
    id: "A15",
    title: "currentuser with a valid session returns the user without the password",
    tier: "read",
    role: "admin",
    request: { method: "GET", path: "/api/users/currentuser" },
    expect: { status: 200, message: "Current user fetched successfully", bodyHasNo: ["password"] },
  },
  {
    id: "A16",
    title: "currentuser with no cookie is 401",
    tier: "anon",
    role: "anon",
    request: { method: "GET", path: "/api/users/currentuser" },
    expect: { status: 401, message: "Please log in to continue" },
    note: "the proxy answers before the route; the route's own 401 message differs and is covered by A17",
  },
  {
    id: "A17",
    title: "A tampered session cookie reads as no session",
    tier: "anon",
    role: "anon",
    cookie: { token: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZWFkYmVlZmRlYWRiZWVmZGVhZGJlZWYifQ.tampered-signature" },
    request: { method: "GET", path: "/api/users/currentuser" },
    expect: { status: 401 },
  },
  {
    id: "A18",
    title: "A structurally invalid cookie reads as no session",
    tier: "anon",
    role: "anon",
    cookie: { token: "not-a-jwt-at-all" },
    request: { method: "GET", path: "/api/users/currentuser" },
    expect: { status: 401 },
  },
  {
    id: "A19",
    title: "An expired but correctly signed token is refused",
    tier: "anon",
    role: "anon",
    cookie: { token: "<expired-fixture>" },
    request: { method: "GET", path: "/api/users/currentuser" },
    expect: { status: 401 },
    note: "fixture minted by tests/auth/fixtures/mint-expired.mjs using jwt_secret",
  },
  {
    id: "A20",
    title: "Password change requires the current password",
    tier: "write",
    role: "employee",
    request: { method: "POST", path: "/api/users/change-password", body: { currentPassword: "WrongPassword!1", newPassword: "Brand@New123" } },
    expect: { status: 400, message: "Current password is incorrect" },
  },
  {
    id: "A21",
    title: "Password change rejects reusing the current password",
    tier: "write",
    role: "employee",
    request: { method: "POST", path: "/api/users/change-password", body: { currentPassword: "Employee@123", newPassword: "Employee@123" } },
    expect: { status: 400, message: "New password must be different from the current one" },
  },
  {
    id: "A22",
    title: "NextAuth's own endpoints must not be blocked by the proxy",
    tier: "anon",
    role: "anon",
    request: { method: "GET", path: "/api/auth/session" },
    expect: {
      // BEFORE the migration this 401s from the proxy, which is correct today.
      // AFTER Phase 3 it must NOT 401 — the allowlist entry is the thing this
      // case exists to catch. The expectation flips deliberately; the baseline
      // records today's answer so the flip is visible and intentional.
      phase1: { status: 401 },
      phase3: { statusIn: [200, 204] },
    },
    note: "R4 in the plan: forgetting this allowlist entry kills login entirely",
  },
];

/* ------------------------------------------------------------------ *
 * B. Authorization matrix (§10.3)
 * Each row asserts the status for anonymous / employee / admin.
 * ------------------------------------------------------------------ */

export const authzMatrix = [
  { method: "GET", path: "/api/users", tier: "read", anon: 401, employee: 200, admin: 200 },
  { method: "GET", path: "/api/users/allusers", tier: "read", anon: 401, employee: 200, admin: 200 },
  { method: "GET", path: "/api/tasks", tier: "read", anon: 401, employee: 200, admin: 200, extra: "employee sees only own rows (checked in authz.test.mjs)" },
  { method: "GET", path: "/api/attendance", tier: "read", anon: 401, employee: 200, admin: 200 },
  { method: "GET", path: "/api/leave-requests", tier: "read", anon: 401, employee: 200, admin: 200 },
  { method: "GET", path: "/api/payslip-requests", tier: "read", anon: 401, employee: 200, admin: 200 },
  { method: "GET", path: "/api/departments", tier: "read", anon: 401, employee: 200, admin: 200 },
  { method: "GET", path: "/api/holidays", tier: "read", anon: 401, employee: 200, admin: 200 },
  { method: "GET", path: "/api/letter-templates", tier: "read", anon: 401, employee: 200, admin: 200 },
  { method: "GET", path: "/api/job-applications", tier: "read", anon: 401, employee: 403, admin: 200 },

  // employee WRITE prefixes (src/helpers/access.ts EMPLOYEE_WRITE)
  { method: "POST", path: "/api/tasks", tier: "write", anon: 401, employee: 200, admin: 200 },
  { method: "POST", path: "/api/leave-requests", tier: "write", anon: 401, employee: 200, admin: 200, extra: "owner forced to session user" },
  { method: "POST", path: "/api/payslip-requests", tier: "write", anon: 401, employee: 200, admin: 200 },
  { method: "POST", path: "/api/attendance", tier: "write", anon: 401, employee: 200, admin: 200 },

  // NOT in EMPLOYEE_WRITE → admin only, refused by the proxy before the route
  { method: "POST", path: "/api/departments", tier: "write", anon: 401, employee: 403, admin: 200 },
  { method: "POST", path: "/api/holidays", tier: "write", anon: 401, employee: 403, admin: 200 },
  { method: "POST", path: "/api/designations", tier: "write", anon: 401, employee: 403, admin: 200 },
  { method: "POST", path: "/api/clients", tier: "write", anon: 401, employee: 403, admin: 200 },
  { method: "POST", path: "/api/notices", tier: "write", anon: 401, employee: 403, admin: 200 },
  { method: "PUT", path: "/api/departments", tier: "write", anon: 401, employee: 403, admin: 400, extra: "admin 400 = validation, which proves it passed the auth gate" },

  // DELETE is only in EMPLOYEE_DELETE for the two request resources
  { method: "DELETE", path: "/api/departments/{{departmentId}}", tier: "write", anon: 401, employee: 403, admin: 200 },
  { method: "DELETE", path: "/api/tasks/{{taskId}}", tier: "write", anon: 401, employee: 403, admin: 200 },
  { method: "DELETE", path: "/api/leave-requests/{{ownLeaveRequestId}}", tier: "write", anon: 401, employee: 200, admin: 200 },
  { method: "DELETE", path: "/api/payslip-requests/{{ownPayslipRequestId}}", tier: "write", anon: 401, employee: 200, admin: 200 },
  { method: "DELETE", path: "/api/users/{{otherUserId}}", tier: "write", anon: 401, employee: 403, admin: 200 },

  // public allowlist — anonymous MUST pass (candidate recruitment flow)
  { method: "GET", path: "/api/public/jobs/{{openJobPublicId}}", tier: "read", anon: 200, employee: 200, admin: 200 },
  { method: "POST", path: "/api/job-applications", tier: "write", anon: 200, employee: 200, admin: 200, extra: "anonymous candidate application" },
  { method: "POST", path: "/api/users/register", tier: "write", anon: 200, employee: 200, admin: 200, extra: "anonymous sign-up lands isActive:false" },
  { method: "POST", path: "/api/users/logout", tier: "anon", anon: 200, employee: 200, admin: 200 },
];

/* ------------------------------------------------------------------ *
 * C. Row-level and field-level scoping (§10.3, beyond status codes)
 * ------------------------------------------------------------------ */

export const scopingCases = [
  {
    id: "S-OWN-1",
    title: "Employee GET /api/tasks returns only their own rows",
    tier: "write",
    assert: "every returned row's assignedTo equals the employee's _id",
  },
  {
    id: "S-OWN-2",
    title: "Employee cannot widen their task list with searchAssignedTo",
    tier: "write",
    assert: "GET /api/tasks?searchAssignedTo=<adminId> still returns only own rows",
    note: "blueprint §8.2 — this was an actual escalation in the legacy app",
  },
  {
    id: "S-OWN-3",
    title: "Employee POST /api/leave-requests cannot set the owner field",
    tier: "write",
    assert: "body with another user's id stores the SESSION user's id",
  },
  {
    id: "S-OWN-4",
    title: "Employee PUT on their own leave request cannot set admin fields",
    tier: "write",
    assert: "approval/status fields are stripped (sanitize), request still 200",
  },
  {
    id: "S-OWN-5",
    title: "Employee PUT on someone else's leave request is 403",
    tier: "write",
    assert: "403 'You do not have permission to do this'",
  },
  {
    id: "S-OWN-6",
    title: "Employee PUT /api/users/register on own record touches only SELF_FIELDS",
    tier: "write",
    assert: "userType/isActive/isAdmin/password in the body are ignored",
    note: "the privilege-escalation path that matters most for requirement 5",
  },
  {
    id: "S-OWN-7",
    title: "Employee PUT /api/users/register with another user's _id is 403",
    tier: "write",
    assert: "403 before any id-format validation",
  },
  {
    id: "S-OWN-8",
    title: "Admin cannot delete their own account",
    tier: "write",
    assert: "'You cannot delete your own account'",
  },
];

/* ------------------------------------------------------------------ *
 * D. Document-level file access (§10.4)
 * Asserted against the signing route, which authorizes each key individually.
 * ------------------------------------------------------------------ */

export const fileAclMatrix = [
  { module: "job-applications", anon: "deny", employeeOther: "deny", employeeOwner: "deny", admin: "allow" },
  { module: "user-documents", anon: "deny", employeeOther: "deny", employeeOwner: "deny", admin: "allow" },
  { module: "employee-letters", anon: "deny", employeeOther: "deny", employeeOwner: "allow", admin: "allow" },
  { module: "payslips", anon: "deny", employeeOther: "deny", employeeOwner: "allow", admin: "allow" },
  { module: "user-photos", anon: "deny", employeeOther: "allow", employeeOwner: "allow", admin: "allow" },
  { module: "tasks", anon: "deny", employeeOther: "allow", employeeOwner: "allow", admin: "allow" },
  { module: "notices", anon: "deny", employeeOther: "allow", employeeOwner: "allow", admin: "allow" },
  { module: "events", anon: "deny", employeeOther: "allow", employeeOwner: "allow", admin: "allow" },
  { module: "sales-tasks", anon: "deny", employeeOther: "allow", employeeOwner: "allow", admin: "allow" },
];

export const fileWriteCases = [
  { id: "F-DEL", title: "Delete is admin-only for every module", tier: "write", assert: "employee DELETE /api/files/<key> is 403 for all 9 modules" },
  { id: "F-UP-1", title: "Employee cannot upload as another ownerId", tier: "write", assert: "ownerId is pinned to the session user" },
  { id: "F-UP-2", title: "Employee cannot upload into user-documents", tier: "write", assert: "refused for user-documents, employee-letters, payslips" },
  { id: "F-UP-3", title: "Admin may upload on behalf of another user", tier: "write", assert: "the user editor's photo/document attach still works" },
  { id: "F-UP-4", title: "Anonymous application upload is limited to one open job", tier: "write", assert: "POST /api/files/application-upload with a closed job's publicId is refused" },
];

/* ------------------------------------------------------------------ *
 * E. Session freshness (§10.5) — requirement 6 / plan §9.2
 * These FAIL by design today (24h stale window) and must pass after Phase 5.
 * ------------------------------------------------------------------ */

export const freshnessCases = [
  {
    id: "S1",
    title: "Deactivating a user revokes access on EVERY route, not just currentuser",
    tier: "lifecycle",
    today: "currentuser 401s immediately; /api/tasks keeps working until the token expires (≤24h)",
    afterPhase5: "401 within 60s everywhere",
  },
  {
    id: "S2",
    title: "Deleting a user revokes access everywhere",
    tier: "lifecycle",
    today: "same stale window as S1",
    afterPhase5: "401 within 60s everywhere",
  },
  {
    id: "S3",
    title: "Promoting employee → admin takes effect without re-login",
    tier: "lifecycle",
    today: "userType is frozen in the token for up to 24h",
    afterPhase5: "refreshed within 60s",
  },
  {
    id: "S4",
    title: "Demoting admin → employee revokes admin routes",
    tier: "lifecycle",
    today: "stale admin rights for up to 24h — the sharpest edge of requirement 6",
    afterPhase5: "403 within 60s",
  },
  {
    id: "S5",
    title: "Changing a password leaves/invalidates other sessions per the agreed policy",
    tier: "lifecycle",
    today: "other sessions survive",
    afterPhase5: "document the decision either way",
  },
];

/* ------------------------------------------------------------------ *
 * F. The unsafe role default (§9.1) — requirement 5
 * ------------------------------------------------------------------ */

export const roleDefaultCases = [
  {
    id: "R1",
    title: "A user document created without userType must NOT be an admin",
    tier: "write",
    today: "Mongoose default 'employer' makes it an admin",
    afterFix: "default 'employee'; required + enum reject a missing value",
  },
  {
    id: "R2",
    title: "Admin-created user with no userType in the body is not silently an admin",
    tier: "write",
    today: "the admin branch of POST /api/users/register spreads the body, so the default applies",
    afterFix: "userType is whitelisted and defaults to employee",
  },
  {
    id: "R3",
    title: "Anonymous self-registration creates an inactive employee",
    tier: "write",
    today: "already correct — userType employee, isActive false",
    afterFix: "unchanged (regression guard)",
  },
  {
    id: "R4",
    title: "isAdminType(undefined) is false",
    tier: "anon",
    today: "already correct — a document with no userType is not an admin server-side",
    afterFix: "unchanged (regression guard)",
  },
];

/** Everything, for the runner and for coverage counting. */
export const allGroups = {
  authentication: authCases,
  authorization: authzMatrix,
  scoping: scopingCases,
  fileAcl: fileAclMatrix,
  fileWrites: fileWriteCases,
  freshness: freshnessCases,
  roleDefault: roleDefaultCases,
};
