"use client";

import { useEffect, useState } from "react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

/**
 * Page, page size, sort and the 14 filters of the old /tasks/Search panel live
 * in the URL (blueprint §9.1), under the same names the API reads.
 */
const parsers = {
  page: parseAsInteger.withDefault(1),
  limit: parseAsInteger.withDefault(10),
  sort: parseAsString.withDefault(""),
  // the search box; not one of the drawer's filters, so Reset and its count leave it alone
  q: parseAsString.withDefault(""),
  selectedCreatedDate: parseAsString.withDefault(""),
  selectedUpdatedDate: parseAsString.withDefault(""),
  searchName: parseAsString.withDefault(""),
  searchEmail: parseAsString.withDefault(""),
  searchPhone: parseAsString.withDefault(""),
  searchAssignedBy: parseAsString.withDefault(""),
  searchAssignedTo: parseAsString.withDefault(""),
  searchClients: parseAsString.withDefault(""),
  searchLocation: parseAsString.withDefault(""),
  searchStatus: parseAsString.withDefault(""),
  searchSourcedFrom: parseAsString.withDefault(""),
  selectedExperienceIn: parseAsString.withDefault(""),
  selectedCurrentOrganisation: parseAsString.withDefault(""),
  selectedCurrentCtc: parseAsString.withDefault(""),
};

export type TaskQuery = { page: number; limit: number; sort: string; q: string } & Record<FilterKey, string>;
export type FilterKey = Exclude<keyof typeof parsers, "page" | "limit" | "sort" | "q">;

export const FILTER_KEYS = Object.keys(parsers).filter((key) => !["page", "limit", "sort", "q"].includes(key)) as FilterKey[];

export function useTaskQuery() {
  const [query, setQuery] = useQueryStates(parsers);

  /** Change one filter and go back to page 1 (legacy refetched on every keystroke) */
  const setFilter = (key: FilterKey, value: string) => void setQuery({ [key]: value || null, page: null });

  /** "Reset": clears every filter and the page (the page size stays, as before) */
  const reset = () =>
    void setQuery({ ...Object.fromEntries(FILTER_KEYS.map((key) => [key, null])), page: null, sort: null });

  return { query: query as TaskQuery, setQuery, setFilter, reset };
}

/** Typing in a filter updates the URL at once; the request waits until typing pauses. */
export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}
