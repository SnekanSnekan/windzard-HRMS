/**
 * Hard-coded option lists from the legacy task screens, byte-for-byte (ICPR).
 * Several status values carry a no-break space ( ) or a trailing space:
 * they are stored data, so they are kept exactly (research Appendix D §1.8a).
 */
import type { SelectOption } from "@/ui/form-controls";

const NBSP = " ";

/** taskForm.js `adminStatus` = taskFormEmployee.js `allStatus` (33): the employee's status list */
export const EMPLOYEE_STATUSES = [
  `Call Unanswered${NBSP}`,
  "Call Back Later",
  "Number Incorrect Or Not In Use ",
  "Already Working",
  "No Response",
  "Followup",
  "2nd Followup",
  "3rd And Final Followup",
  "Switched Off",
  "Not Interested",
  "Expecting High Package",
  "No Openings In The Location",
  "Age Limit Exceeded",
  "Looking For Higher Role",
  "Interview Not Attended",
  "Interview Rescheduled",
  `Interview${NBSP}Needs To Be Scheduled`,
  "Interview Feedback Pending",
  `Assessment Link Shared${NBSP}`,
  "Assessment Completed",
  "Assessment Not Cleared",
  "Assessment Not Completed",
  "Assessment Status Pending",
  "Assessment Cleared",
  "Document Requested",
  "Document Shared",
  "Offer Pending",
  "Salary Discussion Pending",
  "Onboarding Processing",
  "Onboarding Completed",
  "Employee Code Pending",
  "Scheduled For Different Company",
  "Pending",
];

/** taskForm.js `allAdminStaus` = tasks/page.js `allAdminStatus` (41): the admin's status list */
export const ADMIN_STATUSES = [
  `Call Unanswered${NBSP}`,
  "Call Back Later",
  "Number Incorrect Or Not In Use ",
  "Already Working",
  "No Response",
  "Followup",
  "2nd Followup",
  "3rd And Final Followup",
  "Switched Off",
  "Not Interested",
  "Expecting High Package",
  "No Openings In The Location",
  "Age Limit Exceeded",
  "Looking For Higher Role",
  "Interview Scheduled",
  "Interview Not Attended",
  "Interview Rescheduled",
  `Interview${NBSP}Needs To Be Scheduled`,
  "Interview Feedback Pending",
  "Selected",
  "Rejected",
  "Abscond",
  `Assessment Link Shared${NBSP}`,
  "Assessment Completed",
  "Assessment Not Cleared",
  "Assessment Not Completed",
  "Assessment Status Pending",
  "Assessment Cleared",
  "Document Requested",
  "Document Shared",
  `Offer Released${NBSP}`,
  "Offer Pending",
  "Salary Discussion Pending",
  "Onboarding Processing",
  "Onboarding Completed",
  "Employee Code Pending",
  "Joined Organisation",
  "Scheduled For Different Company",
  "Interview Not Scheduled",
  "Profile Not Suitable for the Job Role",
  "Pending",
];

/* ---------- status-driven sub-forms (taskForm.js 1276-1818) ----------
 * The legacy conditions were written `a === slug || a === "Title" && (<Row/>)`,
 * so only the title-case string opened most of them (research §1.10 #1). Kept. */
export const statusShows = {
  followups: (status: string) =>
    [
      "followup",
      "FOLLOWUP",
      "Followup",
      "2nd-followup",
      "2NDFOLLOWUP",
      "2nd Followup",
      "3rd-and-final-followup",
      "3RDANDFINALFOLLOWUP",
      "3rd And Final Followup",
    ].includes(status),
  expectedHighPackage: (status: string) => status === "Expected High Package",
  noOpenings: (status: string) => status === "No Openings In The Location",
  ageLimit: (status: string) => status === "Age Limit Exceeded",
  interviewNeedsScheduling: (status: string) => status === `Interview${NBSP}Needs To Be Scheduled`,
  expectingHigherPackage: (status: string) => status === "expecting-higher-package" || status === "Expecting High Package",
  scheduledForDifferentCompany: (status: string) =>
    status === "scheduled-for-different-company" || status === "Scheduled For Different Company",
  joinedOrganisation: (status: string) => status === "Joined Organisation",
};

/* ---------- form option lists ---------- */

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** CTC band select; the legacy copies differ only in the "Nil" and "30+" labels */
export const ctcChoices = (nilLabel: string, plusLabel: string): SelectOption[] => [
  { value: "Nil", label: nilLabel },
  { value: "fresher", label: "Fresher" },
  ...range(1, 30).map((n) => ({ value: String(n), label: n === 1 ? "1 Lakh" : `${n} Lakhs` })),
  { value: "thirtyLakhsPlus", label: plusLabel },
];

export const TOTAL_YEARS: SelectOption[] = [
  { value: "Nil", label: "Nil" },
  { value: "fresher", label: "Fresher" },
  ...range(1, 20).map((n) => ({ value: String(n), label: n === 1 ? "1 Year" : `${n} Years` })),
  { value: "twentyAbove", label: "20 Years Plus" },
];

const BASE_SOURCES: SelectOption[] = [
  { value: "nil", label: "Nil" },
  { value: "hirect", label: "Hirect" },
  { value: "quiker", label: "Quiker" },
  { value: "expertai", label: "Expertai" },
  { value: "nakuri", label: "Nakuri" },
  { value: "screenshot", label: "Screenshot" },
  { value: "direct_resumes", label: "Direct Resumes" },
  { value: "referral", label: "Referral" },
  { value: "telegram", label: "Telegram" },
  { value: "social_media", label: "Social Media" },
];

/** taskForm.js (edit) "Sourced From" */
export const EDIT_SOURCES: SelectOption[] = [
  ...BASE_SOURCES,
  { value: "linkedin", label: "Linkedin" },
  { value: "phifer_database", label: "Phifer Database" },
  { value: "apna_job_portal", label: "Apna Job Portal" },
  { value: "workindia", label: "Work India" },
  { value: "foundit", label: "Foundit" },
  { value: "internshala", label: "Internshala" },
  { value: "indeed", label: "Indeed" },
  { value: "others", label: "Others (Specify)" },
];

/** taskFormEmployee.js (employee create) "Sourced From": shorter, with the "Screeshot" typo */
export const CREATE_SOURCES: SelectOption[] = [
  ...BASE_SOURCES.map((option) => (option.value === "screenshot" ? { ...option, label: "Screeshot" } : option)),
  { value: "others", label: "Others (Specify)" },
];

export const WORKING_STATUS: SelectOption[] = [
  { value: "Nil", label: "Nil" },
  { value: "fresher", label: "Fresher" },
  { value: "working", label: "Working" },
  { value: "noticePeriod", label: "Notice Period" },
  { value: "relived", label: "Relieved" },
  { value: "noJob", label: "No Job" },
  { value: "pending", label: "Pending" },
];

/* ---------- filter panel (tasks/Search/page.js) ---------- */

/** `ctc` (Search/page.js:24-91): the options display the value */
export const FILTER_CTC = ["nil", "fresher", ...range(1, 30).map(String), "thirtyLakhsPlus"];

/** `sourcedFrom` (Search/page.js:94-110); picking a name filters by its value (note " phifer_database") */
export const FILTER_SOURCES = [
  { name: "Nil", value: "nil" },
  { name: "Hirect", value: "hirect" },
  { name: "Quiker", value: "quiker" },
  { name: "Expertai", value: "expertai" },
  { name: "Nakuri", value: "nakuri" },
  { name: "Screenshot", value: "screenshot" },
  { name: "Direct Resumes", value: "direct_resumes" },
  { name: "Referral", value: "referral" },
  { name: "Telegram", value: "telegram" },
  { name: "Social Media", value: "social_media" },
  { name: "Linkedin", value: "linkedin" },
  { name: "Phifer Database", value: " phifer_database" },
  { name: "Others", value: "others" },
];
