"use client"

import { useRef, type ChangeEvent } from "react"
import { Select } from "@base-ui/react/select"
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, type DayPickerProps, type DropdownProps } from "react-day-picker"

import { cn } from "@/lib/utils"

/*
 * shadcn Calendar (react-day-picker v9) in the Windzard look: round day buttons,
 * Windzard red (#EF4444) for the selected day and range, a red ring on today,
 * month and year dropdowns in the header. Colours come from theme tokens, so
 * light and dark both work.
 */
const RED = "#ef4444"

/**
 * The month and year pickers in the header.
 *
 * react-day-picker draws a native <select>, whose open list is the browser's
 * own plain box. This is the app's Select popup instead, so every calendar
 * (date, date and time, range) gets the same list. The day picker still
 * receives the change event it expects, so its navigation is untouched.
 */
function CalendarDropdown({ options = [], value, onChange, disabled, "aria-label": label }: DropdownProps) {
  const popupRef = useRef<HTMLDivElement>(null)
  const selected = options.find((option) => option.value === Number(value))

  return (
    <Select.Root
      value={selected?.value ?? null}
      disabled={disabled}
      onValueChange={(next) =>
        next !== null && onChange?.({ target: { value: String(next) } } as ChangeEvent<HTMLSelectElement>)
      }
      onOpenChange={(open) => {
        // a year list runs from 1920 to 2100: open it at the chosen year, not at the top
        if (open) requestAnimationFrame(() => popupRef.current?.querySelector("[data-selected]")?.scrollIntoView({ block: "center" }))
      }}
    >
      <Select.Trigger
        aria-label={label}
        className="inline-flex h-8 items-center gap-1 rounded-lg bg-well px-2.5 text-[13px] font-semibold text-ink ring-1 ring-line outline-none hover:ring-[#ef4444]/40 focus-visible:ring-2 focus-visible:ring-[#ef4444]/50 data-[popup-open]:ring-2 data-[popup-open]:ring-[#ef4444]/50"
      >
        <Select.Value>{() => selected?.label}</Select.Value>
        <Select.Icon className="text-muted">
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        {/* above the calendar's own popover (z-50) */}
        <Select.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-[60] outline-none">
          <Select.Popup
            ref={popupRef}
            className="wz-app max-h-64 min-w-[var(--anchor-width)] overflow-y-auto rounded-2xl bg-surface p-1 text-[13px] shadow-xl ring-1 ring-line"
          >
            {options.map((option) => (
              <Select.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="flex cursor-default items-center justify-between gap-3 rounded-xl px-3 py-1.5 text-ink outline-none data-[disabled]:opacity-40 data-[highlighted]:bg-well data-[selected]:font-semibold data-[selected]:text-[#ef4444]"
              >
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check className="size-3.5" aria-hidden="true" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

function Calendar({ className, classNames, showOutsideDays = true, ...props }: DayPickerProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      captionLayout="dropdown"
      startMonth={new Date(1920, 0)}
      endMonth={new Date(2100, 11)}
      weekStartsOn={1}
      className={cn("p-1", className)}
      classNames={{
        root: "w-fit",
        months: "relative flex flex-col gap-4 sm:flex-row",
        month: "flex flex-col gap-3",
        month_caption: "flex h-9 items-center justify-center px-9",
        dropdowns: "flex items-center justify-center gap-1.5",
        caption_label: "flex items-center gap-1 text-[13px] font-semibold text-ink",
        // the strip spans the header, so only its arrows may take clicks, not the gap over the month and year
        nav: "pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between",
        button_previous:
          "pointer-events-auto flex size-8 items-center justify-center rounded-full text-ink-2 ring-1 ring-line hover:bg-well disabled:opacity-40",
        button_next:
          "pointer-events-auto flex size-8 items-center justify-center rounded-full text-ink-2 ring-1 ring-line hover:bg-well disabled:opacity-40",
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "w-9 pb-1 text-center text-[11px] font-medium text-muted",
        week: "mt-1 flex w-full",
        day: "group/day relative size-9 p-0 text-center text-[13px]",
        day_button:
          "flex size-9 items-center justify-center rounded-full text-[13px] font-medium text-ink outline-none transition-colors hover:bg-well focus-visible:ring-2 focus-visible:ring-[#ef4444]/50 group-data-[disabled=true]/day:pointer-events-none",
        selected: "[&>button]:!bg-[#ef4444] [&>button]:!text-white [&>button]:shadow-[0_6px_14px_-6px_#ef4444] [&>button]:hover:!bg-[#dc2626]",
        today: "[&>button]:text-[#ef4444] [&>button]:ring-1 [&>button]:ring-[#ef4444]/60",
        outside: "[&>button]:text-muted/50",
        disabled: "[&>button]:opacity-30 [&>button]:pointer-events-none",
        hidden: "invisible",
        range_start: "rounded-l-full bg-[#ef4444]/10",
        range_middle: "bg-[#ef4444]/10 [&>button]:!bg-transparent [&>button]:!text-ink [&>button]:!shadow-none",
        range_end: "rounded-r-full bg-[#ef4444]/10",
        ...classNames,
      }}
      components={{
        Dropdown: CalendarDropdown,
        Chevron: ({ orientation, className: iconClass }) =>
          orientation === "left" ? (
            <ChevronLeft className={cn("size-4", iconClass)} aria-hidden="true" />
          ) : orientation === "right" ? (
            <ChevronRight className={cn("size-4", iconClass)} aria-hidden="true" />
          ) : (
            <ChevronRight className={cn("size-3.5 rotate-90 text-muted", iconClass)} aria-hidden="true" />
          ),
      }}
      {...props}
    />
  )
}

export { Calendar, RED }
