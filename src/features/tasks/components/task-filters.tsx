"use client";

import { useMemo, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";

import { useResourceList, type Doc } from "@/features/resources/use-resource";
import type { Session } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { FieldShell, TextInput } from "@/ui/form-controls";
import { ADMIN_STATUSES, FILTER_CTC, FILTER_SOURCES } from "../constants";
import { decodeFilterValues, toggleFilterValue } from "../filter-values";
import type { Task } from "../types";
import { FILTER_KEYS, type FilterKey, type TaskQuery } from "../use-task-query";
type Props = {
  session: Session;
  query: TaskQuery;
  setFilter: (key: FilterKey, value: string) => void;
  reset: () => void;
  /** rows of the current page: the legacy Name/Email/Phone/Organisation suggestions came from them */
  rows: Task[];
};

const isNil = (value: unknown) => value === "nil" || value === "NIL" || value === "Nil";
const unique = (values: unknown[]) => [
  ...new Set(values.filter((value): value is string => typeof value === "string" && value !== "" && !isNil(value))),
];

/**
 * The old /tasks/Search panel (blueprint D15: no longer a route). Each antd
 * AutoComplete is a text box with suggestions (native datalist); typing filters
 * as before, now as a literal substring (ledger #16).
 */
export function TaskFilters({ session, query, setFilter, reset, rows }: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { data: users = [] } = useResourceList("/api/users/allusers");
  const { data: clients = [] } = useResourceList("/api/clients");
  const { data: cities = [] } = useResourceList("/api/cities");
  const { data: states = [] } = useResourceList("/api/states");
  const { data: experiences = [] } = useResourceList("/api/experiences");
  const { data: statuses = [] } = useResourceList("/api/status");

  const lists = useMemo(() => {
    const field = (docs: Doc[], key: string) => unique(docs.map((doc) => doc[key]));
    return {
      name: field(rows, "candidateName"),
      email: field(rows, "candidateEmail"),
      phone: field(rows, "candidatePhone"),
      organisation: field(rows, "CurrentOrganisation"),
      assignedBy: field(
        users.filter((user) => user.userType === "employer"),
        "email",
      ),
      assignedTo: field(
        users.filter((user) => user.userType === "employee" && user.activeStatus === "active"),
        "email",
      ),
      clients: field(clients, "clientName"),
      location: unique([...states, ...cities].map((doc) => doc.name)),
      // tasks/page.js merged the API statuses with its own list, trimmed
      status: unique([...statuses.map((doc) => doc.name), ...ADMIN_STATUSES.map((status) => status.trim())]),
      sources: FILTER_SOURCES.map((source) => ({ value: source.value, label: source.name })),
      // shows the name, filters by the picked experience's id
      experience: experiences
        .filter((doc) => typeof doc.name === "string" && doc.name !== "" && !isNil(doc.name))
        .map((doc) => ({ value: String(doc._id), label: String(doc.name) })),
      ctc: FILTER_CTC,
    };
  }, [rows, users, clients, cities, states, statuses, experiences]);

  const active = FILTER_KEYS.filter((key) => query[key]).length;

  const text = (key: FilterKey, label: string, placeholder: string, list: string[]) => (
    <FilterBox
      key={key}
      id={`filter-${key}`}
      label={label}
      placeholder={placeholder}
      value={query[key]}
      onChange={(value) => setFilter(key, value)}
      suggestions={list.map((item) => ({ value: item, label: item }))}
    />
  );

  return (
    <>
      {/* The filters live in a drawer from the right; the page keeps only this button row. */}
      <div className="flex items-center gap-2">
        <Button className="h-11 px-6 text-sm" onClick={() => setFiltersOpen(true)} aria-haspopup="dialog">
          <SlidersHorizontal size={17} className="text-brand" />
          Filters
          {active > 0 && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand">{active}</span>}
        </Button>
        {active > 0 && (
          <Button size="sm" variant="ghost" onClick={reset}>
            <RotateCcw size={13} />
            Reset
          </Button>
        )}
      </div>

      <DialogPrimitive.Root open={filtersOpen} onOpenChange={setFiltersOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/30 duration-150 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
          <DialogPrimitive.Popup
            aria-describedby={undefined}
            className="wz-app fixed inset-y-1 right-1 z-50 flex w-full max-w-[680px] flex-col rounded-3xl bg-surface text-sm text-ink shadow-2xl ring-1 ring-line outline-none duration-200 data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right"
          >
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <SlidersHorizontal size={16} aria-hidden="true" />
                </span>
                <DialogPrimitive.Title className="text-[15px] font-semibold">
                  Filters{active > 0 ? ` (${active})` : ""}
                </DialogPrimitive.Title>
              </div>
              <DialogPrimitive.Close
                aria-label="Close"
                className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-well hover:text-ink"
              >
                <X size={16} aria-hidden="true" />
              </DialogPrimitive.Close>
            </header>

            {/* each filter applies as it changes, as before; the drawer only holds them */}
            <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 gap-3 overflow-y-auto px-5 py-4 sm:grid-cols-2">
              <FieldShell id="filter-created" label="Created Date:">
                <TextInput
                  id="filter-created"
                  kind="date"
                  value={query.selectedCreatedDate}
                  onValueChange={(value) => setFilter("selectedCreatedDate", value)}
                />
              </FieldShell>

              <FieldShell id="filter-updated" label="Updated Date:">
                <TextInput
                  id="filter-updated"
                  kind="date"
                  value={query.selectedUpdatedDate}
                  onValueChange={(value) => setFilter("selectedUpdatedDate", value)}
                />
              </FieldShell>

              {text("searchName", "Name:", "Ente your Month here", lists.name)}
              {text("searchEmail", "Email:", "Enter email to filter", lists.email)}
              {text("searchPhone", "Phone:", "Enter phone to filter", lists.phone)}

              {text("searchAssignedBy", "Assigned By:", "Enter assigned by to filter", lists.assignedBy)}

              {/* only the all-tasks scope can look at other people's tasks */}
              {session.can("TK-TSK", "view") && text("searchAssignedTo", "Assigned To :", "Enter assigned to to filter", lists.assignedTo)}

              {text("searchClients", "Clients:", "Enterclient name to filter", lists.clients)}

              {text("searchLocation", "Location:", "Enter the location to filter", lists.location)}

              {text("searchStatus", "Status:", "Enter the status to filter", lists.status)}

              <FilterBox
                id="filter-searchSourcedFrom"
                label="Sourced From:"
                placeholder="Enter Sourced From name to filter"
                value={query.searchSourcedFrom}
                onChange={(value) => setFilter("searchSourcedFrom", value)}
                suggestions={lists.sources}
              />

              <FilterBox
                id="filter-selectedExperienceIn"
                label="Experience In:"
                placeholder="Enter Experience name to filter"
                value={query.selectedExperienceIn}
                onChange={(value) => setFilter("selectedExperienceIn", value)}
                suggestions={lists.experience}
                pickOnly
              />

              {text("selectedCurrentOrganisation", "Current Organisation:", "Enter Sourced Fron name to filter", lists.organisation)}

              {text("selectedCurrentCtc", "Current CTC:", "Enter CTC to filter", lists.ctc)}
            </div>

            <footer className="flex justify-end gap-2 border-t border-line px-5 py-4">
              <Button onClick={reset}>
                <RotateCcw size={13} />
                Reset
              </Button>
              <Button variant="primary" onClick={() => setFiltersOpen(false)}>
                Done
              </Button>
            </footer>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

type FilterBoxProps = {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: { value: string; label: string }[];
  /** only a suggestion can be chosen (no free text) */
  pickOnly?: boolean;
};

function FilterBox({ id, label, placeholder, value, onChange, suggestions, pickOnly }: FilterBoxProps) {
  return (
    <FieldShell id={id} label={label}>
      {/*
        Every filter here takes several values, OR-ed: Shortlisted AND Joined
        lists both. Free-text boxes included — typing two names is the same
        question as picking two statuses. Only the two dates stay single.
      */}
      <SearchableSelect
        id={id}
        options={suggestions}
        value={value}
        onValueChange={onChange}
        placeholder={placeholder}
        searchPlaceholder={placeholder}
        allowCustomValue={!pickOnly}
        clearable
        multiple
        parseValues={decodeFilterValues}
        toggleValue={toggleFilterValue}
      />
    </FieldShell>
  );
}
