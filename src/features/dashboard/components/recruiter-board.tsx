"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";

import type { PersonRef, Task } from "@/queries/dashboard";
import { Avatar } from "@/ui/avatar";
import {
  bucketSeries,
  bySource,
  formatNumber,
  formatPercent,
  isInterview,
  isJoined,
  percent,
  shortName,
  type Group,
} from "../lib/metrics";

const isDropped = (task: Task) => /not interested|not suitable|not attended|not cleared/i.test(task.taskStatus ?? "");

/* ---------- line chart (reference: "Sales dynamic") ---------- */

function TasksDynamic({ tasks }: { tasks: Task[] }) {
  // 28 three-day buckets ≈ 12 weeks
  const series = bucketSeries(tasks, 28, 3);
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((point) => point.tasks));
  const x = (index: number) => (index / (series.length - 1)) * 100;
  const y = (value: number) => 90 - (value / max) * 78;
  const path = series.map((point, index) => `${index ? "L" : "M"}${x(index)},${y(point.tasks)}`).join(" ");
  const active = hover === null ? null : series[hover];
  const peak = series.reduce((best, point, index) => (point.tasks > series[best].tasks ? index : best), 0);

  return (
    <div>
      <div className="mb-1 flex justify-between text-[10px] text-subtle" aria-hidden="true">
        {["W1", "W3", "W5", "W7", "W9", "W11"].map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div
        className="relative h-24"
        onPointerLeave={() => setHover(null)}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const ratio = (event.clientX - box.left) / box.width;
          setHover(Math.round(Math.min(1, Math.max(0, ratio)) * (series.length - 1)));
        }}
      >
        {/* Unit viewBox stretched to the box; strokes stay 2px via non-scaling-stroke,
            and dots are HTML so they stay round. */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          role="img"
          aria-label={`Tasks every 3 days over the last 12 weeks, peak ${series[peak].tasks}`}
        >
          {[0, 1, 2, 3, 4, 5].map((column) => (
            <line key={column} x1={column * 20} x2={column * 20} y1={0} y2={100} stroke="var(--color-line)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={path} fill="none" stroke="var(--color-brand)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1={0} y2={100} stroke="var(--color-subtle)" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        <span
          style={{ left: `${x(peak)}%`, top: `${y(series[peak].tasks)}%` }}
          /* bg-ink, not bg-inverse: `inverse` stays dark in both themes (it is
             for dark pills with white text), so the peak marker disappeared
             against the dark chart. */
          className="pointer-events-none absolute size-2 -translate-1/2 rounded-full bg-ink ring-2 ring-surface"
          aria-hidden="true"
        />
        {active && hover !== null && (
          <>
            <span
              style={{ left: `${x(hover)}%`, top: `${y(active.tasks)}%` }}
              className="pointer-events-none absolute size-2.5 -translate-1/2 rounded-full bg-brand ring-2 ring-surface"
            />
            <span
              style={{ left: `${Math.min(85, Math.max(15, x(hover)))}%` }}
              className="pointer-events-none absolute -top-1 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-inverse px-2 py-1 text-[11px] text-white shadow"
            >
              {active.range.start.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: {formatNumber(active.tasks)} tasks
            </span>
          </>
        )}
      </div>
      {/* the middle stop is a token, so it darkens with the theme instead of
          staying a near-white line across the bottom of the chart */}
      <div className="mt-2 h-1 rounded-full bg-linear-to-r from-brand via-brand-soft to-graphite" aria-hidden="true" />
    </div>
  );
}

/* ---------- expanded detail (reference: chips · Work with platforms · Sales dynamic) ---------- */

function SourceTile({ group, total, size }: { group?: Group<null>; total: number; size: "lg" | "md" | "sm" }) {
  if (!group) return <div className="rounded-2xl bg-hatch ring-1 ring-line" />;
  const share = formatPercent(percent(group.tasks.length, total));
  const count = formatNumber(group.tasks.length);

  if (size === "sm") {
    return (
      <div className="flex items-center gap-2 rounded-full bg-surface px-2.5 py-1.5 text-xs ring-1 ring-line dark:bg-well">
        {/* same reason as the chart's peak marker: this has to flip */}
        <span className="size-2 rounded-full bg-ink-2" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{group.label}</span>
        <span className="font-semibold">{share}</span>
        <span className="text-subtle">{count}</span>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line dark:bg-well">
      <p className="flex items-center gap-2 text-xs font-medium">
        <span className="flex size-5 items-center justify-center rounded-full bg-brand-50 text-[9px] font-bold uppercase text-brand">
          {group.label.slice(0, 2)}
        </span>
        <span className="truncate">{group.label}</span>
      </p>
      <p className={size === "lg" ? "text-2xl font-semibold leading-none" : "text-xs"}>
        <span className="font-semibold">{share}</span> <span className="text-subtle">{count}</span>
      </p>
    </div>
  );
}

function RecruiterDetail({ group, badges, history }: { group: Group<PersonRef>; badges: string[]; history: Task[] }) {
  const sources = bySource(group.tasks);
  const total = group.tasks.length;
  const joined = group.tasks.filter(isJoined).length;
  const restCount = sources.slice(4).reduce((sum, source) => sum + source.tasks.length, 0);

  return (
    <div className="flex flex-col gap-4 px-3 pb-4 pt-1">
      {badges.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((badge) => (
            <span key={badge} className="rounded-full bg-surface px-3 py-1 text-xs font-medium ring-1 ring-line dark:bg-well">
              {badge}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-semibold">Work with sources</p>
        <div className="flex gap-1">
          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-brand ring-1 ring-brand-100">
            ✓ {formatNumber(joined)}
          </span>
          <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">
            {formatNumber(total)} tasks
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1.25fr_1fr_1fr]">
        <div className="row-span-2 grid min-h-32 sm:min-h-40">
          <SourceTile group={sources[0]} total={total} size="lg" />
        </div>
        <SourceTile group={sources[1]} total={total} size="md" />
        <SourceTile group={sources[2]} total={total} size="md" />
        <div className="col-span-1 flex flex-col justify-center gap-1.5 sm:col-span-2">
          {sources[3] && <SourceTile group={sources[3]} total={total} size="sm" />}
          {restCount > 0 && (
            <div className="flex items-center gap-2 rounded-full bg-surface px-2.5 py-1.5 text-xs ring-1 ring-line dark:bg-well">
              <span className="min-w-0 flex-1">Other</span>
              <span className="font-semibold">{formatPercent(percent(restCount, total))}</span>
              <span className="text-subtle">{formatNumber(restCount)}</span>
            </div>
          )}
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <p className="text-[13px] font-semibold">Tasks dynamic</p>
          <Link href="/tasks" aria-label="Open tasks" className="text-ink-2 hover:text-brand">
            <ArrowUpRight size={15} />
          </Link>
        </div>
        <TasksDynamic tasks={history} />
      </div>
    </div>
  );
}

/* ---------- leaderboard (reference: Sales · Revenue · Leads · KPI · W/L) ---------- */

// Phones drop the Interviews and KPI columns
const columns =
  "grid grid-cols-[minmax(0,1.6fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_1.25rem] items-center gap-2 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,1.3fr)_1.25rem]";

type RecruiterBoardProps = {
  recruiters: Group<PersonRef>[];
  allTasks: Task[];
};

export function RecruiterBoard({ recruiters, allTasks }: RecruiterBoardProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const expanded = openKey ?? recruiters[1]?.key ?? recruiters[0]?.key ?? null;

  const count = (group: Group<PersonRef>, test: (task: Task) => boolean) => group.tasks.filter(test).length;
  const leaderBy = (test: (task: Task) => boolean) =>
    [...recruiters].sort((a, b) => count(b, test) - count(a, test))[0]?.key;
  const leaders = { tasks: recruiters[0]?.key, joined: leaderBy(isJoined), interviews: leaderBy(isInterview) };
  const badgesFor = (key: string) =>
    [
      leaders.tasks === key && "Most tasks 💪",
      leaders.joined === key && "Top closer 🔥",
      leaders.interviews === key && "Interview lead 👏",
    ].filter(Boolean) as string[];

  return (
    <div className="flex min-w-0 flex-col">
      <div>
        <div className={`${columns} px-3 pb-2 text-[11px] text-muted`}>
          <span>Recruiter</span>
          <span>Tasks</span>
          <span className="hidden sm:block">Interviews</span>
          <span className="hidden sm:block">KPI</span>
          <span>W/L</span>
          <span />
        </div>

        <ul className="flex flex-col gap-2">
          {recruiters.slice(0, 6).map((group) => {
            const total = group.tasks.length;
            const joined = count(group, isJoined);
            const dropped = count(group, isDropped);
            const interviews = count(group, isInterview);
            const followups = count(group, (task) => /followup/i.test(task.taskStatus ?? ""));
            const open = expanded === group.key;

            return (
              <li
                key={group.key}
                className={`rounded-2xl ${
                  /*
                   * Two stops, both tokens. The middle one used to be the
                   * literal #fdf6f6 — a near-white that does not flip with the
                   * theme, so an expanded row in dark mode was washed pale at
                   * the top and the tiles inside it looked almost black
                   * against it. #fdf6f6 is within a hair of the midpoint of
                   * brand-50 and surface in light mode, so dropping it leaves
                   * the light theme looking as it did.
                   */
                  open ? "bg-linear-to-b from-brand-50 to-surface ring-1 ring-brand-100" : "bg-surface ring-1 ring-line"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenKey(open ? "" : group.key)}
                  className={`${columns} w-full px-3 py-2.5 text-left text-[13px]`}
                >
                  <span className="flex min-w-0 items-center gap-2 font-medium">
                    <Avatar person={group.meta} size="sm" />
                    <span className="truncate">{shortName(group.meta)}</span>
                  </span>
                  <span className="font-medium">{formatNumber(total)}</span>
                  <span className="hidden items-center gap-1 sm:flex">
                    <span className="rounded-full bg-inverse px-2 py-0.5 text-xs font-semibold text-white">{interviews}</span>
                    <span className="rounded-full bg-well px-2 py-0.5 text-xs">{followups}</span>
                  </span>
                  <span className="hidden sm:block">{(percent(interviews, total) / 100).toFixed(2)}</span>
                  <span className="flex items-center gap-1">
                    <span className="w-8">{formatPercent(percent(joined, total), 0)}</span>
                    <span className="rounded-full bg-inverse px-2 py-0.5 text-xs font-semibold text-white">{joined}</span>
                    <span className="text-xs text-ink-2">{dropped}</span>
                  </span>
                  <span
                    className={`flex size-5 items-center justify-center rounded-full ${open ? "bg-brand text-white" : "text-muted"}`}
                  >
                    <ChevronDown size={13} className={open ? "rotate-180" : ""} />
                  </span>
                </button>
                {open && (
                  <RecruiterDetail
                    group={group}
                    badges={badgesFor(group.key)}
                    history={allTasks.filter((task) => task.assignedTo?._id === group.key)}
                  />
                )}
              </li>
            );
          })}
          {recruiters.length === 0 && (
            <li className="rounded-2xl bg-surface px-3 py-10 text-center text-[13px] text-muted ring-1 ring-line">
              No assigned tasks in this period.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
