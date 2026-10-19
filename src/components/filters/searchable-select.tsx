"use client";

import { useId, useMemo, useState } from "react";
import { ChevronDown, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DEFAULT_LIMIT, rankAll, type FilterOption } from "./rank-options";

export { rankOptions } from "./rank-options";
export type { FilterOption } from "./rank-options";

export type SearchableSelectProps = {
  options: FilterOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  /** Adds a pinned first option (value "") meaning "All". It is shown in addition to the top 5 matches. */
  allLabel?: string;
  emptyText?: string;
  id?: string;
  "aria-label"?: string;
  className?: string;
  disabled?: boolean;
  clearable?: boolean;
  searchable?: boolean;
  /** Free-text mode: the typed text itself can become the value (suggestions stay available). */
  allowCustomValue?: boolean;
  /** Called as the person types, so the options can be fetched from the API. */
  onQueryChange?: (query: string) => void;
};

const CUSTOM = "custom:";
const OPTION = "option:";

/**
 * Searchable filter dropdown (Popover + cmdk). Ranking is done here, not by
 * cmdk: prefix matches first, then contains, top 5 only.
 */
export function SearchableSelect({
  options,
  value,
  onValueChange,
  placeholder = "Select",
  searchPlaceholder = "Search...",
  allLabel,
  emptyText = "No results",
  id,
  "aria-label": ariaLabel,
  className,
  disabled,
  clearable,
  searchable = true,
  allowCustomValue,
  onQueryChange,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listId = useId();

  const setSearch = (next: string) => {
    setQuery(next);
    onQueryChange?.(next);
  };

  const ranked = useMemo(() => rankAll(options, query), [options, query]);
  const shown = ranked.slice(0, DEFAULT_LIMIT);
  const hidden = ranked.length - shown.length;

  const text = query.trim();
  const exact = options.some((option) => option.label.toLowerCase() === text.toLowerCase());
  // Custom row goes first so Enter commits exactly what was typed (legacy text-box behaviour)
  const showCustom = Boolean(allowCustomValue && text && !exact);
  const showAll = Boolean(allLabel) && (!text || (allLabel ?? "").toLowerCase().includes(text.toLowerCase()));

  const selected = options.find((option) => option.value === value);
  const label = selected?.label ?? (allowCustomValue && value ? value : "");
  const display = label || (value === "" && allLabel ? allLabel : "");

  const pick = (next: string) => {
    onValueChange(next);
    setOpen(false);
  };

  return (
    <div className={cn("relative w-full", className)}>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setSearch("");
        }}
      >
        <PopoverTrigger
          id={id}
          disabled={disabled}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-label={ariaLabel}
          className={cn(
            "flex min-h-10 w-full items-center justify-between gap-2 rounded-xl bg-surface px-3 text-left text-[13px] ring-1 ring-line transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-50 data-popup-open:ring-2 data-popup-open:ring-brand-100",
            clearable && value && "pr-14"
          )}
        >
          <span className={cn("truncate", display ? "text-ink" : "text-subtle")}>{display || placeholder}</span>
          <ChevronDown size={15} className="shrink-0 text-muted" aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="start" className={cn("w-(--anchor-width) gap-0 p-1", searchable && "min-w-56")}>
          <Command shouldFilter={false} loop className="p-0">
            {searchable && (
              <CommandInput
                value={query}
                onValueChange={setSearch}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                autoFocus
              />
            )}
            <CommandList id={listId} className={searchable ? "mt-1" : "mt-0"}>
              {showCustom && (
                <CommandItem value={CUSTOM + text} onSelect={() => pick(text)}>
                  <span className="truncate">Use “{text}”</span>
                </CommandItem>
              )}
              {showAll && (
                <CommandItem value={OPTION} data-checked={value === ""} onSelect={() => pick("")}>
                  <span className="truncate">{allLabel}</span>
                </CommandItem>
              )}
              {shown.map((option) => (
                <CommandItem
                  key={option.value}
                  value={OPTION + option.value}
                  data-checked={option.value === value}
                  onSelect={() => pick(option.value)}
                >
                  <span className="truncate">{option.label}</span>
                </CommandItem>
              ))}
              {shown.length === 0 && !showCustom && !showAll && <CommandEmpty>{emptyText}</CommandEmpty>}
            </CommandList>
            {hidden > 0 && (
              <p className="px-2 pt-1 pb-0.5 text-xs text-muted-foreground" aria-live="polite">
                Showing top {DEFAULT_LIMIT} of {ranked.length} matches
              </p>
            )}
          </Command>
        </PopoverContent>
      </Popover>
      {clearable && value && !disabled && (
        <button
          type="button"
          aria-label="Clear selection"
          onClick={() => onValueChange("")}
          className="absolute top-1/2 right-8 flex size-5 -translate-y-1/2 items-center justify-center rounded-full text-muted outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-brand-100"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
