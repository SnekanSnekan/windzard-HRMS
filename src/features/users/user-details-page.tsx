"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";

import { cn } from "@/lib/cn";
import { useResolvedFileUrls } from "@/lib/file-url";
import { ReviewValue } from "@/features/resources/review-value";
import type { FieldConfig } from "@/features/resources/types";
import { useResourceDoc } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Page } from "@/ui/page";
import { educationRepeater, empExpField, experienceRepeater, sections, type Repeater } from "./fields";
import { toFormState, type UserDoc } from "./user-model";

/*
 * One employee, read only — what a row in the Users table opens.
 *
 * Built from the SAME field configs the editor uses (./fields), so the labels,
 * their order and their sections cannot drift from the form: a field added
 * there appears here with no change to this file. The values are rendered by
 * ReviewValue, which is what the editor's own "Review & submit" step uses, so
 * a select shows its option label rather than an id and the password is never
 * shown at all.
 *
 * The page is laid out as a personnel file, because that is what it is used
 * as: somebody opens it to check one fact — a PAN, an account number, a
 * joining date — and leave. So the identity band answers "who is this" once,
 * and everything below is a plain ruled record rather than eight boxes of the
 * same size: a sheet is faster to scan than a stack of cards, and the ruling
 * is what separates the sections, not another border.
 *
 * Every field is listed, including the blank ones, as a muted dash. The review
 * step hides empties — a half-filled form should not read as a column of
 * dashes — but a record page is a different question: "this employee has no
 * PAN on file" is information, and a missing row only looks like a missing
 * feature.
 *
 * Permissions are the API's, not this page's: GET /api/users/:id refuses an
 * employee asking for somebody else, and strips bank, Aadhaar, PAN and salary
 * from the response for anyone who is not an admin (userListSelect in
 * src/server/services/users.ts). Those fields then render as a dash here,
 * which is the truthful thing for this page to say about data it was not given.
 */

/** Nothing on file. Present, so the field is accounted for, but it recedes. */
const Blank = <span className="text-subtle">-</span>;

/** The passport photo, or the employee's initials while there is none. */
function Portrait({ refs, initials }: { refs: string[]; initials: string }) {
  const { urls } = useResolvedFileUrls(refs);
  const first = refs[0];
  const src = first ? urls[first] : null;

  if (!src) {
    return (
      <div className="flex aspect-3/4 w-20 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-lg font-semibold text-brand ring-1 ring-brand-100">
        {initials || "—"}
      </div>
    );
  }
  return (
    <div className="aspect-3/4 w-20 shrink-0 overflow-hidden rounded-xl bg-well ring-1 ring-line">
      {/* eslint-disable-next-line @next/next/no-img-element -- a storage URL, not a known-size asset */}
      <img src={src} alt="" className="size-full object-cover" />
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const active = status === "active";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1",
        active ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20" : "bg-well text-ink-2 ring-line"
      )}
    >
      <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-500" : "bg-subtle")} aria-hidden="true" />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function UserDetailsPage({ id }: { id: string }) {
  const router = useRouter();
  const { data: record, isLoading, isError } = useResourceDoc<UserDoc>("/api/users", id);

  const state = toFormState(record ?? null);
  const section = (sectionId: string) => sections.find((item) => item.id === sectionId)!;
  const value = (config: FieldConfig) => <ReviewValue field={config} value={state.values[config.name]} empty={Blank} />;

  const name = [record?.firstName, record?.lastName].filter(Boolean).join(" ");
  const initials = [record?.firstName, record?.lastName]
    .filter(Boolean)
    .map((part) => String(part)[0]?.toUpperCase() ?? "")
    .join("");

  /* Looked up by name rather than by index: ./fields is edited often, and a
     reordering there must not silently relabel anything here. */
  const basic = (fieldName: string) => section("basic").fields.find((config) => config.name === fieldName);

  /** The four facts that place someone at work, read straight off the record. */
  const summary = ["designation", "department", "workLocation", "joinedDate"]
    .map(basic)
    .filter((config): config is FieldConfig => Boolean(config));

  const userType = basic("userType");

  const grid = (fields: FieldConfig[]) => (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map((config) => (
        <div key={config.name} className={cn("flex min-w-0 flex-col gap-0.5", config.multiline && "sm:col-span-2 lg:col-span-3")}>
          <dt className="text-xs text-muted">{config.label.trim()}</dt>
          <dd className="break-words text-[13px] font-medium text-ink">{value(config)}</dd>
        </div>
      ))}
    </dl>
  );

  /** A repeater reads as a numbered list of entries, because that is what it is. */
  const entries = (repeater: Repeater, empty: string) => {
    const rows = state[repeater.name];
    if (rows.length === 0) return <p className="text-[13px] text-subtle">{empty}</p>;
    return (
      <div className="flex flex-col gap-3">
        {rows.map((row, index) => (
          <div key={row.key} className="rounded-xl bg-canvas px-4 py-3 ring-1 ring-line">
            {/* numbered only when there is a sequence to follow; a lone "1" is noise */}
            {rows.length > 1 && <p className="mb-2 text-xs text-muted">{index + 1}</p>}
            <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              {repeater.fields.map((config) => (
                <div key={config.name} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-xs text-muted">{config.label.trim()}</dt>
                  <dd className="break-words text-[13px] font-medium text-ink">
                    {row.values[config.name] || Blank}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    );
  };

  const block = (title: string, body: ReactNode) => (
    <section key={title} className="py-6 first:pt-0 last:pb-0">
      <h2 className="mb-4 text-sm font-semibold tracking-tight text-ink">{title}</h2>
      {body}
    </section>
  );

  return (
    <Page
      title={name || "User"}
      description={record?.userCode ? `Employee Code ${record.userCode}` : undefined}
      actions={
        <>
          <Button type="button" variant="outline" onClick={() => router.push("/allusers")}>
            <ArrowLeft size={15} /> Back to Users
          </Button>
          {record && (
            <Button type="button" variant="primary" onClick={() => router.push(`/allusers/${id}/edit`)}>
              <Pencil size={15} /> Edit
            </Button>
          )}
        </>
      }
      className="min-w-0"
    >
      {isLoading ? (
        <p className="text-sm text-muted">Loading user…</p>
      ) : isError || !record ? (
        <p role="alert" className="text-sm text-muted">
          User not found or unable to load user.
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Identity band: who this person is at work, answered once */}
          <div className="flex flex-col gap-5 rounded-2xl bg-canvas p-5 ring-1 ring-line sm:flex-row sm:items-start sm:gap-6">
            <Portrait refs={state.photo} initials={initials} />
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <StatusPill status={String(state.values.activeStatus ?? "")} />
                {userType && <span className="text-xs text-muted">{value(userType)}</span>}
              </div>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 lg:grid-cols-4">
                {summary.map((config) => (
                  <div key={config.name} className="flex min-w-0 flex-col gap-0.5">
                    <dt className="text-xs text-muted">{config.label.trim()}</dt>
                    <dd className="truncate text-[13px] font-medium text-ink">{value(config)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* The record itself: ruled sections, no nested boxes */}
          <div className="divide-y divide-line">
            {block("Basic details", grid(section("basic").fields))}
            {block("Personal details", grid(section("personal").fields))}
            {block("Education", entries(educationRepeater, "No education recorded."))}
            {block(
              "Employment experience",
              <div className="flex flex-col gap-4">
                {grid([empExpField])}
                {entries(experienceRepeater, "No previous employment recorded.")}
              </div>
            )}
            {block("Salary details", grid(section("salary").fields))}
            {block("Bank details", grid(section("bank").fields))}
            {block("Earnings per month", grid(section("earnings").fields))}
            {block("Document checklist", grid(section("checklist").fields))}
          </div>
        </div>
      )}
    </Page>
  );
}
