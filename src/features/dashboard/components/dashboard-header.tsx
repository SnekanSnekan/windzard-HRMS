"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Download, Plus, Share, SlidersHorizontal } from "lucide-react";

import type { PersonRef } from "@/queries/dashboard";
import { Avatar } from "@/ui/avatar";
import { BrandMark } from "@/ui/brand-mark";
import { DatePicker } from "@/ui/date-picker";
import { Select } from "@/ui/form-controls";
import { PERIOD_OPTIONS, isMonthPeriod, shortName, type Period } from "../lib/metrics";

type DashboardHeaderProps = {
  greeting: string;
  people: PersonRef[];
  period: Period;
  onPeriodChange: (period: Period) => void;
  rangeLabel: string;
  /** HR-EMP:view: the + chip opens Users instead of Tasks */
  canSeeUsers: boolean;
};

const iconButton =
  "flex size-9 items-center justify-center rounded-full text-ink-2 ring-1 ring-line hover:text-brand hover:ring-brand-100";

export function DashboardHeader({
  greeting,
  people,
  period,
  onPeriodChange,
  rangeLabel,
  canSeeUsers,
}: DashboardHeaderProps) {
  const [copied, setCopied] = useState(false);
  const pickingMonth = isMonthPeriod(period);
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* chip row (reference: + · people chips · brand chip | filters · download · share) */}
      <div className="flex flex-wrap items-center gap-2">
        <Link href={canSeeUsers ? "/allusers" : "/tasks"} aria-label={canSeeUsers ? "Users" : "Tasks"} className={iconButton}>
          <Plus size={16} />
        </Link>
        {people.map((person) => (
          <span
            key={person._id}
            className="flex h-9 items-center gap-2 rounded-full pl-1 pr-3.5 text-[13px] font-medium ring-1 ring-line"
          >
            <Avatar person={person} size="sm" />
            {shortName(person)}
          </span>
        ))}
        <span className="flex size-9 items-center justify-center rounded-full ring-1 ring-line" title="Windzard">
          <BrandMark variant="mark" width={20} height={16} className="h-auto w-5" />
        </span>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/tasks" title="Filter tasks" aria-label="Filter tasks" className={iconButton}>
            <SlidersHorizontal size={15} />
          </Link>
          <button type="button" onClick={() => window.print()} title="Print or save as PDF" aria-label="Print or save as PDF" className={iconButton}>
            <Download size={15} />
          </button>
          <button type="button" onClick={share} title="Copy link" aria-label="Copy link" className={iconButton}>
            {copied ? <Check size={15} className="text-brand" /> : <Share size={15} />}
          </button>
        </div>
      </div>

      {/* title + period filter */}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <p className="text-xs text-muted">{greeting}</p>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-subtle text-shadow-xs dark:text-white">Dashboard</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[13px]">
          {/* the app's own dropdown and month calendar, not the browser's */}
          <Select
            id="dashboard-period"
            value={pickingMonth ? "month" : period}
            onValueChange={(value) => onPeriodChange(value === "month" ? `month:${thisMonth}` : (value as Period))}
            options={[...PERIOD_OPTIONS, { value: "month", label: "Pick a month" }]}
            className="w-44 rounded-full font-medium"
          />
          {pickingMonth && (
            <DatePicker
              id="dashboard-month"
              kind="month"
              value={period.slice(6)}
              max={thisMonth}
              onValueChange={(value) => value && onPeriodChange(`month:${value}`)}
              className="w-48 rounded-full font-medium"
            />
          )}
          <span className="rounded-full bg-well px-3.5 py-2 font-medium text-ink-2">{rangeLabel}</span>
        </div>
      </div>
    </div>
  );
}
