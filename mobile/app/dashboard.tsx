import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useAllUsers, useEvents, useNotices, useTaskStats, useTodayAttendanceAll } from '../src/api/dashboard';
import { ScreenFrame } from '../src/components/screen-frame';
import {
  Announcements,
  ClientList,
  ClientTrend,
  DashboardHeader,
  Headline,
  KpiRow,
  Leader,
  RecruiterBoard,
  ShareStrip,
  SourceBars,
  type Kpi,
  type LeaderTile,
} from '../src/dashboard/parts';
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
} from '../src/dashboard/metrics';
import { setPeriod, usePeriod } from '../src/dashboard/prefs';
import { can } from '../src/lib/can';
import { useAccess, useUser } from '../src/lib/session';
import { Card, ErrorBox, Skeleton } from '../src/ui/components';

// The web dashboard (src/features/dashboard/dashboard-page.tsx) on a phone: same reads,
// same numbers, same permission rules (RBAC §10), one column. The Work Status Report is
// left out on mobile by request; punching stays on Home and approvals on Approvals.
/** Stands in for "no window" so the filters stay unconditional. */
const ALL_TIME = { start: new Date(0), end: new Date(8.64e15) };

export default function Dashboard() {
  const user = useUser();
  const access = useAccess();
  const queryClient = useQueryClient();

  const allTasksScope = can(access, 'TK-TSK', 'view');
  const canSeeUsers = can(access, 'HR-EMP', 'view');
  const canSeeAttendance = can(access, 'AT-ATT', 'view');
  const canManageNotices = can(access, 'CM-NTC', 'view');
  const teamOverview = canSeeUsers && canSeeAttendance;

  const period = usePeriod();
  const [clientKey, setClientKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const tasksQuery = useTaskStats(user?._id, allTasksScope);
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
    const tasks = timeframeOn ? allTasks.filter((t) => inRange(t.createdAt, current)) : allTasks;
    const previousTasks = allTasks.filter((t) => inRange(t.createdAt, previous));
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

  const selectedClient = view.clients.find((cl) => cl.key === clientKey) ?? view.clients[0];
  const clientTasks = useMemo(
    () => (selectedClient ? allTasks.filter((t) => t.client?._id === selectedClient.key) : allTasks),
    [allTasks, selectedClient],
  );

  const presentToday = new Set((attendanceQuery.data ?? []).filter((r) => r.officeIn).map((r) => r.user?._id)).size;
  const activeEmployees = (usersQuery.data ?? []).filter((p) => p.isActive !== false).length;
  const interviews = view.tasks.filter(isInterview).length;

  const kpis: Kpi[] = teamOverview
    ? [
        { label: 'Employees', value: formatNumber(activeEmployees), sub: 'active', href: '/users' },
        {
          label: 'Present',
          value: formatNumber(presentToday),
          sub: `${formatPercent(percent(presentToday, activeEmployees), 0)} today`,
          highlight: true,
          href: '/all-attendance',
        },
        { label: 'Join rate', value: formatPercent(view.rate, 0), delta: view.rateDelta, href: '/tasks' },
      ]
    : [
        { label: 'Joined', value: formatNumber(view.joined), sub: 'candidates', href: '/tasks' },
        { label: 'Interviews', value: formatNumber(interviews), sub: 'in pipeline', highlight: true, href: '/tasks' },
        { label: 'Join rate', value: formatPercent(view.rate, 0), delta: view.rateDelta, href: '/tasks' },
      ];

  const topRecruiter = view.recruiters[0];
  const topClient = view.clients[0];
  const leader: LeaderTile = allTasksScope
    ? {
        title: 'Top recruiter',
        href: '/tasks',
        ...(topRecruiter && {
          value: formatNumber(topRecruiter.tasks.length),
          person: topRecruiter.meta,
          name: shortName(topRecruiter.meta),
        }),
      }
    : {
        title: 'Top client',
        href: '/tasks',
        ...(topClient && { value: formatNumber(topClient.tasks.length), name: topClient.label }),
      };

  const shareItems = allTasksScope
    ? view.recruiters.slice(0, 4).map((g) => ({ key: g.key, label: g.label, person: g.meta, count: g.tasks.length, tasks: g.tasks }))
    : view.statuses.slice(0, 4).map((g) => ({ key: g.key, label: g.label, count: g.tasks.length, tasks: g.tasks }));

  const rangeLabel = timeframeOn ? formatRange(current) : 'All time';
  const greeting = `Welcome ${user?.firstName ?? ''} ${user?.lastName ?? ''}`;

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } finally {
      setRefreshing(false);
    }
  };

  const diff = view.tasks.length - view.previousTasks.length;

  return (
    <ScreenFrame title="Dashboard" subtitle={greeting} back={false} onRefresh={onRefresh} refreshing={refreshing}>
      <View style={{ gap: 16 }}>
        <DashboardHeader
          people={view.recruiters.slice(0, 3).map((g) => g.meta)}
          period={period}
          onPeriodChange={setPeriod}
          rangeLabel={rangeLabel}
          canSeeUsers={canSeeUsers}
        />

        {tasksQuery.isError ? (
          <ErrorBox message={(tasksQuery.error as Error)?.message ?? 'Could not load the dashboard.'} onRetry={() => void tasksQuery.refetch()} />
        ) : null}

        <Headline
          label={allTasksScope ? 'Tasks' : 'My tasks'}
          value={view.tasks.length}
          delta={view.tasksDelta}
          badge={timeframeOn ? `${diff >= 0 ? '+' : '−'}${formatNumber(Math.abs(diff))}` : `${formatNumber(view.joined)} joined`}
          isLoading={tasksQuery.isLoading}
          trend={monthlySeries(allTasks, 6).map((m) => m.tasks)}
          footnote={timeframeOn ? `vs prev. ${formatNumber(view.previousTasks.length)} · ${formatRange(previous)}` : 'Across all recorded tasks'}
        />

        {tasksQuery.isLoading ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={96} label="Loading figures" />
            <Skeleton height={180} />
            <Skeleton height={220} />
            <Skeleton height={260} />
          </View>
        ) : (
          <>
            <Leader leader={leader} />
            <KpiRow kpis={kpis} />
            <ShareStrip items={shareItems} total={view.tasks.length} />
            <ClientList clients={view.clients} total={view.tasks.length} selected={selectedClient?.key ?? null} onSelect={setClientKey} />
            <SourceBars sources={view.sources} />
            <ClientTrend name={selectedClient?.label ?? 'All clients'} tasks={clientTasks} />
            <Announcements notices={notices} events={events.slice(0, 5)} canManage={canManageNotices} />
            <Card style={{ padding: 10 }}>
              <RecruiterBoard recruiters={view.recruiters} allTasks={allTasks} />
            </Card>
          </>
        )}
      </View>
    </ScreenFrame>
  );
}
