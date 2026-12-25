"use client";

import { endOfDay, endOfWeek, format, isWithinInterval, parseISO, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { cn } from "@/lib/cn";
import { dateError } from "@/fields/date-rules";
import { FieldShell } from "@/ui/form-controls";
import { DateRangePicker } from "@/ui/date-picker";

export const dateRanges = ["today", "week", "month", "custom"] as const;
export type DateRangeKey = (typeof dateRanges)[number];

const labels: Record<DateRangeKey, string> = { today: "Today", week: "This Week", month: "This Month", custom: "Custom Date Range" };

/** Date filter state lives in the URL, like the other attendance filters. */
export function useDateRangeFilter() {
  const [state, setState] = useQueryStates({
    range: parseAsStringLiteral(dateRanges),
    from: parseAsString.withDefault(""),
    to: parseAsString.withDefault(""),
    // the table's page restarts when the filter changes
    page: parseAsString,
  });

  const { range, from, to } = state;
  const todayIso = format(new Date(), "yyyy-MM-dd");
  // the end can't precede the start; a bad pair is reported, not applied
  const fromError = dateError({}, from, { from, to });
  const toError = dateError({ after: "from", afterLabel: "the start date" }, to, { from, to });
  const toMessage = toError === "Cannot be before the start date" ? "End date cannot be before start date" : toError;

  const interval = (() => {
    const now = new Date();
    if (range === "today") return { start: startOfDay(now), end: endOfDay(now) };
    if (range === "week") return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
    if (range === "month") return { start: startOfMonth(now), end: endOfDay(now) };
    if (range === "custom" && !fromError && !toError && (from || to)) {
      return {
        start: from ? startOfDay(parseISO(from)) : new Date(1900, 0, 1),
        end: to ? endOfDay(parseISO(to)) : endOfDay(now),
      };
    }
    return null;
  })();

  const matches = (value: unknown) => {
    if (!interval) return true;
    if (typeof value !== "string") return false;
    const date = parseISO(value);
    return !Number.isNaN(date.getTime()) && isWithinInterval(date, interval);
  };

  /** The resolved window as plain dates, for the API's `from` / `to` parameters. */
  const bounds = interval
    ? { from: format(interval.start, "yyyy-MM-dd"), to: format(interval.end, "yyyy-MM-dd") }
    : { from: "", to: "" };

  return {
    range,
    from,
    to,
    bounds,
    todayIso,
    fromError,
    toMessage,
    active: Boolean(range),
    matches,
    setRange: (next: DateRangeKey) => void setState({ range: next, ...(next === "custom" ? {} : { from: null, to: null }), page: null }),
    setFrom: (value: string) => void setState({ from: value || null, page: null }),
    setTo: (value: string) => void setState({ to: value || null, page: null }),
    setDates: (from: string, to: string) => void setState({ from: from || null, to: to || null, page: null }),
    clear: () => void setState({ range: null, from: null, to: null, page: null }),
  };
}

export type DateRangeFilter = ReturnType<typeof useDateRangeFilter>;

/**
 * The date tabs above an attendance table: Today / This Week / This Month /
 * Custom Date Range, with an "all" tab in front when `allLabel` is given.
 * Without it, `fallback` is the tab lit while no range is picked. Custom
 * ranges may be in the past.
 */
export function DateRangeTabs({ filter, allLabel, fallback }: { filter: DateRangeFilter; allLabel?: string; fallback?: DateRangeKey }) {
  const current = filter.range ?? fallback ?? null;
  const tabs: { key: DateRangeKey | null; label: string }[] = [
    ...(allLabel ? [{ key: null, label: allLabel }] : []),
    ...dateRanges.map((key) => ({ key, label: labels[key] })),
  ];
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div role="group" aria-label="Filter by date" className="flex w-fit flex-wrap gap-1 rounded-3xl bg-well p-1">
        {tabs.map(({ key, label }) => (
          <button
            key={key ?? "all"}
            type="button"
            aria-pressed={current === key}
            onClick={() => (key ? filter.setRange(key) : filter.clear())}
            className={cn(
              "h-8 rounded-full px-4 text-xs font-semibold text-ink-2 transition-colors hover:text-ink",
              current === key && "bg-surface text-ink shadow-sm ring-1 ring-line"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {filter.range === "custom" && (
        <FieldShell id="range-dates" label="Dates" error={filter.fromError || filter.toMessage} className="w-72 max-w-full">
          <DateRangePicker id="range-dates" from={filter.from} to={filter.to} max={filter.todayIso} onChange={filter.setDates} />
        </FieldShell>
      )}
    </div>
  );
}
