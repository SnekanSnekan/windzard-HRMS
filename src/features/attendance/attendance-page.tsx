"use client";

import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { cn } from "@/lib/cn";
import { datedFilename } from "@/lib/csv";
import { DataTable } from "@/ui/data-table";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { FieldShell } from "@/ui/form-controls";
import { Page } from "@/ui/page";
import { useResourceList } from "@/features/resources/use-resource";
import { useSession } from "@/features/resources/use-session";
import { useCan } from "@/features/rbac/use-permissions";
import { AllAttendance } from "./all-attendance";
import { FilterDrawer } from "@/ui/filter-drawer";
import { DateRangeFilterControls, useDateRangeFilter } from "./date-range-filter";
import { userAttendanceColumns } from "./columns";
import type { AttendanceUser } from "./types";
import { attendanceEndpoints, useAttendanceList } from "./use-attendance";

const views = ["all", "today", "month"] as const;
type View = (typeof views)[number];
const viewLabels: Record<View, string> = { all: "All Attendance", today: "Today", month: "This Month" };

/** AllAttendanceByUser.js table: client pages of 10 */
function UserAttendanceTable({
  endpoint,
  enabled = true,
  exportAs,
}: {
  endpoint: string;
  enabled?: boolean;
  /** file stem for the export; the date is appended */
  exportAs: string;
}) {
  const { data = [], isLoading } = useAttendanceList(endpoint, enabled);
  return (
    <DataTable
      rows={enabled ? data : []}
      columns={userAttendanceColumns}
      rowKey={(row) => row._id}
      isLoading={enabled && isLoading}
      // this view holds the whole list already, so the table exports what it has
      exportCsv={enabled ? { filename: datedFilename(exportAs), module: "AT-ATT" } : undefined}
    />
  );
}

/**
 * Employee: their own records. This month by default (GET /api/attendance/{userId});
 * a date filter reads the full list and keeps only their own rows, so past ranges work.
 */
function OwnAttendance({ userId }: { userId: string }) {
  const filter = useDateRangeFilter();
  // the date range is applied by the API; without one, this month's records
  const endpoint = filter.active
    ? `${attendanceEndpoints.all}?user=${userId}&from=${filter.bounds.from}&to=${filter.bounds.to}`
    : attendanceEndpoints.month(userId);
  const { data: rows = [], isLoading } = useAttendanceList(endpoint, Boolean(userId));
  return (
    <>
      <DataTable
        rows={rows}
        columns={userAttendanceColumns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        // the Filters button sits right of the search box
        toolbar={<OwnAttendanceFilters />}
        exportCsv={{ filename: datedFilename("my-attendance") }}
      />
    </>
  );
}

/** An employee's Filters drawer: the date range over their own records. */
function OwnAttendanceFilters() {
  const filter = useDateRangeFilter();
  return (
    <FilterDrawer active={filter.active ? 1 : 0} onReset={filter.clear}>
      <DateRangeFilterControls filter={filter} className="sm:col-span-2" />
    </FilterDrawer>
  );
}

/** Admin: one user's attendance for the current month (GET /api/attendance/{userId}) */
function MonthByUser({ userId, onUserChange }: { userId: string; onUserChange: (id: string) => void }) {
  const { data: users = [] } = useResourceList<AttendanceUser>("/api/users");
  const options = users.map((user) => ({ value: user._id, label: user.email ?? user._id }));
  return (
    <>
      <FieldShell id="month-user" label="User" className="sm:max-w-sm">
        <SearchableSelect id="month-user" value={userId} onValueChange={onUserChange} options={options} placeholder="Enter email to filter" searchPlaceholder="Enter email to filter" clearable />
      </FieldShell>
      <UserAttendanceTable endpoint={attendanceEndpoints.month(userId)} enabled={Boolean(userId)} exportAs="attendance-month" />
    </>
  );
}

/**
 * /attendance (blueprint §9.3 module 6).
 * Everyone: today's punch register (AttendanceRegister.js).
 * AT-ATT:view: every record with filters, edit and delete as held
 * (attendance/page.js); today's records for everyone and one user's month
 * (AllAttendanceByUser.js admin / employee endpoints).
 * Otherwise (SS-ATT): their own records for this month (AllAttendanceByUser.js).
 * The punch card is SS-ATT:create.
 */
export function AttendancePage() {
  const { user } = useSession();
  const allRows = useCan("AT-ATT", "view");
  const [query, setQuery] = useQueryStates({
    view: parseAsStringLiteral(views).withDefault("all"),
    user: parseAsString.withDefault(""),
    // the table's own URL keys (src/ui/data-table.tsx), cleared when the view changes
    q: parseAsString,
    sort: parseAsString,
    page: parseAsInteger,
  });
  const freshTable = { q: null, sort: null, page: null };

  // Each view has its own table; its search, sort and page start fresh
  const switchView = (view: View) => void setQuery({ view: view === "all" ? null : view, ...freshTable });

  return (
    <Page title="Attendance">
      {/* punching is on the dashboard's punch card; this page only lists records */}
      {allRows ? (
        <>
          <div role="tablist" aria-label="Attendance views" className="flex w-fit flex-wrap gap-1 rounded-full bg-well p-1">
            {views.map((view) => (
              <button
                key={view}
                type="button"
                role="tab"
                aria-selected={query.view === view}
                onClick={() => switchView(view)}
                className={cn(
                  "h-8 rounded-full px-4 text-xs font-semibold text-ink-2 transition-colors hover:text-ink",
                  query.view === view && "bg-surface text-ink shadow-sm ring-1 ring-line"
                )}
              >
                {viewLabels[view]}
              </button>
            ))}
          </div>

          {query.view === "all" && <AllAttendance />}
          {query.view === "today" && <UserAttendanceTable endpoint={attendanceEndpoints.today} exportAs="attendance-today" />}
          {query.view === "month" && (
            <MonthByUser userId={query.user} onUserChange={(id) => void setQuery({ user: id || null, ...freshTable })} />
          )}
        </>
      ) : (
        <OwnAttendance userId={user?._id ?? ""} />
      )}
    </Page>
  );
}
