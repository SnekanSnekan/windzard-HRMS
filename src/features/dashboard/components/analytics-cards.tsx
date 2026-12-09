"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { BarChart3, Building2, ChevronDown, ListFilter, SlidersHorizontal } from "lucide-react";

import type { PersonRef, Task } from "@/queries/dashboard";
import { Avatar } from "@/ui/avatar";
import { Card } from "@/ui/card";
import { bucketSeries, formatNumber, formatPercent, percent, type Group } from "../lib/metrics";

/* ---------- share strip (reference: $209,633 39.63% … [Details]) ---------- */

type ShareItem = { key: string; label: string; person?: PersonRef; count: number; tasks?: Task[] };

type ShareStripProps = {
  items: ShareItem[];
  total: number;
  /** Admin: pills with `tasks` open a detail panel and Details toggles them all. Otherwise Details links to /tasks. */
  expandable?: boolean;
  /** Admin: Details toggles every panel. Employee: Details stays a link to /tasks and each panel links there too. */
  detailsToggle?: boolean;
};

const isPending = (task: Task) => (task.taskStatus ?? "").trim().toLowerCase() in { "": 1, pending: 1 };
const isFollowUp = (task: Task) => /follow/i.test(task.taskStatus ?? "");

const WEEK = 7 * 24 * 60 * 60 * 1000;

function topClient(tasks: Task[]) {
  const counts = new Map<string, number>();
  tasks.forEach((task) => {
    const name = task.client?.clientName?.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return best ? `${best[0]} (${best[1]})` : "-";
}

function SharePanel({ item, total }: { item: ShareItem; total: number }) {
  const tasks = item.tasks ?? [];
  const share = formatPercent(percent(item.count, total), 2);
  // people: workload split. statuses (employee): how that status is spread
  const stats = item.person
    ? [
        { label: "Total tasks", value: formatNumber(tasks.length) },
        { label: "Pending", value: formatNumber(tasks.filter(isPending).length) },
        { label: "Follow-up", value: formatNumber(tasks.filter(isFollowUp).length) },
        { label: "Task share", value: share },
      ]
    : [
        { label: "Total tasks", value: formatNumber(tasks.length) },
        { label: "Task share", value: share },
        { label: "This week", value: formatNumber(tasks.filter((task) => Date.now() - new Date(task.createdAt).getTime() <= WEEK).length) },
        { label: "Top client", value: topClient(tasks) },
      ];
  return (
    <div className="min-w-0 rounded-2xl bg-surface p-2.5 ring-1 ring-line">
      {/*
        Shown for a person too, which it was not from `sm` up.
        The pill above carries an avatar, a count and a percentage — no name at
        all, only a `title` on hover — so on anything wider than a phone an
        opened panel named nobody, and four of them side by side could not be
        told apart. `title` covers the case where a long name is truncated.
      */}
      <p title={item.label} className="mb-1.5 truncate text-xs font-semibold text-ink">
        {item.label}
      </p>
      <dl className="grid grid-cols-2 gap-x-2 gap-y-1.5 sm:grid-cols-1 lg:grid-cols-2">
        {stats.map((stat) => (
          <div key={stat.label} className="flex min-w-0 flex-col sm:flex-row-reverse sm:items-baseline sm:justify-between sm:gap-2 lg:flex-col lg:items-stretch lg:justify-start">
            <dd title={stat.value} className="min-w-0 truncate text-[13px] font-semibold">{stat.value}</dd>
            <dt className="shrink-0 truncate text-[11px] text-muted">{stat.label}</dt>
          </div>
        ))}
      </dl>
      {!item.person && (
        <Link href="/tasks" className="mt-2 inline-block text-[11px] font-medium text-brand hover:underline">
          View tasks
        </Link>
      )}
    </div>
  );
}

export function ShareStrip({ items, total, expandable = false, detailsToggle = true }: ShareStripProps) {
  const [open, setOpen] = useState<string[]>([]);
  const canExpand = expandable && items.some((item) => item.tasks);
  const allOpen = canExpand && items.length > 0 && items.every((item) => open.includes(item.key));
  const toggle = (key: string) => setOpen((current) => (current.includes(key) ? current.filter((value) => value !== key) : [...current, key]));
  const shown = items.filter((item) => open.includes(item.key));

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
      {/* sm:pt keeps the pills vertically centred against Details, as items-center did before the panels existed */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:pt-[1.3px]">
        <ul className="grid min-w-0 flex-1 grid-cols-2 gap-1.5 sm:flex">
          {items.map((item) => {
            const share = percent(item.count, total);
            const interactive = canExpand && Boolean(item.tasks);
            return (
              <li
                key={item.key}
                title={`${item.label}: ${formatNumber(item.count)} tasks`}
                className="relative flex min-w-0 basis-0 grow items-center gap-2 rounded-full bg-surface py-1 pl-1 pr-3 text-[13px] ring-1 ring-line"
              >
                {item.person ? (
                  <Avatar person={item.person} size="sm" />
                ) : (
                  <>
                    {/* below lg the status name needs this space more than the swatch does */}
                    <span className="-mr-2 h-7 w-2 shrink-0 lg:mr-0 lg:w-7 lg:rounded-full lg:bg-hatch lg:ring-1 lg:ring-line" />
                    <span className="block min-w-0 truncate font-medium first-letter:uppercase">{item.label}</span>
                  </>
                )}
                <span className="shrink-0 font-semibold">{formatNumber(item.count)}</span>
                <span className={`ml-auto shrink-0 text-xs text-muted ${item.person ? "" : "sm:max-lg:hidden"}`}>{formatPercent(share, 2)}</span>
                {interactive && (
                  <button
                    type="button"
                    onClick={() => toggle(item.key)}
                    aria-expanded={open.includes(item.key)}
                    aria-label={`${item.label} details`}
                    className="absolute inset-0 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  />
                )}
              </li>
            );
          })}
          {items.length === 0 && <li className="px-4 py-2 text-[13px] text-muted">No tasks in this period.</li>}
        </ul>

        {shown.length > 0 && (
          <ul className="flex min-w-0 flex-col gap-1.5 sm:flex-row" aria-live="polite">
            {items.map((item) => (
              <li
                key={item.key}
                className={open.includes(item.key) ? "min-w-0 sm:grow sm:basis-0" : "hidden min-w-0 sm:block sm:grow sm:basis-0"}
                aria-hidden={!open.includes(item.key)}
              >
                {open.includes(item.key) && <SharePanel item={item} total={total} />}
              </li>
            ))}
          </ul>
        )}
      </div>

      {canExpand && detailsToggle ? (
        <button
          type="button"
          onClick={() => setOpen(allOpen ? [] : items.map((item) => item.key))}
          aria-expanded={allOpen}
          className="shrink-0 cursor-pointer rounded-full bg-inverse px-6 py-2.5 text-center text-[13px] font-semibold text-white hover:bg-inverse/85"
        >
          Details
        </button>
      ) : (
        <Link
          href="/tasks"
          className="shrink-0 rounded-full bg-inverse px-6 py-2.5 text-center text-[13px] font-semibold text-white hover:bg-inverse/85"
        >
          Details
        </Link>
      )}
    </div>
  );
}

/* ---------- card header (reference: "≡ ▾ ....... Filters ⚌") ---------- */

function CardHeader({ icon, label, href }: { icon: ReactNode; label: string; href: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="flex items-center gap-1.5 text-xs font-medium text-ink-2" title={label}>
        {icon}
        <span className="sr-only sm:not-sr-only">{label}</span>
      </p>
      <Link
        href={href}
        className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-xs font-medium ring-1 ring-line hover:ring-brand"
      >
        Filters <SlidersHorizontal size={12} />
      </Link>
    </div>
  );
}

/* Brand-tinted initial badge, standing in for the reference's platform logos */
function Monogram({ label, active = false }: { label: string; active?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold uppercase ${
        active ? "bg-brand text-white" : "bg-brand-50 text-brand"
      }`}
    >
      {label.slice(0, 2)}
    </span>
  );
}

/* ---------- clients list (reference: Dribbble $227,459 43% …) ---------- */

type ClientListProps = {
  clients: Group<unknown>[];
  total: number;
  selected: string | null;
  onSelect: (key: string) => void;
};

export function ClientList({ clients, total, selected, onSelect }: ClientListProps) {
  return (
    <Card tone="well" className="flex flex-col gap-2.5 p-2.5">
      <CardHeader icon={<ListFilter size={14} />} label="Clients" href="/clients" />
      <ul className="flex flex-col gap-1.5">
        {clients.slice(0, 4).map((client) => {
          const active = client.key === selected;
          return (
            <li key={client.key}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(client.key)}
                className={`flex w-full items-center gap-2.5 rounded-xl bg-surface px-2.5 py-2.5 text-left text-[13px] ring-1 ${
                  active ? "ring-brand" : "ring-transparent hover:ring-line"
                }`}
              >
                <Monogram label={client.label} active={active} />
                <span className="min-w-0 flex-1 truncate">{client.label}</span>
                <span className="font-semibold">{formatNumber(client.tasks.length)}</span>
                <span className="rounded-full bg-well px-1.5 py-0.5 text-[11px] text-ink-2">
                  {formatPercent(percent(client.tasks.length, total), 0)}
                </span>
              </button>
            </li>
          );
        })}
        {clients.length === 0 && (
          <li className="rounded-xl bg-surface px-3 py-6 text-center text-[13px] text-muted">No client tasks yet.</li>
        )}
      </ul>
    </Card>
  );
}

/* ---------- sources bars (reference: Deals amount by referrer category) ---------- */

export function SourceBars({ sources }: { sources: Group<unknown>[] }) {
  const top = sources.slice(0, 5);
  const max = Math.max(1, ...top.map((source) => source.tasks.length));

  return (
    <Card tone="well" className="flex flex-col gap-2.5 p-2.5">
      <CardHeader icon={<BarChart3 size={14} />} label="Sources" href="/tasks" />

      <ul className="flex h-36 items-end gap-1.5 px-1" aria-label="Candidates by source">
        {top.map((source, index) => {
          const height = Math.max(22, (source.tasks.length / max) * 100);
          return (
            <li key={source.key} className="group relative flex h-full flex-1 flex-col justify-end">
              <span className="pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-inverse px-2 py-1 text-[11px] text-white opacity-0 shadow transition-opacity group-hover:opacity-100">
                {source.label} · {formatNumber(source.tasks.length)}
              </span>
              <div
                style={{ height: `${height}%` }}
                className={`flex flex-col items-center rounded-xl pt-2 ${index === 0 ? "bg-surface" : "bg-hatch ring-1 ring-line"}`}
              >
                <Monogram label={source.label} />
              </div>
            </li>
          );
        })}
        {top.length === 0 && <li className="m-auto text-[13px] text-muted">No sources recorded.</li>}
      </ul>

      <div className="px-1 pb-1">
        <p className="text-xs text-ink-2">Candidates count</p>
        <p className="flex items-center gap-1 text-xs font-semibold">
          by source <ChevronDown size={12} />
        </p>
      </div>
    </Card>
  );
}

/* ---------- client value (reference: Platform value · Average monthly) ---------- */

const metrics = [
  { id: "tasks", label: "Tasks" },
  { id: "joined", label: "Joined" },
  { id: "rate", label: "Rate" },
] as const;
type MetricId = (typeof metrics)[number]["id"];

const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "short" });

type ClientTrendProps = {
  name: string;
  /** Every task for the selected client (not limited by the timeframe toggle) */
  tasks: Task[];
};

export function ClientTrend({ name, tasks }: ClientTrendProps) {
  const [metric, setMetric] = useState<MetricId>("tasks");
  const weeks = bucketSeries(tasks, 12, 7);
  const valueOf = (week: (typeof weeks)[number]) =>
    metric === "tasks" ? week.tasks : metric === "joined" ? week.joined : Math.round(percent(week.joined, week.tasks));
  const values = weeks.map(valueOf);
  const format = (value: number) => (metric === "rate" ? `${value}%` : formatNumber(value));

  // three recessive gridlines at nice values
  const step = Math.max(1, Math.ceil(Math.max(1, ...values) / 3));
  const scaleMax = step * 3;
  const ticks = [scaleMax, step * 2, step];

  // label the two highest weeks, like the reference's red value pills
  const labelled = new Set(
    values
      .map((value, index) => ({ value, index }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 2)
      .filter((item) => item.value > 0)
      .map((item) => item.index)
  );

  const totalTasks = weeks.reduce((sum, week) => sum + week.tasks, 0);
  const totalJoined = weeks.reduce((sum, week) => sum + week.joined, 0);
  const months = 3;

  return (
    <Card tone="well" className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-full bg-surface text-brand ring-1 ring-line">
            <Building2 size={14} />
          </span>
          <div className="leading-tight">
            <p className="text-xs text-muted">Client value</p>
            <p className="text-[13px] font-semibold">{name}</p>
          </div>
        </div>
        <div role="tablist" aria-label="Metric" className="flex rounded-full bg-surface p-0.5 text-xs ring-1 ring-line">
          {metrics.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={metric === item.id}
              onClick={() => setMetric(item.id)}
              className={`rounded-full px-3 py-1 font-medium ${
                metric === item.id ? "bg-inverse text-white" : "text-ink-2 hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row">
        {/* red summary panel */}
        <div className="relative flex shrink-0 flex-col justify-end gap-3 rounded-tr-[28px] bg-brand py-4 pl-10 pr-4 text-white sm:w-36">
          <span className="absolute bottom-4 left-3 hidden origin-bottom-left -rotate-90 translate-x-4 whitespace-nowrap text-[11px] text-white/75 sm:block">
            Average monthly
          </span>
          <p className="text-[11px] text-white/75 sm:hidden">Average monthly</p>
          <div>
            <p className="text-[11px] text-white/75">Tasks</p>
            <p className="text-lg font-semibold leading-tight">{formatNumber(Math.round(totalTasks / months))}</p>
          </div>
          <div>
            <p className="text-[11px] text-white/75">Joined</p>
            <p className="text-sm font-semibold">
              {formatNumber(Math.round(totalJoined / months))}{" "}
              <span className="text-[11px] font-normal text-white/75">
                {totalJoined}/{totalTasks}
              </span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/75">Join rate</p>
            <p className="text-sm font-semibold">{formatPercent(percent(totalJoined, totalTasks), 0)}</p>
          </div>
        </div>

        {/* weekly bars, grouped into months */}
        <div className="relative min-w-0 flex-1 px-3 pb-3 pt-9">
          <div className="pointer-events-none absolute inset-x-3 bottom-9 top-9" aria-hidden="true">
            {ticks.map((tick) => (
              <div key={tick} style={{ bottom: `${(tick / scaleMax) * 100}%` }} className="absolute inset-x-0 flex items-center gap-2">
                <span className="h-px flex-1 bg-line" />
                <span className="w-8 text-right text-[10px] tabular-nums text-subtle">{format(tick)}</span>
              </div>
            ))}
          </div>

          <ul className="relative flex h-36 items-end gap-1 pr-10" aria-label={`${name}: ${metric} per week`}>
            {weeks.map((week, index) => {
              const value = values[index];
              const height = Math.max(3, (value / scaleMax) * 100);
              return (
                <li key={week.range.start.toISOString()} className="group relative flex h-full flex-1 flex-col justify-end">
                  {labelled.has(index) && (
                    <span
                      style={{ bottom: `${height}%` }}
                      className="absolute left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-white"
                    >
                      {format(value)}
                    </span>
                  )}
                  <span className="pointer-events-none absolute -top-2 left-1/2 z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-inverse px-2 py-1 text-[11px] text-white opacity-0 shadow transition-opacity group-hover:opacity-100">
                    Week of {week.range.start.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: {format(value)}
                  </span>
                  <div
                    style={{ height: `${height}%` }}
                    className={`rounded-t-lg ${index % 3 === 1 ? "bg-subtle/50" : "bg-hatch ring-1 ring-line"}`}
                  />
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex gap-1 pr-10" aria-hidden="true">
            {weeks.map((week, index) => {
              const month = monthLabel.format(week.range.start);
              const first = index === 0 || monthLabel.format(weeks[index - 1].range.start) !== month;
              return (
                <span key={week.range.start.toISOString()} className="flex flex-1 flex-col items-center gap-1">
                  <span className={`size-1.5 rounded-full ${first ? "bg-brand" : "bg-subtle"}`} />
                  <span className="h-3 text-[10px] text-muted">{first ? month : ""}</span>
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </Card>
  );
}
