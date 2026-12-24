"use client";

import { useMemo, useState } from "react";

import {
  useAllUsers,
  useEvents,
  useNotices,
  useSessionUser,
  useTaskStats,
  useTodayAttendanceAll,
} from "@/queries/dashboard";
import { Card } from "@/ui/card";
import { useCan } from "@/features/rbac/use-permissions";

import { useDashboardPrefs } from "./prefs-store";

import { WorkStatusReport } from "@/features/tasks/components/work-status-report";
import { Announcements } from "./components/announcements";
import { ClientList, ClientTrend, ShareStrip, SourceBars } from "./components/analytics-cards";
import { DashboardHeader } from "./components/dashboard-header";
import { RecruiterBoard } from "./components/recruiter-board";
import { Headline, KpiRow, type Kpi, type LeaderTile } from "./components/stats-cards";
import {
  byClient,
  byRecruiter,
  bySource,
  byStatus,
  change,
  formatNumber,
  formatPercent,
  formatRange,
  inRange,
  isInterview,
  isJoined,
  periodRanges,
  monthlySeries,
  percent,
  shortName,
} from "./lib/metrics";

/** Stands in for "no window" so the filters below stay unconditional. */
const ALL_TIME = { start: new Date(0), end: new Date(8.64e15) };

export function DashboardPage() {
  const { user } = useSessionUser();
  /*
   * What the dashboard shows follows the permissions (RBAC blueprint §10):
   * every task with TK-TSK:view, else the caller's own; the team figures
   * (employees, present today) need HR-EMP:view and AT-ATT:view.
   */
  const allTasksScope = useCan("TK-TSK", "view");
  const canSeeUsers = useCan("HR-EMP", "view");
  const canSeeAttendance = useCan("AT-ATT", "view");
  const canManageNotices = useCan("CM-NTC", "view");
  const teamOverview = canSeeUsers && canSeeAttendance;
  /* kept outside the component: the dashboard unmounts on every navigation,
     and a switch someone turned off should not turn itself back on */
  const period = useDashboardPrefs((state) => state.period);
  const setPeriod = useDashboardPrefs((state) => state.setPeriod);
  const [clientKey, setClientKey] = useState<string | null>(null);

  const tasksQuery = useTaskStats(user, allTasksScope);
  const usersQuery = useAllUsers(teamOverview);
  const attendanceQuery = useTodayAttendanceAll(teamOverview);
  const { data: notices = [] } = useNotices();
  const { data: events = [] } = useEvents();

  const allTasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  // the chosen window and the one of the same length before it; All time has neither
  const windows = useMemo(() => periodRanges(period), [period]);
  const timeframeOn = windows.range !== null;
  const current = useMemo(() => windows.range ?? ALL_TIME, [windows]);
  const previous = useMemo(() => windows.previous ?? ALL_TIME, [windows]);

  const view = useMemo(() => {
    const tasks = timeframeOn ? allTasks.filter((task) => inRange(task.createdAt, current)) : allTasks;
    const previousTasks = allTasks.filter((task) => inRange(task.createdAt, previous));
    const joined = tasks.filter(isJoined).length;
    const previousJoined = previousTasks.filter(isJoined).length;
    const rate = percent(joined, tasks.length);
    const previousRate = percent(previousJoined, previousTasks.length);

    return {
      tasks,
      previousTasks,
      joined,
      rate,
      rateDelta: timeframeOn && previousTasks.length ? rate - previousRate : null,
      tasksDelta: timeframeOn ? change(tasks.length, previousTasks.length) : null,
      recruiters: byRecruiter(tasks),
      clients: byClient(tasks),
      sources: bySource(tasks),
      statuses: byStatus(tasks),
    };
  }, [allTasks, timeframeOn, current, previous]);

  const selectedClient = view.clients.find((client) => client.key === clientKey) ?? view.clients[0];
  const clientTasks = useMemo(
    () => (selectedClient ? allTasks.filter((task) => task.client?._id === selectedClient.key) : allTasks),
    [allTasks, selectedClient]
  );

  /* ---------- role presets ---------- */

  const presentToday = new Set(
    (attendanceQuery.data ?? []).filter((record) => record.officeIn).map((record) => record.user?._id)
  ).size;
  const activeEmployees = (usersQuery.data ?? []).filter((person) => person.isActive !== false).length;
  const interviews = view.tasks.filter(isInterview).length;

  const kpis: Kpi[] = teamOverview
    ? [
        { label: "Employees", value: formatNumber(activeEmployees), sub: "active", href: "/allusers" },
        {
          label: "Present",
          value: formatNumber(presentToday),
          sub: `${formatPercent(percent(presentToday, activeEmployees), 0)} today`,
          highlight: true,
          href: "/attendance",
        },
        { label: "Join rate", value: formatPercent(view.rate, 0), delta: view.rateDelta, href: "/tasks" },
      ]
    : [
        { label: "Joined", value: formatNumber(view.joined), sub: "candidates", href: "/tasks" },
        { label: "Interviews", value: formatNumber(interviews), sub: "in pipeline", highlight: true, href: "/tasks" },
        { label: "Join rate", value: formatPercent(view.rate, 0), delta: view.rateDelta, href: "/tasks" },
      ];

  const topRecruiter = view.recruiters[0];
  const topClient = view.clients[0];
  /*
   * The title and the destination are known from the role alone; only the
   * figures depend on there being something to rank. Built this way round so a
   * period with no tasks still produces a tile that says what it is — it used
   * to produce `undefined`, and the row drew a blank grey rectangle in its
   * place.
   */
  const leader: LeaderTile = allTasksScope
    ? {
        title: "Top recruiter",
        href: "/tasks",
        ...(topRecruiter && {
          value: formatNumber(topRecruiter.tasks.length),
          person: topRecruiter.meta,
          name: shortName(topRecruiter.meta),
        }),
      }
    : {
        title: "Top client",
        href: "/tasks",
        ...(topClient && { value: formatNumber(topClient.tasks.length), name: topClient.label }),
      };

  const shareItems = allTasksScope
    ? view.recruiters.slice(0, 4).map((group) => ({
        key: group.key,
        label: group.label,
        person: group.meta,
        count: group.tasks.length,
        tasks: group.tasks,
      }))
    : view.statuses.slice(0, 4).map((group) => ({ key: group.key, label: group.label, count: group.tasks.length, tasks: group.tasks }));

  const rangeLabel = timeframeOn ? formatRange(current) : "All time";
  const greeting = `Welcome ${user?.firstName ?? ""} ${user?.lastName ?? ""}`;

  return (
      <Card className="flex flex-col gap-6 rounded-[2rem] p-4 shadow-[0_24px_60px_-32px_rgb(28_28_32/0.18)] sm:p-6">
       <DashboardHeader
          greeting={greeting}
          people={view.recruiters.slice(0, 3).map((group) => group.meta)}
          period={period}
          onPeriodChange={setPeriod}
          rangeLabel={rangeLabel}
          canSeeUsers={canSeeUsers}
        />
        <div className="flex flex-col gap-4 xl:flex-row xl:items-stretch xl:justify-between xl:gap-6">
          <Headline
            label={allTasksScope ? "Tasks" : "My tasks"}
            value={view.tasks.length}
            delta={view.tasksDelta}
            badge={
              timeframeOn
                ? `${view.tasks.length >= view.previousTasks.length ? "+" : "−"}${formatNumber(Math.abs(view.tasks.length - view.previousTasks.length))}`
                : `${formatNumber(view.joined)} joined`
            }
            isLoading={tasksQuery.isLoading}
            trend={monthlySeries(allTasks, 6).map((month) => month.tasks)}
            footnote={
              timeframeOn ? (
                <>
                  vs prev. <span className="font-medium text-ink-2">{formatNumber(view.previousTasks.length)}</span>{" "}
                  · {formatRange(previous)}
                </>
              ) : (
                "Across all recorded tasks"
              )
            }
          />
            <KpiRow leader={leader} userId={user?._id} kpis={kpis} /> 
        </div>

        <ShareStrip items={shareItems} total={view.tasks.length} expandable />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ClientList
                clients={view.clients}
                total={view.tasks.length}
                selected={selectedClient?.key ?? null}
                onSelect={setClientKey}
              />
              <SourceBars sources={view.sources} />
            </div>
            <ClientTrend name={selectedClient?.label ?? "All clients"} tasks={clientTasks} />
            <Announcements notices={notices} events={events.slice(0, 5)} canManage={canManageNotices} />
          </div>

          <RecruiterBoard recruiters={view.recruiters} allTasks={allTasks} />
        </div>

        {/* The old Home page's per-status counts (legacy TaskCountForEmps), for admins and employees */}
        <WorkStatusReport />
      </Card>
  );
}
