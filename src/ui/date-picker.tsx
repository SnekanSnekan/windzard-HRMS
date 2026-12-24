"use client";

import { useRef, useState } from "react";
import { endOfDay, format, isValid, parse, parseISO, startOfDay } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { DateRange } from "react-day-picker";

import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";

/*
 * Calendar pickers for every date field (replaces the native date, datetime and
 * month inputs). Values keep the formats the native inputs used, so forms,
 * schemas and the API payloads are unchanged:
 *   date      "yyyy-MM-dd"           (typed as dd-mm-yyyy, or picked)
 *   datetime  "yyyy-MM-ddTHH:mm"     (pick the day, then the time)
 *   month     "yyyy-MM"
 * `min` / `max` grey out days outside the allowed window. A date typed by hand
 * that is not a real day is passed on as typed, so the form's date validation
 * shows its inline message instead of the value being dropped.
 */

// same chrome as the other form controls (the legacy CSS forces native inputs, so it is drawn on a wrapper)
const chrome =
  "flex min-h-10 w-full items-center gap-2 rounded-xl bg-surface px-3 text-[13px] ring-1 ring-input transition-shadow focus-within:ring-2 focus-within:ring-brand-100 has-[[aria-invalid=true]]:ring-brand";

const RED_BUTTON = "bg-[#ef4444] text-white hover:bg-[#dc2626]";

export type DatePickerKind = "date" | "datetime" | "month";

/** Roughly how tall each calendar popup is, for a six-week month */
const POPUP_HEIGHT = { date: 410, datetime: 465, month: 290 } as const;

/**
 * Scroll the field up so its calendar fits below it.
 *
 * The popup opens above the field when there is no room underneath. Calendars
 * should open below, so room is made first, in whichever page or dialog area
 * scrolls. The field itself stays clear of the app header. Where nothing can
 * scroll far enough, opening above remains the fallback.
 */
function makeRoomBelow(field: HTMLElement | null, height: number) {
  if (!field) return;
  const HEADER = 88;
  for (let area = field.parentElement; area; area = area.parentElement) {
    const { top, bottom } = field.getBoundingClientRect();
    const missing = Math.min(bottom + height - window.innerHeight, top - HEADER);
    if (missing <= 0) return;
    const scrolls = area === document.scrollingElement || /auto|scroll/.test(getComputedStyle(area).overflowY);
    if (scrolls) area.scrollBy({ top: missing, behavior: "instant" });
  }
}

const parseValue = (kind: DatePickerKind, value: string) => {
  if (!value) return null;
  const date = kind === "month" ? parse(value, "yyyy-MM", new Date()) : parseISO(value);
  return isValid(date) ? date : null;
};

const toValue = (kind: DatePickerKind, date: Date, time = "09:00") =>
  kind === "month" ? format(date, "yyyy-MM") : kind === "date" ? format(date, "yyyy-MM-dd") : `${format(date, "yyyy-MM-dd")}T${time}`;

const display = (kind: DatePickerKind, value: string) => {
  const date = parseValue(kind, value);
  if (!date) return value; // unparsable text stays visible, as typed
  return kind === "date" ? format(date, "dd-MM-yyyy") : kind === "month" ? format(date, "MMMM yyyy") : format(date, "dd-MM-yyyy, hh:mm a");
};

/** dd-mm-yyyy as it is typed: digits only, dashes added */
const mask = (raw: string) => {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join("-");
};

type Props = {
  id?: string;
  kind: DatePickerKind;
  value: string;
  onValueChange: (value: string) => void;
  min?: string;
  max?: string;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  name?: string;
};

function MonthGrid({ value, onPick, min, max }: { value: string; onPick: (month: Date) => void; min?: Date; max?: Date }) {
  const selected = parseValue("month", value);
  const [year, setYear] = useState((selected ?? new Date()).getFullYear());
  return (
    <div className="flex w-64 flex-col gap-3 p-1">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous year" onClick={() => setYear((y) => y - 1)} className="flex size-8 items-center justify-center rounded-full ring-1 ring-line hover:bg-well">
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <p className="text-[13px] font-semibold text-ink">{year}</p>
        <button type="button" aria-label="Next year" onClick={() => setYear((y) => y + 1)} className="flex size-8 items-center justify-center rounded-full ring-1 ring-line hover:bg-well">
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 12 }, (_, month) => {
          const date = new Date(year, month, 1);
          const off = (min && endOfDay(new Date(year, month + 1, 0)) < min) || (max && date > max);
          const active = selected && selected.getFullYear() === year && selected.getMonth() === month;
          return (
            <button
              key={month}
              type="button"
              disabled={Boolean(off)}
              onClick={() => onPick(date)}
              className={cn("h-9 rounded-xl text-[13px] font-medium outline-none hover:bg-well focus-visible:ring-2 focus-visible:ring-[#ef4444]/50 disabled:opacity-30", active && RED_BUTTON)}
            >
              {format(date, "MMM")}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One date (or datetime, or month) with a calendar popover. */
export function DatePicker({ id, kind, value, onValueChange, min, max, invalid, disabled, placeholder, className, name }: Props) {
  const [open, setOpen] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null); // the calendar lines up with the whole field, not the icon
  const openCalendar = () => {
    makeRoomBelow(fieldRef.current, POPUP_HEIGHT[kind]);
    setOpen(true);
  };
  const [text, setText] = useState<string | null>(null); // set while typing a date
  /*
   * A pick waiting to be confirmed with OK.
   *
   * Choosing a day used to call `onValueChange` and shut the popover in one
   * go, so there was no way to look at the choice before it took effect, and a
   * mis-click was already saved into the form. The calendar now stages the pick
   * here and only OK hands it over. Null means nothing is pending, so `value`
   * is what shows — which is also the state the popover is discarded back to.
   */
  const [draft, setDraft] = useState<string | null>(null);
  const working = draft ?? value;
  const date = parseValue(kind, working);
  const minDate = min ? parseValue("datetime", min) ?? parseValue("date", min) : null;
  const maxDate = max ? parseValue("datetime", max) ?? parseValue("date", max) : null;
  const time = kind === "datetime" && working.includes("T") ? working.slice(11, 16) : "09:00";
  const typed = kind === "date";

  const commitTyped = (raw: string) => {
    const masked = mask(raw);
    setText(masked);
    setDraft(null); // typing supersedes whatever the calendar had staged
    if (masked === "") return onValueChange("");
    if (masked.length < 10) return;
    const parsed = parse(masked, "dd-MM-yyyy", new Date());
    // a complete entry is picked up as a real day, or kept as typed so validation can report it
    onValueChange(isValid(parsed) && format(parsed, "dd-MM-yyyy") === masked ? format(parsed, "yyyy-MM-dd") : masked);
  };

  const allowed = (day: Date) => (!minDate || endOfDay(day) >= minDate) && (!maxDate || startOfDay(day) <= maxDate);

  const calendar = (
    <PopoverContent anchor={fieldRef} align="start" sideOffset={6} className="max-h-(--available-height) w-auto gap-3 overflow-y-auto rounded-2xl bg-popover p-3 shadow-xl">
      {kind === "month" ? (
        <MonthGrid
          value={working}
          min={minDate ?? undefined}
          max={maxDate ?? undefined}
          onPick={(month) => setDraft(toValue("month", month))}
        />
      ) : (
        <Calendar
          mode="single"
          selected={date ?? undefined}
          defaultMonth={date ?? minDate ?? new Date()}
          disabled={[...(minDate ? [{ before: startOfDay(minDate) }] : []), ...(maxDate ? [{ after: maxDate }] : [])]}
          onSelect={(day) => {
            if (!day) return;
            setText(null);
            // staged only: OK is what applies it
            setDraft(toValue(kind, day, time));
          }}
        />
      )}

      {kind === "datetime" && (
        <label className="flex items-center justify-between gap-3 rounded-xl bg-well px-3 py-2 text-[13px] ring-1 ring-line">
          <span className="font-medium text-ink-2">Time</span>
          <input
            type="time"
            value={time}
            disabled={!date}
            onChange={(event) => date && setDraft(toValue("datetime", date, event.target.value || "09:00"))}
            className="border-0 bg-transparent text-ink outline-none disabled:opacity-50"
          />
        </label>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
        <button
          type="button"
          onClick={() => {
            onValueChange("");
            setText(null);
            setDraft(null);
            setOpen(false);
          }}
          className="rounded-full px-3 py-1.5 text-xs font-medium text-ink-2 hover:bg-well"
        >
          Clear
        </button>
        {/* Confirms the staged pick. Disabled until there is one — and when the
            staged day falls outside min/max, which the grid already greys out
            but a keyboard pick could still land on. */}
        <button
          type="button"
          disabled={!date || !allowed(date)}
          onClick={() => {
            onValueChange(working);
            setText(null);
            setDraft(null);
            setOpen(false);
          }}
          className={cn("rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-40", RED_BUTTON)}
        >
          OK
        </button>
      </div>
    </PopoverContent>
  );

  return (
    <div ref={fieldRef} className={cn(chrome, disabled && "opacity-60", className)}>
      {typed ? (
        <input
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder ?? "dd-mm-yyyy"}
          value={text ?? display(kind, value)}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid && id ? `${id}-error` : undefined}
          onChange={(event) => commitTyped(event.target.value)}
          // clicking anywhere on the box opens the calendar, not only the icon
          onClick={() => !open && openCalendar()}
          onBlur={() => {
            // a half-typed date is passed on as typed so the form can report it
            if (text && text.length < 10) onValueChange(text);
            setText(null);
          }}
          className="min-w-0 flex-1 border-0 bg-transparent py-2 tabular-nums text-ink outline-none placeholder:text-subtle"
        />
      ) : (
        <button
          id={id}
          type="button"
          disabled={disabled}
          onClick={openCalendar}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid && id ? `${id}-error` : undefined}
          className={cn("min-w-0 flex-1 truncate py-2 text-left outline-none", value ? "text-ink" : "text-subtle")}
        >
          {value ? display(kind, value) : (placeholder ?? (kind === "month" ? "Select month" : "Select date and time"))}
        </button>
      )}

      {/* Closing any other way than OK — outside click, Escape — throws the
          staged pick away, so the field keeps the value it already had. */}
      <Popover
        open={open && !disabled}
        onOpenChange={(next) => {
          if (next) return openCalendar();
          setOpen(false);
          setDraft(null);
        }}
      >
        <PopoverTrigger
          disabled={disabled}
          aria-label="Open calendar"
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted outline-none hover:bg-well hover:text-[#ef4444] focus-visible:ring-2 focus-visible:ring-[#ef4444]/50"
        >
          <CalendarDays size={16} aria-hidden="true" />
        </PopoverTrigger>
        {calendar}
      </Popover>
    </div>
  );
}

/** A from and to date in one single-month calendar. */
export function DateRangePicker({
  id,
  from,
  to,
  onChange,
  max,
  className,
  placeholder = "Select dates",
}: {
  id?: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  max?: string;
  className?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const start = parseValue("date", from);
  const end = parseValue("date", to);
  const maxDate = max ? parseValue("date", max) : null;
  const selected: DateRange | undefined = start || end ? { from: start ?? undefined, to: end ?? undefined } : undefined;
  const label = start && end ? `${format(start, "dd MMM yyyy")} – ${format(end, "dd MMM yyyy")}` : start ? `${format(start, "dd MMM yyyy")} – …` : placeholder;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) makeRoomBelow(triggerRef.current, POPUP_HEIGHT.date);
        setOpen(next);
      }}
    >
      <PopoverTrigger
        ref={triggerRef}
        id={id}
        className={cn(chrome, "justify-between text-left outline-none", start ? "text-ink" : "text-subtle", className)}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarDays size={15} className="shrink-0 text-muted" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        {start && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear dates"
            onClick={(event) => {
              event.stopPropagation();
              onChange("", "");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onChange("", "");
              }
            }}
            className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted hover:bg-well"
          >
            <X size={13} aria-hidden="true" />
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="max-h-(--available-height) w-auto max-w-[calc(100vw-1.5rem)] gap-3 overflow-auto rounded-2xl bg-popover p-3 shadow-xl">
        <Calendar
          mode="range"
          numberOfMonths={1}
          selected={selected}
          defaultMonth={start ?? new Date()}
          disabled={maxDate ? [{ after: maxDate }] : undefined}
          onSelect={(range) => {
            onChange(range?.from ? format(range.from, "yyyy-MM-dd") : "", range?.to ? format(range.to, "yyyy-MM-dd") : "");
            if (range?.from && range?.to && range.to.getTime() !== range.from.getTime()) setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
