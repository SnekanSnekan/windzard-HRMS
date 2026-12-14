"use client";

import { useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal,ChevronDown } from "lucide-react";

import { useResourceList, type Doc } from "@/features/resources/use-resource";
import type { Session } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { FieldShell, TextInput } from "@/ui/form-controls";
import { ADMIN_STATUSES, FILTER_CTC, FILTER_SOURCES } from "../constants";
import { decodeFilterValues, toggleFilterValue } from "../filter-values";
import type { Task } from "../types";
import { FILTER_KEYS, type FilterKey, type TaskQuery } from "../use-task-query";
import { cn } from "@/lib/cn";
type Props = {
  session: Session;
  query: TaskQuery;
  setFilter: (key: FilterKey, value: string) => void;
  reset: () => void;
  /** rows of the current page: the legacy Name/Email/Phone/Organisation suggestions came from them */
  rows: Task[];
};

const isNil = (value: unknown) => value === "nil" || value === "NIL" || value === "Nil";
const unique = (values: unknown[]) =>
  [...new Set(values.filter((value): value is string => typeof value === "string" && value !== "" && !isNil(value)))];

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
      assignedBy: field(users.filter((user) => user.userType === "employer"), "email"),
      assignedTo: field(users.filter((user) => user.userType === "employee" && user.activeStatus === "active"), "email"),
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
  <section
    aria-labelledby="task-filters"
    className="overflow-hidden rounded-2xl bg-canvas ring-1 ring-line"
  >
    {/* Collapsible Header */}
    <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
      <button
        type="button"
        aria-expanded={filtersOpen}
        aria-controls="task-filters-content"
        onClick={() => setFiltersOpen((prev) => !prev)}
        className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold text-ink"
      >
        <SlidersHorizontal size={16} className="shrink-0 text-brand" />

        <span id="task-filters">Filters</span>

        {active > 0 && (
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand">
            {active}
          </span>
        )}

        <ChevronDown
          size={16}
          className={cn(
            "ml-1 shrink-0 text-muted transition-transform duration-200",
            filtersOpen && "rotate-180"
          )}
        />
      </button>

     
        <Button size="sm" onClick={reset}>
          <RotateCcw size={13} />
          Reset
        </Button>
      
    </div>

    {/* Collapsible Content */}
    <div
      id="task-filters-content"
      aria-hidden={!filtersOpen}
      inert={!filtersOpen}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-in-out",
        filtersOpen
          ? "grid-rows-[1fr] opacity-100"
          : "grid-rows-[0fr] opacity-0"
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="grid grid-cols-1 gap-3 border-t border-line p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
          <FieldShell id="filter-created" label="Created Date:">
            <TextInput
              id="filter-created"
              kind="date"
              value={query.selectedCreatedDate}
              onValueChange={(value) =>
                setFilter("selectedCreatedDate", value)
              }
            />
          </FieldShell>

          <FieldShell id="filter-updated" label="Updated Date:">
            <TextInput
              id="filter-updated"
              kind="date"
              value={query.selectedUpdatedDate}
              onValueChange={(value) =>
                setFilter("selectedUpdatedDate", value)
              }
            />
          </FieldShell>

          {text("searchName", "Name:", "Ente your Month here", lists.name)}
          {text("searchEmail", "Email:", "Enter email to filter", lists.email)}
          {text("searchPhone", "Phone:", "Enter phone to filter", lists.phone)}

          {text(
            "searchAssignedBy",
            "Assigned By:",
            "Enter assigned by to filter",
            lists.assignedBy
          )}

          {/* only the all-tasks scope can look at other people's tasks */}
          {session.can("TK-TSK", "view") &&
            text(
              "searchAssignedTo",
              "Assigned To :",
              "Enter assigned to to filter",
              lists.assignedTo
            )}

          {text(
            "searchClients",
            "Clients:",
            "Enterclient name to filter",
            lists.clients
          )}

          {text(
            "searchLocation",
            "Location:",
            "Enter the location to filter",
            lists.location
          )}

          {text(
            "searchStatus",
            "Status:",
            "Enter the status to filter",
            lists.status
          )}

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

          {text(
            "selectedCurrentOrganisation",
            "Current Organisation:",
            "Enter Sourced Fron name to filter",
            lists.organisation
          )}

          {text(
            "selectedCurrentCtc",
            "Current CTC:",
            "Enter CTC to filter",
            lists.ctc
          )}
        </div>
      </div>
    </div>
  </section>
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
