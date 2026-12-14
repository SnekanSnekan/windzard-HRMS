import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  ListChecks,
  Star,
  TrendingUp,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { EMPTY_DISPLAY } from "@/lib/display";
import type { PersonRef } from "@/queries/dashboard";
import { Avatar } from "@/ui/avatar";
import { formatNumber, formatPercent } from "../lib/metrics";
import { PunchCard } from "./punch-card";
import { useCan } from "@/features/rbac/use-permissions";

/* ---------- small shared bits ---------- */

export function Delta({ value, tone = "brand" }: { value: number | null; tone?: "brand" | "plain" }) {
  if (value === null) return null;
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight;
  const sign = value >= 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-brand/10 text-brand";
  const toneClass = tone === "brand" ? `${sign} px-2 py-0.5` : value >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-brand";
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full text-[11px] font-semibold ${toneClass}`}>
      <Icon size={11} strokeWidth={2.5} />
      {formatPercent(Math.abs(value))}
    </span>
  );
}

/** Small area trend for the Tasks card; fades out to the right like the reference. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values);
  const span = Math.max(max - min, 1);
  const points = values.map((value, index) => [(index / (values.length - 1)) * 200, 8 + (1 - (value - min) / span) * 44] as const);
  const line = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-2/5 sm:block">
      <defs>
        <linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-brand)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--color-brand)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="spark-fade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.35" stopColor="white" stopOpacity="1" />
          <stop offset="1" stopColor="white" stopOpacity="0.2" />
        </linearGradient>
        <mask id="spark-mask">
          <rect width="200" height="60" fill="url(#spark-fade)" />
        </mask>
      </defs>
      <g mask="url(#spark-mask)">
        <path d={`${line} L200,60 L0,60 Z`} fill="url(#spark-fill)" />
        <path d={line} fill="none" stroke="var(--color-brand)" strokeOpacity="0.55" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/* ---------- headline (reference: "Revenue  $528,976.82  [7.9%] [$27,335.09]") ---------- */

type HeadlineProps = {
  label: string;
  value: number;
  delta: number | null;
  badge: string | null;
  footnote: ReactNode;
  isLoading: boolean;
  /** monthly task counts for the small trend */
  trend?: number[];
};

export function Headline({ label, value, delta, badge, footnote, isLoading, trend }: HeadlineProps) {
  return (
    <div className="relative flex min-w-0 items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-br from-surface via-surface to-brand-50 p-4 shadow-[0_10px_30px_-18px_rgb(230_73_76/0.35)] ring-1 ring-line sm:p-5 xl:flex-1 dark:to-brand/15">
      {trend && <Sparkline values={trend} />}
      <span className="relative flex size-16 shrink-0 items-center justify-center rounded-full bg-surface shadow-[0_6px_18px_-8px_rgb(230_73_76/0.5)]">
        <span className="flex size-10 items-center justify-center rounded-full bg-linear-to-br from-brand to-brand-600 text-white">
          <ListChecks size={20} aria-hidden="true" />
        </span>
      </span>
      <div className="relative min-w-0">
        <p className="text-[15px] font-medium text-ink-2">{label}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <p className={`text-[40px] font-semibold leading-none tracking-tight ${isLoading ? "animate-pulse text-subtle" : ""}`}>
            {isLoading ? "—" : formatNumber(value)}
          </p>
          <Delta value={delta} />
          {badge && <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">{badge}</span>}
        </div>
        <p className="mt-2 text-xs text-muted">{footnote}</p>
      </div>
    </div>
  );
}

/* ---------- KPI cards (reference: Top sales / Best deal / Deals / Value / Win rate) ---------- */

export type Kpi = {
  label: string;
  value: string;
  delta?: number | null;
  sub?: string;
  highlight?: boolean;
  href?: string;
};

const tones = {
  blue: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  green: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  red: "bg-brand text-white",
} as const;

/** Icon and colour per KPI (admin and employee presets share the labels that overlap). */
const kpiLook: Record<string, { icon: LucideIcon; tone: keyof typeof tones }> = {
  Employees: { icon: Users, tone: "blue" },
  Present: { icon: CalendarCheck, tone: "red" },
  Joined: { icon: UserCheck, tone: "blue" },
  Interviews: { icon: CalendarClock, tone: "red" },
  "Join rate": { icon: TrendingUp, tone: "green" },
};

const tileShadow = "shadow-[0_10px_24px_-18px_rgb(28_28_32/0.35)]";

function KpiTile({ kpi }: { kpi: Kpi }) {
  const look = kpiLook[kpi.label] ?? { icon: TrendingUp, tone: "blue" as const };
  const Icon = look.icon;
  const body = (
    <>
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-2">
        <span className={`flex size-6 shrink-0 items-center justify-center rounded-lg ${tones[kpi.highlight ? "red" : look.tone]}`}>
          <Icon size={13} aria-hidden="true" />
        </span>
        <span className="truncate">{kpi.label}</span>
      </p>
      <p className={`text-xl font-semibold leading-none ${kpi.highlight ? "text-brand" : "text-ink"}`}>{kpi.value}</p>
      <p className="flex min-h-4 items-center gap-1 text-[11px] text-ink-2">
        {kpi.delta !== undefined ? <Delta value={kpi.delta} tone="plain" /> : null}
        {kpi.sub}
      </p>
    </>
  );
  const className = `flex min-w-0 flex-col justify-between gap-2 rounded-2xl px-2.5 py-3 ${tileShadow} ${
    kpi.highlight ? "bg-linear-to-br from-surface to-brand-50 ring-1 ring-brand/50 dark:to-brand/15" : "bg-surface ring-1 ring-line"
  }`;

  return kpi.href ? (
    <Link href={kpi.href} className={`${className} hover:ring-brand`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

/**
 * The leading tile: who is top of the board this period.
 *
 * `value` and `name` are optional because the period may have nothing to rank
 * — a month with no tasks has no top recruiter. That used to be rendered as
 * `<div className="rounded-2xl bg-well" />`: a blank grey rectangle in the
 * middle of the row, which reads as a tile that failed to load rather than as
 * an empty result. The title still says what the tile is, and the value falls
 * back to the dash every empty value in the app uses.
 */
export type LeaderTile = {
  title: string;
  href: string;
  /** absent when there is nothing to rank in this period */
  value?: string;
  person?: PersonRef;
  name?: string;
};

/**
 * The leader tile, filled or empty.
 *
 * Empty keeps the tile's shape, its chip and its title, and shows the dash —
 * so the row reads as "top recruiter: nothing yet" instead of losing a tile.
 * It is not a link when there is nothing to open, and the chip loses its
 * colour, which is what tells the two states apart at a glance.
 */
function Leader({ leader }: { leader: LeaderTile | null }) {
  const shell = `flex min-w-0 flex-col justify-between gap-2 rounded-2xl bg-surface p-3.5 ring-1 ring-line ${tileShadow}`;

  if (!leader || leader.value === undefined) {
    return (
      <div className={shell}>
        <p className="flex items-center gap-2 text-xs text-ink-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-well text-muted">
            <Star size={14} aria-hidden="true" />
          </span>
          {leader?.title ?? "Top recruiter"}
        </p>
        <p className="text-xl font-semibold leading-none text-subtle">{EMPTY_DISPLAY}</p>
        <p className="truncate text-[13px] text-muted">Nothing in this period</p>
      </div>
    );
  }

  return (
    <Link href={leader.href} className={`${shell} hover:ring-brand`}>
      <p className="flex items-center gap-2 text-xs text-ink-2">
        <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${tones.blue}`}>
          <Star size={14} aria-hidden="true" />
        </span>
        {leader.title}
      </p>
      <p className="text-xl font-semibold leading-none">{leader.value}</p>
      <p className="flex items-center gap-2 text-[13px] font-medium">
        {leader.person && <Avatar person={leader.person} size="xs" />}
        <span className="truncate">{leader.name}</span>
        <ChevronRight size={14} className="ml-auto shrink-0 text-muted" />
      </p>
    </Link>
  );
}

type KpiRowProps = {
  leader: LeaderTile | null;
  userId?: string;
  kpis: Kpi[];
};

export function KpiRow({ leader, userId, kpis }: KpiRowProps) {
  // punching in and out is SS-ATT:create
  const canPunch = useCan("SS-ATT", "create");
  return (
    <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] xl:w-176 xl:shrink-0">
      <Leader leader={leader} />

      {canPunch && <PunchCard userId={userId} />}

      <div className="col-span-2 grid grid-cols-3 gap-2 sm:col-span-3">
        {kpis.map((kpi) => (
          <KpiTile key={kpi.label} kpi={kpi} />
        ))}
      </div>
    </div>
  );
}
