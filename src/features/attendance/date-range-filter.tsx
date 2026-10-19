"use client";

import { endOfDay, endOfWeek, format, isWithinInterval, parseISO, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { cn } from "@/lib/cn";
import { dateError } from "@/fields/date-rules";
import { Button } from "@/ui/button";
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

/** Today / This Week / This Month / Custom Date Range with a Clear button. Custom ranges may be in the past. */
export function DateRangeFilterControls({ filter, className }: { filter: DateRangeFilter; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end gap-3", className)}>
      <div role="group" aria-label="Filter by date" className="flex w-fit flex-wrap gap-1 rounded-full bg-well p-1">
        {dateRanges.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter.range === key}
            onClick={() => filter.setRange(key)}
            className={cn(
              "h-8 rounded-full px-4 text-xs font-semibold text-ink-2 transition-colors hover:text-ink",
              filter.range === key && "bg-surface text-ink shadow-sm ring-1 ring-line"
            )}
          >
            {labels[key]}
          </button>
        ))}
      </div>

      {filter.range === "custom" && (
        <FieldShell id="range-dates" label="Dates" error={filter.fromError || filter.toMessage} className="w-72 max-w-full">
          <DateRangePicker
            id="range-dates"
            from={filter.from}
            to={filter.to}
            max={filter.todayIso}
            onChange={filter.setDates}
          />
        </FieldShell>
      )}

      {filter.active && (
        <Button variant="ghost" onClick={filter.clear}>
          Clear filter
        </Button>
      )}
    </div>
  );
}
