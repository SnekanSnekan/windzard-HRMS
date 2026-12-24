"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight, Lock, Search } from "lucide-react";

import { cn } from "@/lib/cn";
import { ACTIONS, ACTION_LABELS, type Action } from "@/lib/rbac/catalogue";
import { Checkbox } from "@/ui/checkbox";
import {
  columnState,
  everyGrant,
  groupModules,
  has,
  rowState,
  toggleAction,
  toggleColumn,
  toggleRow,
  type Matrix,
} from "./matrix";

type PermissionGridProps = {
  grants: Matrix;
  /** Omit for a read-only grid. */
  onChange?: (next: Matrix) => void;
  /** Every box ticked and locked: the Admin role. */
  superAdmin?: boolean;
  /** "LV-REQ:view" → role names; shown as each tick's hover title (effective permissions). */
  sources?: Record<string, string[]>;
  /** The saved matrix, so changed boxes can be marked while editing. */
  baseline?: Matrix;
  /** Show the search box (default true). */
  searchable?: boolean;
  /** Controls shown on the search box's row, at the right (e.g. the role editor's Edit button). */
  toolbar?: React.ReactNode;
  className?: string;
};

/**
 * The role matrix (blueprint §8 S2): modules down, the six actions across,
 * grouped and collapsible. Used editable in the role editor and read-only for
 * a user's effective permissions.
 */
export function PermissionGrid({ grants, onChange, superAdmin = false, sources, baseline, searchable = true, toolbar, className }: PermissionGridProps) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const editable = Boolean(onChange) && !superAdmin;
  const shown = useMemo(() => (superAdmin ? everyGrant() : grants), [grants, superAdmin]);
  const groups = useMemo(() => groupModules(query), [query]);
  const searching = query.trim() !== "";

  const toggleGroup = (group: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });

  const tickTitle = (moduleKey: string, moduleName: string, action: Action, held: boolean) => {
    const label = `${ACTION_LABELS[action]} ${moduleName}`;
    if (!held) return label;
    if (superAdmin && !sources) return `${label}: Admin always has every permission`;
    const from = sources?.[`${moduleKey}:${action}`];
    return from?.length ? `${label} — from ${from.join(", ")}` : label;
  };

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {(searchable || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {searchable ? (
            <label className="flex h-10 w-full items-center gap-2 rounded-full bg-surface pl-4 pr-3 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand-100 sm:w-72">
              <Search size={15} className="shrink-0 text-muted" />
              <span className="sr-only">Search modules</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search modules"
                className="min-w-0 flex-1 border-0 bg-transparent text-[13px] outline-none placeholder:text-subtle"
              />
            </label>
          ) : (
            <span />
          )}
          {toolbar && <div className="flex items-center gap-2">{toolbar}</div>}
        </div>
      )}

      <div className="overflow-auto rounded-2xl ring-1 ring-line">
        <table data-wz className="w-full min-w-[44rem] border-separate border-spacing-0 text-left text-[13px]">
          <thead className="sticky top-0 z-20 bg-well text-[13px] text-ink-2 [&_th]:font-semibold">
            <tr>
              <th className="px-4 py-3 font-medium">Module</th>
              {ACTIONS.map((action) => (
                <th key={action} className="w-20 px-2 py-3 text-center font-medium">
                  {ACTION_LABELS[action]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 && (
              <tr>
                <td colSpan={ACTIONS.length + 1} className="border-t border-line px-4 py-10 text-center text-muted">
                  No modules match “{query}”.
                </td>
              </tr>
            )}
            {groups.map(({ group, modules }) => {
              const keys = modules.map((m) => m.key);
              const open = searching || !collapsed.has(group);
              const GroupIcon = open ? ChevronDown : ChevronRight;
              return [
                <tr key={`group-${group}`} className="bg-canvas">
                  <th scope="rowgroup" className="border-t border-line px-4 py-2 text-left">
                    <button
                      type="button"
                      onClick={() => toggleGroup(group)}
                      aria-expanded={open}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-2 hover:text-ink"
                    >
                      <GroupIcon size={14} aria-hidden />
                      {group}
                      <span className="font-normal normal-case tracking-normal text-muted">({modules.length})</span>
                    </button>
                  </th>
                  {ACTIONS.map((action) => {
                    const state = columnState(shown, keys, action);
                    const applicable = keys.some((key) => modules.find((m) => m.key === key)?.actions.includes(action));
                    return (
                      <td key={action} className="border-t border-line px-2 py-2 text-center">
                        {editable && applicable ? (
                          <Checkbox
                            aria-label={`${ACTION_LABELS[action]} for every module in ${group}`}
                            title={`${ACTION_LABELS[action]}: whole ${group} group`}
                            checked={state === "all"}
                            indeterminate={state === "some"}
                            onChange={() => onChange!(toggleColumn(grants, keys, action, state !== "all"))}
                          />
                        ) : null}
                      </td>
                    );
                  })}
                </tr>,
                ...(open
                  ? modules.map((m) => {
                      const state = rowState(shown, m.key);
                      return (
                        <tr key={m.key} className="hover:bg-canvas">
                          <td className="border-t border-line px-4 py-2.5">
                            <div className="flex items-start gap-3">
                              {editable && (
                                <Checkbox
                                  className="mt-0.5"
                                  aria-label={`Every action on ${m.name}`}
                                  title={`Every action on ${m.name}`}
                                  checked={state === "all"}
                                  indeterminate={state === "some"}
                                  onChange={() => onChange!(toggleRow(grants, m.key, state !== "all"))}
                                />
                              )}
                              <div className="min-w-0">
                                <p className="flex flex-wrap items-center gap-1.5 font-medium text-ink">
                                  {m.name}
                                  <span className="text-[11px] font-normal text-subtle">{m.key}</span>
                                  {m.sensitive && (
                                    <span title="Sensitive: changes need a reason" className="text-brand">
                                      <Lock size={12} aria-label="Sensitive" />
                                    </span>
                                  )}
                                  {"selfService" in m && m.selfService && (
                                    <span className="rounded-full bg-well px-2 py-0.5 text-[11px] font-normal text-ink-2">Own records</span>
                                  )}
                                </p>
                                <p className="text-xs text-muted">{m.description}</p>
                              </div>
                            </div>
                          </td>
                          {ACTIONS.map((action) => {
                            const supported = (m.actions as readonly string[]).includes(action);
                            if (!supported) {
                              return (
                                <td key={action} className="border-t border-line px-2 py-2.5 text-center text-subtle" title={`${m.name} has no ${ACTION_LABELS[action]} action`}>
                                  –
                                </td>
                              );
                            }
                            const held = has(shown, m.key, action);
                            const changed = baseline && !superAdmin && has(baseline, m.key, action) !== held;
                            return (
                              <td key={action} className={cn("border-t border-line px-2 py-2.5 text-center", changed && "bg-brand-50")}>
                                {editable ? (
                                  <Checkbox
                                    aria-label={`${ACTION_LABELS[action]} ${m.name}`}
                                    title={tickTitle(m.key, m.name, action, held)}
                                    checked={held}
                                    onChange={(event) => onChange!(toggleAction(grants, m.key, action, event.target.checked))}
                                  />
                                ) : (
                                  <ReadOnlyTick held={held} title={tickTitle(m.key, m.name, action, held)} />
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  : []),
              ];
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ReadOnlyTick({ held, title }: { held: boolean; title: string }) {
  return (
    <span
      title={title}
      role="img"
      aria-label={`${title}: ${held ? "allowed" : "not allowed"}`}
      className={cn(
        "inline-flex size-[18px] items-center justify-center rounded-full",
        held ? "bg-red-500 text-white" : "border border-line bg-surface"
      )}
    >
      {held && <Check size={13} strokeWidth={3} aria-hidden />}
    </span>
  );
}
