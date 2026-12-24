"use client";

import { Fragment, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { ChevronDown, ChevronLeft, ChevronRight, Download, FilterX } from "lucide-react";

import { cn } from "@/lib/cn";
import { datedFilename, downloadCsv, rowsToCsv } from "@/lib/csv";
import { formatDateTime } from "@/lib/dates";
import { notify } from "@/lib/toast";
import { useResourceList } from "@/features/resources/use-resource";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { Button } from "@/ui/button";
import { DateRangePicker } from "@/ui/date-picker";
import { Page } from "@/ui/page";
import { rbacApi, rbacErrorMessage, rbacKeys, type AuditEntry, type AuditFilters } from "./api";
import { EmptyState, RbacPage } from "./gate";
import {
  ENTITY_TYPE_LABELS,
  auditSentence,
  describeChange,
  diffGrants,
  diffIds,
  snapshotGrants,
  snapshotRoles,
} from "./matrix";
import { useCan } from "./use-permissions";

const PAGE_SIZE = 20;
const EXPORT_PAGE_SIZE = 100;

type PickUser = { _id: string; firstName?: string; lastName?: string; email?: string };

const personName = (user: PickUser) => [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || user._id;

/** /admin/audit (blueprint §8 S4). */
export function AuditPage() {
  return (
    <RbacPage title="Audit log" module="AD-AUD" action="view">
      <AuditLog />
    </RbacPage>
  );
}

const onBehalfName = (entry: AuditEntry) =>
  entry.onBehalfOf && typeof entry.onBehalfOf === "object" ? entry.onBehalfOf.name : entry.onBehalfOf ? String(entry.onBehalfOf) : null;

function AuditLog() {
  const canExport = useCan("AD-AUD", "export");
  const canSeeRoles = useCan("AD-ROL", "view");

  const [filters, setFilters] = useQueryStates({
    from: parseAsString.withDefault(""),
    to: parseAsString.withDefault(""),
    actor: parseAsString.withDefault(""),
    type: parseAsString.withDefault(""),
    role: parseAsString.withDefault(""),
    user: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
  });

  const request: AuditFilters = {
    from: filters.from || undefined,
    to: filters.to || undefined,
    actorId: filters.actor || undefined,
    entityType: filters.type || undefined,
    roleId: filters.role || undefined,
    userId: filters.user || undefined,
    page: filters.page,
    limit: PAGE_SIZE,
  };

  const audit = useQuery({ queryKey: rbacKeys.audit(request), queryFn: () => rbacApi.audit(request), placeholderData: keepPreviousData });
  const roles = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled: canSeeRoles });
  const { data: users = [] } = useResourceList<PickUser & { [key: string]: unknown }>("/api/users/allusers?fields=firstName,lastName,email");

  const roleNames = useMemo(() => new Map((roles.data ?? []).map((role) => [role._id, role.name])), [roles.data]);
  const userOptions = useMemo(() => users.map((user) => ({ value: String(user._id), label: personName(user) })), [users]);
  const roleOptions = useMemo(() => (roles.data ?? []).map((role) => ({ value: role._id, label: role.name })), [roles.data]);
  const typeOptions = Object.entries(ENTITY_TYPE_LABELS).map(([value, label]) => ({ value, label }));

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const set = (key: "actor" | "type" | "role" | "user") => (value: string) => void setFilters({ [key]: value || null, page: null });
  const hasFilters = Boolean(filters.from || filters.to || filters.actor || filters.type || filters.role || filters.user);
  const clear = () => void setFilters({ from: null, to: null, actor: null, type: null, role: null, user: null, page: null });

  const rows = audit.data?.rows ?? [];
  const total = audit.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const [exporting, setExporting] = useState(false);
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: AuditEntry[] = [];
      for (let page = 1; ; page++) {
        const chunk = await rbacApi.audit({ ...request, page, limit: EXPORT_PAGE_SIZE });
        all.push(...chunk.rows);
        if (chunk.rows.length < EXPORT_PAGE_SIZE || all.length >= chunk.total) break;
      }
      downloadCsv(
        rowsToCsv([
          ["When", "Who", "Via Switch user by", "Type", "What", "Reason"],
          ...all.map((entry) => [
            entry.createdAt ? formatDateTime(entry.createdAt) : "",
            entry.actor?.name ?? "System",
            onBehalfName(entry) ?? "",
            ENTITY_TYPE_LABELS[entry.entityType] ?? entry.entityType,
            auditSentence(entry, roleNames),
            entry.reason ?? "",
          ]),
        ]),
        datedFilename("rbac-audit")
      );
    } catch (error) {
      notify.error(new Error(rbacErrorMessage(error)));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Page title="Audit log" description="Every role, permission and assignment change" className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker
          id="audit-dates"
          className="sm:w-64"
          from={filters.from}
          to={filters.to}
          onChange={(from, to) => void setFilters({ from: from || null, to: to || null, page: null })}
          placeholder="Any date"
        />
        <SearchableSelect
          id="audit-actor"
          aria-label="Filter by who made the change"
          className="sm:w-48"
          options={userOptions}
          value={filters.actor}
          onValueChange={set("actor")}
          allLabel="Anyone"
          placeholder="Anyone"
          searchPlaceholder="Search people"
          emptyText="No people found"
        />
        <SearchableSelect
          id="audit-type"
          aria-label="Filter by change type"
          className="sm:w-44"
          options={typeOptions}
          value={filters.type}
          onValueChange={set("type")}
          allLabel="All changes"
          placeholder="All changes"
          searchable={false}
        />
        {canSeeRoles && (
          <SearchableSelect
            id="audit-role"
            aria-label="Filter by role"
            className="sm:w-44"
            options={roleOptions}
            value={filters.role}
            onValueChange={set("role")}
            allLabel="Any role"
            placeholder="Any role"
            searchPlaceholder="Search roles"
            emptyText="No roles found"
          />
        )}
        <SearchableSelect
          id="audit-user"
          aria-label="Filter by user whose roles changed"
          className="sm:w-48"
          options={userOptions}
          value={filters.user}
          onValueChange={set("user")}
          allLabel="Any user"
          placeholder="Any user"
          searchPlaceholder="Search people"
          emptyText="No people found"
        />
        <Button onClick={clear} disabled={!hasFilters}>
          <FilterX size={14} />
          Clear Filters
        </Button>
        {canExport && (
          <Button onClick={() => void exportCsv()} loading={exporting} disabled={audit.isLoading || total === 0}>
            {!exporting && <Download size={15} />}
            {exporting ? "Exporting…" : "Export as CSV"}
          </Button>
        )}
        <p className="ml-auto text-xs text-muted" aria-live="polite">
          {audit.isLoading ? "Loading…" : `${total} record${total === 1 ? "" : "s"}`}
        </p>
      </div>

      {audit.isError ? (
        <EmptyState title="Couldn't load the audit log" action={<Button onClick={() => void audit.refetch()}>Try again</Button>}>
          {rbacErrorMessage(audit.error)}
        </EmptyState>
      ) : (
        <div className="max-h-[70vh] overflow-auto rounded-2xl ring-1 ring-line">
          <table data-wz className="w-full min-w-[48rem] border-separate border-spacing-0 text-left text-[13px]">
            <thead className="sticky top-0 z-20 bg-well text-[13px] text-ink-2 [&_th]:font-semibold">
              <tr>
                <th className="w-10 px-2 py-3" aria-label="Details" />
                <th className="w-44 px-4 py-3 font-medium">When</th>
                <th className="w-52 px-4 py-3 font-medium">Who</th>
                <th className="px-4 py-3 font-medium">What</th>
                <th className="w-64 px-4 py-3 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody>
              {audit.isLoading &&
                Array.from({ length: 4 }, (_, index) => (
                  <tr key={`skeleton-${index}`}>
                    <td colSpan={5} className="border-t border-line px-4 py-3.5">
                      <span className="block h-3 w-2/3 animate-pulse rounded-full bg-well" />
                    </td>
                  </tr>
                ))}
              {!audit.isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="border-t border-line px-4 py-12 text-center text-muted">
                    {hasFilters ? "No changes match your filters." : "No changes recorded yet."}
                  </td>
                </tr>
              )}
              {!audit.isLoading &&
                rows.map((entry) => {
                  const open = expanded.has(entry._id);
                  return (
                    <Fragment key={entry._id}>
                      <tr className="cursor-pointer hover:bg-canvas" onClick={() => toggle(entry._id)}>
                        <td className="border-t border-line px-2 py-3 text-center">
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-label={open ? "Hide details" : "Show details"}
                            onClick={(event) => {
                              event.stopPropagation();
                              toggle(entry._id);
                            }}
                            className="inline-flex size-7 items-center justify-center rounded-full text-muted hover:bg-well hover:text-ink"
                          >
                            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </button>
                        </td>
                        <td className="border-t border-line px-4 py-3 text-ink-2">{entry.createdAt ? formatDateTime(entry.createdAt) : "-"}</td>
                        <td className="border-t border-line px-4 py-3">
                          <p className="text-ink">{entry.actor?.name ?? "System"}</p>
                          {onBehalfName(entry) && <p className="text-xs text-muted">via Switch user by {onBehalfName(entry)}</p>}
                        </td>
                        <td className="border-t border-line px-4 py-3">
                          <p className="text-ink">{auditSentence(entry, roleNames)}</p>
                          <p className="text-xs text-muted">{ENTITY_TYPE_LABELS[entry.entityType] ?? entry.entityType}</p>
                        </td>
                        <td className="border-t border-line px-4 py-3 text-ink-2">{entry.reason || <span className="text-subtle">-</span>}</td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={5} className="border-t border-line bg-canvas px-6 py-4">
                            <AuditDetail entry={entry} roleNames={roleNames} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}

      {total > PAGE_SIZE && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center justify-end gap-2 text-xs text-ink-2">
          <span>
            Page {filters.page} of {pageCount}
          </span>
          <button
            type="button"
            aria-label="Previous page"
            disabled={filters.page <= 1}
            onClick={() => void setFilters({ page: filters.page - 1 <= 1 ? null : filters.page - 1 })}
            className="flex size-8 items-center justify-center rounded-full ring-1 ring-line hover:ring-brand disabled:opacity-40"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            aria-label="Next page"
            disabled={filters.page >= pageCount}
            onClick={() => void setFilters({ page: filters.page + 1 })}
            className="flex size-8 items-center justify-center rounded-full ring-1 ring-line hover:ring-brand disabled:opacity-40"
          >
            <ChevronRight size={14} />
          </button>
        </nav>
      )}
    </Page>
  );
}

/** The before → after of one row: per-module grants, or roles added/removed. */
function AuditDetail({ entry, roleNames }: { entry: AuditEntry; roleNames: ReadonlyMap<string, string> }) {
  const sections: React.ReactNode[] = [];

  if (entry.entityType === "user_roles") {
    const was = snapshotRoles(entry.before, roleNames) ?? [];
    const now = snapshotRoles(entry.after, roleNames) ?? [];
    const { added, removed } = diffIds(was, now);
    sections.push(
      <DiffBlock key="roles" title="Roles">
        <Line label="Before" value={was.join(", ") || "None"} />
        <Line label="After" value={now.join(", ") || "None"} />
        {added.length > 0 && <Line label="Added" value={added.join(", ")} tone="add" />}
        {removed.length > 0 && <Line label="Removed" value={removed.join(", ")} tone="remove" />}
      </DiffBlock>
    );
  } else {
    const before = entry.before ?? {};
    const after = entry.after ?? {};
    if (entry.entityType === "role") {
      for (const field of ["name", "description"] as const) {
        const a = before[field];
        const b = after[field];
        if ((a ?? "") !== (b ?? "") && (a !== undefined || b !== undefined)) {
          sections.push(
            <DiffBlock key={field} title={field === "name" ? "Name" : "Description"}>
              <Line label="Before" value={String(a ?? "") || "—"} />
              <Line label="After" value={String(b ?? "") || "—"} />
            </DiffBlock>
          );
        }
      }
    }
    const grantsBefore = snapshotGrants(entry.before);
    const grantsAfter = snapshotGrants(entry.after);
    if (grantsBefore || grantsAfter) {
      const diff = diffGrants(grantsBefore ?? {}, grantsAfter ?? {});
      sections.push(
        <DiffBlock key="grants" title="Permissions">
          {diff.granted.map((change) => (
            <Line key={`+${change.module}`} label="Granted" value={describeChange(change)} tone="add" />
          ))}
          {diff.removed.map((change) => (
            <Line key={`-${change.module}`} label="Removed" value={describeChange(change)} tone="remove" />
          ))}
          {diff.granted.length + diff.removed.length === 0 && <p className="text-[13px] text-muted">No permission changes.</p>}
        </DiffBlock>
      );
    }
  }

  if (sections.length === 0) {
    sections.push(
      <DiffBlock key="raw" title="Before → after">
        <pre className="overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-3 text-xs text-ink-2 ring-1 ring-line">
          {JSON.stringify({ before: entry.before, after: entry.after }, null, 2)}
        </pre>
      </DiffBlock>
    );
  }

  return <div className="flex flex-col gap-4">{sections}</div>;
}

function DiffBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted">{title}</p>
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}

function Line({ label, value, tone }: { label: string; value: string; tone?: "add" | "remove" }) {
  return (
    <p className="text-[13px]">
      <span className={cn("mr-2 inline-block w-16 text-xs", tone === "add" ? "text-emerald-600" : tone === "remove" ? "text-brand" : "text-muted")}>{label}</span>
      <span className="text-ink">{value}</span>
    </p>
  );
}
