"use client";

import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/http";
import { useSession } from "@/features/resources/use-session";
import type { Task } from "../types";

/*
 * "Work Status Report" (legacy components/TaskCountForEmps, shown on the old
 * Home page): the total and per-status task counts. Admins count every task
 * (GET /api/tasks/taskStats), others their own (/api/tasks/taskStats/{userId}).
 *
 * Ledger #17 (Keep): each counter compares `taskStatus` with the exact legacy
 * literal below, no-break spaces, missing trailing spaces and the "Scheduleds"
 * typo included, so statuses saved under other spellings (for example the
 * lower-case names of /api/status) are not counted, exactly as before.
 * The labels are the rendered legacy text before the count.
 */
const COLUMNS: Array<Array<[label: string, status: string | null]>> = [
  [
    ["Total tasks  (", null],
    ["Pending (", "pending"],
    ["Call Unanswered\u00a0(", "Call Unanswered\u00a0"],
    ["Call Back Later (", "Call Back Later"],
    ["No Response (", "No Response"],
    ["Followup (", "Followup"],
    ["No Openings In The Location (", "No Openings In The Location"],
    ["Number Incorrect Or Not In Use (", "Number Incorrect Or Not In Use"],
    ["2nd Followup (", "2nd Followup"],
    ["3rd And Final Followup (", "3rd And Final Followup"],
    ["Joined Organisation (", "Joined Organisation"],
  ],
  [
    ["Switched Off (", "Switched Off"],
    ["Not Interested\u00a0(", "Not Interested\u00a0"],
    ["Expecting High Package (", "Expecting High Package"],
    ["Age Limit Exceeded (", "Age Limit Exceeded"],
    ["Looking For Higher Role (", "Looking For Higher Role"],
    ["Already Working (", "Already Working"],
    ["Interview Rescheduled (", "Interview Rescheduled"],
    ["Assessment Link Shared (", "Assessment Link Shared"],
    ["Assessment Completed (", "Assessment Completed"],
    ["Profile Not Suitable for the Job Role (", "Profile Not Suitable for the Job Role"],
  ],
  [
    ["Interview Scheduled (", "Interview Scheduled"],
    ["Interview\u00a0Needs To Be Scheduled\u00a0(", "Interview\u00a0Needs To Be Scheduled\u00a0"],
    ["Interview Feedback Pending (", "Interview Feedback Pending"],
    ["Interview Not Attended (", "Interview Not Attended"],
    ["Assessment Not Cleared (", "Assessment Not Cleared"],
    ["Assessment Status Pending (", "Assessment Status Pending"],
    ["Assessment Not Completed (", "Assessment Not Completed"],
    ["Assessment Cleared (", "Assessment Cleared"],
    ["Document Requested (", "Document Requested"],
    ["Interview Not Scheduleds (", "Interview Not Scheduleds"],
  ],
  [
    ["Interested in Office Work (", "Interested in Office Work"],
    ["Not Interested in Insurance\u00a0(", "Not Interested in Insurance\u00a0"],
    ["JFM (", "JFM"],
    ["Profile Duplication (", "Profile Duplication"],
    ["Resume Requested (", "Resume Requested"],
    ["No Stability in Job (", "No Stability in Job"],
    ["Document Shared (", "Document Shared"],
    ["Offer Released (", "Offer Released"],
    ["Salary Discussion Pending (", "Salary Discussion Pending"],
    ["Offer Pending (", "Offer Pending"],
    ["Resume Not Clear / Resume Non Readable (", "Resume Not Clear / Resume Non Readable"],
  ],
  [
    ["Pursuing (", "Pursuing"],
    ["Lack of Graduation\u00a0(", "Lack of Graduation\u00a0"],
    ["Did Not Join the Organization (", "Did Not Join the Organization"],
    ["Selected (", "Selected"],
    ["Rejected (", "Rejected"],
    ["Abscond (", "Abscond"],
    ["Employee Code Pending (", "Employee Code Pending"],
    ["Onboarding Processing (", "Onboarding Processing"],
    ["Onboarding Completed (", "Onboarding Completed"],
    ["Scheduled For Different Company (", "Scheduled For Different Company"],
  ]
];

export function countStatus(tasks: Task[], status: string | null) {
  return status === null ? tasks.length : tasks.filter((task) => task.taskStatus === status).length;
}

export function WorkStatusReport() {
  const { user, isAdmin } = useSession();
  const url = isAdmin ? "/api/tasks/taskStats" : `/api/tasks/taskStats/${user._id}`;
  const { data: tasks, isLoading } = useQuery({
    queryKey: ["tasks", "taskStats", url],
    queryFn: async () => (await http.get<Task[]>(url)).data ?? [],
  });

  return (
    <section aria-labelledby="work-status-report" className="rounded-3xl bg-surface p-4 ring-1 ring-line sm:p-6">
      <h3 id="work-status-report" className="mb-4 text-center text-base font-semibold text-ink">
        Work Status Report
      </h3>
      {isLoading || !tasks ? (
        <p className="py-8 text-center text-[13px] text-muted" role="status">
          Loading...
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {COLUMNS.map((column, index) => (
            <ul key={index} className="overflow-hidden rounded-2xl text-[13px] ring-1 ring-line">
              <li className="bg-brand px-4 py-2 font-semibold text-white">{index + 1}.</li>
              {column.map(([label, status]) => (
                <li key={label} className="border-t border-line px-4 py-2 text-ink">
                  {label}
                  {countStatus(tasks, status)})
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
    </section>
  );
}
