"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, type DayPickerProps } from "react-day-picker"

import { cn } from "@/lib/utils"

/*
 * shadcn Calendar (react-day-picker v9) in the Windzard look: round day buttons,
 * Windzard red (#EF4444) for the selected day and range, a red ring on today,
 * month and year dropdowns in the header. Colours come from theme tokens, so
 * light and dark both work.
 */
const RED = "#ef4444"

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
        dropdown_root:
          "relative inline-flex h-8 items-center rounded-lg bg-well px-2.5 text-[13px] font-semibold text-ink ring-1 ring-line has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#ef4444]/50",
        dropdown: "absolute inset-0 cursor-pointer opacity-0",
        caption_label: "flex items-center gap-1 text-[13px] font-semibold text-ink",
        nav: "absolute inset-x-0 top-0 flex items-center justify-between",
        button_previous:
          "flex size-8 items-center justify-center rounded-full text-ink-2 ring-1 ring-line hover:bg-well disabled:opacity-40",
        button_next:
          "flex size-8 items-center justify-center rounded-full text-ink-2 ring-1 ring-line hover:bg-well disabled:opacity-40",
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
