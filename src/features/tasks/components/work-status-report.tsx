"use client";

import { useState, type ComponentType } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, Calendar, CalendarDays, ChevronDown, ChevronRight, FileText, ListChecks, Power, Target } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatRange, inRange, monthRange } from "@/features/dashboard/lib/metrics";
import { cn } from "@/lib/cn";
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

/** One pastel palette per column (headers, icon chip and count badges), with dark-theme variants. */
const PALETTES: { icon: ComponentType<{ className?: string }>; header: string; chip: string; badge: string }[] = [
  {
    icon: ListChecks,
    header: "bg-linear-to-r from-rose-100 to-rose-50 dark:from-rose-500/20 dark:to-rose-500/5",
    chip: "bg-linear-to-br from-rose-400 to-rose-500 text-white",
    badge: "bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
  },
  {
    icon: Power,
    header: "bg-linear-to-r from-orange-100 to-orange-50 dark:from-orange-500/20 dark:to-orange-500/5",
    chip: "bg-linear-to-br from-orange-300 to-orange-400 text-white",
    badge: "bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300",
  },
  {
    icon: Calendar,
    header: "bg-linear-to-r from-sky-100 to-sky-50 dark:from-sky-500/20 dark:to-sky-500/5",
    chip: "bg-linear-to-br from-sky-400 to-blue-500 text-white",
    badge: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  },
  {
    icon: Briefcase,
    header: "bg-linear-to-r from-emerald-100 to-emerald-50 dark:from-emerald-500/20 dark:to-emerald-500/5",
    chip: "bg-linear-to-br from-emerald-400 to-emerald-500 text-white",
    badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  {
    icon: Target,
    header: "bg-linear-to-r from-violet-100 to-violet-50 dark:from-violet-500/20 dark:to-violet-500/5",
    chip: "bg-linear-to-br from-violet-400 to-violet-500 text-white",
    badge: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  },
];

/** The legacy label minus its trailing " (" counter prefix */
const plain = (label: string) => label.replace(/[\s\u00a0]*\($/, "").trim();

/** A click opens the Tasks page filtered by that status (a "contains" match there). */
const tasksHref = (status: string | null) => (status === null ? "/tasks" : `/tasks?searchStatus=${encodeURIComponent(status.trim())}`);

type Range = "all" | "month" | "last";
const rangeLabels: Record<Range, string> = { all: "All time", month: "This month", last: "Last month" };

/** Each column's rows, so its header can name what it opens. */
const columnBodyId = (index: number) => `work-status-report-column-${index}`;

/** One counter row: its label, its count, and a link to the tasks behind it. */
function StatusRow({
  label,
  status,
  tasks,
  badge,
}: {
  label: string;
  status: string | null;
  tasks: Task[];
  badge: string;
}) {
  return (
    <Link
      href={tasksHref(status)}
      className="group flex items-center gap-3 rounded-lg py-3 text-ink outline-none hover:text-brand focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1 leading-snug">{plain(label)}</span>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${badge}`}>
        {countStatus(tasks, status)}
      </span>
      <ChevronRight size={14} className="shrink-0 text-muted group-hover:text-brand" aria-hidden="true" />
    </Link>
  );
}

export function WorkStatusReport() {
  const session = useSession();
  const { user } = session;
  // TK-TSK:view counts every task; otherwise the caller's own (SS-TSK)
  const allTasks = session.can("TK-TSK", "view");
  const [range, setRange] = useState<Range>("all");
  /*
   * One open/closed state per column, not one for the whole report.
   *
   * It used to be a single toggle: the report was either absent or fifty-two
   * rows of counters stacked under everything else, and finding "Interview
   * Scheduled" meant scrolling past thirty rows that were not it. Each column
   * now opens on its own, so a phone shows five headings with their totals and
   * you open the one you came for.
   *
   * CSS decides what is visible, not a media query read in JavaScript: each
   * list carries `lg:flex`, so from `lg` every column is shown whatever this
   * state says, and the server and the browser cannot render different things.
   * The headers are buttons only below `lg` for the same reason — on a wide
   * screen that would be a focusable control that does nothing.
   */
  const [openColumns, setOpenColumns] = useState<Record<number, boolean>>({});
  const isOpen = (index: number) => openColumns[index] ?? false;
  const toggleColumn = (index: number) =>
    setOpenColumns((current) => ({ ...current, [index]: !(current[index] ?? false) }));

  const url = allTasks ? "/api/tasks/taskStats" : `/api/tasks/taskStats/${user._id}`;
  const { data: all, isLoading } = useQuery({
    queryKey: ["tasks", "taskStats", url],
    queryFn: async () => (await http.get<Task[]>(url)).data ?? [],
    // not before the permissions are known, so the scope is not guessed
    enabled: session.canAny(["TK-TSK:view", "SS-TSK:view"]),
  });
  const period = range === "month" ? monthRange(0) : range === "last" ? monthRange(-1) : null;
  const tasks = all && (period ? all.filter((task) => task.createdAt && inRange(task.createdAt, period)) : all);

  return (
    <section aria-labelledby="work-status-report" className="rounded-3xl bg-surface p-4 shadow-[0_18px_50px_-30px_rgb(28_28_32/0.25)] ring-1 ring-line sm:p-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-500 dark:bg-rose-500/20 dark:text-rose-300">
            <FileText size={24} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 id="work-status-report" className="text-lg font-semibold leading-tight text-ink">
              Work Status Report
            </h3>
          </div>
        </div>
        <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Report period"
            className="flex h-10 items-center gap-2 rounded-full bg-surface px-4 text-[13px] text-ink-2 ring-1 ring-line outline-none hover:ring-brand-100 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CalendarDays size={15} aria-hidden="true" />
            {period ? formatRange(period) : rangeLabels.all}
            <ChevronDown size={14} aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={range} onValueChange={(value) => setRange(value as Range)}>
              {(Object.keys(rangeLabels) as Range[]).map((key) => (
                <DropdownMenuRadioItem key={key} value={key}>
                  {rangeLabels[key]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </header>

      {isLoading || !tasks ? (
        <p className="py-8 text-center text-[13px] text-muted" role="status">
          Loading...
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {COLUMNS.map((column, index) => {
            const palette = PALETTES[index];
            const Icon = palette.icon;
            const [headLabel, headStatus] = column[0];
            // the first column keeps its "Total tasks" row; the others show their first status in the header
            const rows = index === 0 ? column : column.slice(1);
            return (
              <section key={index} aria-label={plain(headLabel)} className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-surface shadow-[0_10px_30px_-20px_rgb(28_28_32/0.3)] ring-1 ring-line">
                {/*
                  Two headers, one per breakpoint, because they do different
                  jobs. Below `lg` the header opens the column — a phone needs
                  these counters foldable far more than it needs a sixth way to
                  reach /tasks. From `lg` nothing folds, so it stays the link it
                  has always been.
                */}
                <button
                  type="button"
                  onClick={() => toggleColumn(index)}
                  aria-expanded={isOpen(index)}
                  aria-controls={columnBodyId(index)}
                  className={`flex w-full items-center gap-3 px-3.5 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:hidden ${palette.header}`}
                >
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${palette.chip}`}>
                    <Icon className="size-[18px]" />
                  </span>
                  <h4 className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-ink">
                    {index + 1}. {plain(headLabel)}
                  </h4>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${palette.badge}`}>
                    {countStatus(tasks, headStatus)}
                  </span>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className={cn("shrink-0 text-ink-2 transition-transform", isOpen(index) && "rotate-180")}
                  />
                </button>
                <Link
                  href={tasksHref(headStatus)}
                  className={`hidden items-center gap-3 px-3.5 py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:flex ${palette.header}`}
                >
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${palette.chip}`}>
                    <Icon className="size-[18px]" />
                  </span>
                  <h4 className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-ink">
                    {index + 1}. {plain(headLabel)}
                  </h4>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${palette.badge}`}>
                    {countStatus(tasks, headStatus)}
                  </span>
                </Link>
                <ul
                  id={columnBodyId(index)}
                  className={cn(
                    "flex-1 flex-col px-3.5 pb-2 pt-1 text-[13px]",
                    isOpen(index) ? "flex" : "hidden lg:flex"
                  )}
                >
                  {/*
                    On a phone the header is a button, so the status it names
                    would otherwise have no link anywhere. Column 1 already
                    lists its own ("Total tasks"), hence `index > 0`.
                  */}
                  {index > 0 && (
                    <li className="border-b border-line lg:hidden">
                      <StatusRow label={headLabel} status={headStatus} tasks={tasks} badge={palette.badge} />
                    </li>
                  )}
                  {rows.map(([label, status]) => (
                    <li key={label} className="border-b border-line last:border-b-0">
                      <StatusRow label={label} status={status} tasks={tasks} badge={palette.badge} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
