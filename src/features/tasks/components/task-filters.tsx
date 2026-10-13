"use client";

import { useMemo, useState } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";

import { useResourceList, type Doc } from "@/features/resources/use-resource";
import type { Session } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { FieldShell, TextInput } from "@/ui/form-controls";
import { ADMIN_STATUSES, FILTER_CTC, FILTER_SOURCES } from "../constants";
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
const unique = (values: unknown[]) =>
  [...new Set(values.filter((value): value is string => typeof value === "string" && value !== "" && !isNil(value)))];

/**
 * The old /tasks/Search panel (blueprint D15: no longer a route). Each antd
 * AutoComplete is a text box with suggestions (native datalist); typing filters
 * as before, now as a literal substring (ledger #16).
 */
export function TaskFilters({ session, query, setFilter, reset, rows }: Props) {
  const { data: users = [] } = useResourceList("/api/users/allusers");
  const { data: clients = [] } = useResourceList("/api/clients");
  const { data: cities = [] } = useResourceList("/api/cities");
  const { data: states = [] } = useResourceList("/api/states");
  const { data: experiences = [] } = useResourceList("/api/experiences");
  const { data: statuses = [] } = useResourceList("/api/status");
  // the Experience box shows a name but filters by the picked experience's id
  const [experienceText, setExperienceText] = useState<string | null>(null);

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
      sources: FILTER_SOURCES.map((source) => source.name),
      experience: unique(experiences.map((doc) => doc.name)),
      ctc: FILTER_CTC,
    };
  }, [rows, users, clients, cities, states, statuses, experiences]);

  const experienceName =
    experienceText ?? (experiences.find((doc) => doc._id === query.selectedExperienceIn)?.name as string | undefined) ?? "";
  const active = FILTER_KEYS.filter((key) => query[key]).length;

  const text = (key: FilterKey, label: string, placeholder: string, list: string[]) => (
    <FilterBox
      key={key}
      id={`filter-${key}`}
      label={label}
      placeholder={placeholder}
      value={query[key]}
      onChange={(value) => setFilter(key, value)}
      suggestions={list}
    />
  );

  return (
    <section aria-labelledby="task-filters" className="rounded-3xl bg-canvas p-4 ring-1 ring-line sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="task-filters" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <SlidersHorizontal size={15} className="text-brand" />
          Filters:
          {active > 0 && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand">{active}</span>}
        </h2>
        <Button
          size="sm"
          onClick={() => {
            setExperienceText(null);
            reset();
          }}
        >
          <RotateCcw size={13} />
          Reset
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
        {/* Ledger #26: the employee list is always their own tasks, so no Assigned To filter */}
        {session.isAdmin && text("searchAssignedTo", "Assigned To :", "Enter assigned to to filter", lists.assignedTo)}
        {text("searchClients", "Clients:", "Enterclient name to filter", lists.clients)}
        {text("searchLocation", "Location:", "Enter the location to filter", lists.location)}
        {text("searchStatus", "Status:", "Enter the status to filter", lists.status)}
        <FilterBox
          id="filter-searchSourcedFrom"
          label="Sourced From:"
          placeholder="Enter Sourced From name to filter"
          value={query.searchSourcedFrom}
          // picking a source name filters by its stored value (legacy onSelect)
          onChange={(value) => setFilter("searchSourcedFrom", FILTER_SOURCES.find((source) => source.name === value)?.value ?? value)}
          suggestions={lists.sources}
        />
        <FilterBox
          id="filter-selectedExperienceIn"
          label="Experience In:"
          placeholder="Enter Experience name to filter"
          value={experienceName}
          // typed text alone never filtered; only a picked experience sends its id
          onChange={(value) => {
            setExperienceText(value);
            setFilter("selectedExperienceIn", (experiences.find((doc) => doc.name === value)?._id as string | undefined) ?? "");
          }}
          suggestions={lists.experience}
        />
        {text("selectedCurrentOrganisation", "Current Organisation:", "Enter Sourced Fron name to filter", lists.organisation)}
        {text("selectedCurrentCtc", "Current CTC:", "Enter CTC to filter", lists.ctc)}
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
  suggestions: string[];
};

function FilterBox({ id, label, placeholder, value, onChange, suggestions }: FilterBoxProps) {
  return (
    <FieldShell id={id} label={label}>
      <TextInput id={id} kind="text" value={value} onValueChange={onChange} placeholder={placeholder} list={`${id}-list`} autoComplete="off" />
      <datalist id={`${id}-list`}>
        {suggestions.map((suggestion) => (
          <option key={suggestion} value={suggestion} />
        ))}
      </datalist>
    </FieldShell>
  );
}
