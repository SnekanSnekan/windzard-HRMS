import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Star } from "lucide-react";

import type { PersonRef } from "@/queries/dashboard";
import { Avatar } from "@/ui/avatar";
import { formatNumber, formatPercent } from "../lib/metrics";
import { PunchCard } from "./punch-card";

/* ---------- small shared bits ---------- */

export function Delta({ value, tone = "brand" }: { value: number | null; tone?: "brand" | "plain" }) {
  if (value === null) return null;
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight;
  const toneClass = tone === "brand" ? "bg-brand px-1.5 py-0.5 text-white" : "text-ink-2";
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full text-[11px] font-semibold ${toneClass}`}>
      <Icon size={11} strokeWidth={2.5} />
      {formatPercent(Math.abs(value))}
    </span>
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
};

export function Headline({ label, value, delta, badge, footnote, isLoading }: HeadlineProps) {
  return (
    <div className="min-w-0 xl:self-center">
      <p className="text-[15px] font-semibold">{label}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <p
          className={`text-[40px] font-semibold leading-none tracking-tight ${isLoading ? "animate-pulse text-subtle" : ""}`}
        >
          {isLoading ? "—" : formatNumber(value)}
        </p>
        <Delta value={delta} />
        {badge && (
          <span className="rounded-full px-1.5 py-0.5 text-[11px] font-semibold text-brand ring-1 ring-brand-100">
            {badge}
          </span>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{footnote}</p>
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

function KpiTile({ kpi }: { kpi: Kpi }) {
  const body = (
    <>
      <p className="text-xs font-medium text-ink-2">{kpi.label}</p>
      <p
        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
          kpi.highlight ? "bg-brand text-white" : "bg-well text-muted"
        }`}
      >
        {kpi.value}
      </p>
      <p className="flex min-h-4 items-center justify-center gap-1 text-[11px] text-ink-2">
        {kpi.delta !== undefined ? <Delta value={kpi.delta} tone="plain" /> : null}
        {kpi.sub}
      </p>
    </>
  );
  const className = `flex min-w-0 flex-col items-center justify-between gap-1.5 rounded-2xl bg-surface px-2 py-3 text-center ${
    kpi.highlight ? "ring-2 ring-brand" : "ring-1 ring-line"
  }`;

  return kpi.href ? (
    <Link href={kpi.href} className={`${className} hover:ring-brand`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

type KpiRowProps = {
  leader: { title: string; value: string; person?: PersonRef; name: string; href: string } | null;
  userId?: string;
  kpis: Kpi[];
};

export function KpiRow({ leader, userId, kpis }: KpiRowProps) {
  return (
    <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] xl:w-176 xl:shrink-0">
      {leader ? (
        <Link
          href={leader.href}
          className="flex min-w-0 flex-col justify-between gap-2 rounded-2xl bg-surface p-3.5 ring-1 ring-line hover:ring-brand"
        >
          <p className="flex items-center justify-between text-xs text-muted">
            {leader.title} <Star size={13} />
          </p>
          <p className="text-xl font-semibold leading-none">{leader.value}</p>
          <p className="flex items-center gap-2 text-[13px] font-medium">
            {leader.person && <Avatar person={leader.person} size="xs" />}
            <span className="truncate">{leader.name}</span>
            <ChevronRight size={14} className="ml-auto shrink-0 text-muted" />
          </p>
        </Link>
      ) : (
        <div className="rounded-2xl bg-well" />
      )}

      <PunchCard userId={userId} />

      <div className="col-span-2 grid grid-cols-3 gap-2 sm:col-span-3">
        {kpis.map((kpi) => (
          <KpiTile key={kpi.label} kpi={kpi} />
        ))}
      </div>
    </div>
  );
}
