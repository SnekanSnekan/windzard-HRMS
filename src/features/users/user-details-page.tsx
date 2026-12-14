"use client";

import type { ComponentType, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, KeyRound, Minus, Pencil, User } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import { useResolvedFileUrls } from "@/lib/file-url";
import { withoutPlaceholder } from "@/lib/display";
import { ReviewValue } from "@/features/resources/review-value";
import type { FieldConfig, FormValue } from "@/features/resources/types";
import { useResourceDoc } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Page } from "@/ui/page";
import { educationRepeater, empExpField, experienceRepeater, sections, type Repeater } from "./fields";
import { RECORD_TABS, fieldIcon, identityFields, workFields, type RecordCard } from "./record-layout";
import { toFormState, type UserDoc } from "./user-model";
import { DOCUMENT_FIELDS, useUserRecordAccess } from "./user-access";
import { UserAccessPanel } from "@/features/rbac/user-access-panel";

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
 * LAID OUT AS THE PROFILE PAGE IS
 * -------------------------------
 * src/features/profile/profile-page.tsx is the screen people already read
 * somebody's details on, so this one is built from the same parts rather than
 * inventing a third look:
 *
 *   - the tinted identity band, `bg-brand-50 ring-1 ring-brand-100`, with the
 *     name, the role badge and the status badge;
 *   - a narrow identity card beside a set of tabs,
 *     `lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]`;
 *   - `SectionTitle`, the brand square with a 15px heading, over each card;
 *   - `Detail`, one icon-chip row per value — a `size-9 rounded-full bg-brand-50`
 *     chip, the label above, the value under it.
 *
 * The parts are reimplemented here rather than imported, which is the one thing
 * worth justifying: profile-page.tsx defines them privately, around a session
 * user with seven known fields, and its `Detail` takes `value?: string`. This
 * record has fifty-four fields of twenty kinds and every value comes through
 * `ReviewValue` as a node, so `Detail` here takes children. Exporting
 * profile's would mean widening it for a caller it was not written for.
 *
 * TABS, AND WHAT THEY COST
 * ------------------------
 * This page used to keep all eight sections on screen under a jump list,
 * deliberately: the browser's own find works across a long page and not across
 * a closed tab. Tabs are what the profile page does and what was asked for, so
 * they are what it does now — but Ctrl+F only searches the open tab, which is
 * the real cost of the change and not a detail.
 *
 * Which field sits on which tab is in ./record-layout, not here, because a
 * field missing from every tab is simply absent from the record with nothing
 * to notice. A test walks that data and the form's own field list and asserts
 * they are the same set (tests/forms/user-record-layout.test.mjs).
 *
 * Every field is listed, including the blank ones, as a muted dash. The review
 * step hides empties — a half-filled form should not read as a column of
 * dashes — but a record page is a different question: "this employee has no
 * PAN on file" is information, and a missing row only looks like a missing
 * feature.
 *
 * What is DRAWN follows the caller's permissions (./user-access.ts): the
 * page needs HR-EMP:view, Edit needs HR-EMP:edit, the Salary tab HR-PAY:view,
 * the Documents tab and the PAN / Aadhaar rows HR-DOC:view, and the Access
 * tab (roles and effective permissions) AD-USR:view.
 *
 * Permissions are the API's, not this page's: GET /api/users/:id refuses an
 * employee asking for somebody else, and strips bank, Aadhaar, PAN and salary
 * from the response for anyone who is not an admin (userListSelect in
 * src/server/services/users.ts). Those fields then render as a dash here,
 * which is the truthful thing for this page to say about data it was not given.
 */

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** Nothing on file. Present, so the field is accounted for, but it recedes. */
const Blank = <span className="text-subtle">-</span>;


/** profile-page.tsx's round brand-tinted chip. */
function IconChip({ icon: IconComponent }: { icon: Icon }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand">
      <IconComponent className="size-4" aria-hidden />
    </span>
  );
}

/** profile-page.tsx's labelled row: chip, label, value. */
function Detail({ icon, label, children }: { icon: Icon; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <IconChip icon={icon} />
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="mt-0.5 break-words text-[13px] font-medium text-ink">{children}</dd>
      </div>
    </div>
  );
}

/** profile-page.tsx's card heading: the brand square and a 15px title. */
function SectionTitle({ icon: IconComponent, id, children }: { icon: Icon; id?: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
        <IconComponent className="size-4" aria-hidden />
      </span>
      <h2 id={id} className="text-[15px] font-medium text-ink">
        {children}
      </h2>
    </div>
  );
}

/** profile-page.tsx's card. */
function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5", className)} {...props} />;
}

/** profile-page.tsx's tab trigger: brand fill when selected, not a grey chip. */
const tabTrigger =
  /*
   * The unselected state carries the affordance.
   *
   * The base trigger is `border-transparent` with dimmed text, so only the
   * ACTIVE tab had a shape: the other four read as plain labels and nothing
   * told a first-time reader they could be pressed. They are chips now — a
   * well fill and a hairline ring — and the active one keeps the brand fill.
   */
  "h-9 flex-none whitespace-nowrap gap-2 rounded-lg bg-well px-3 text-[13px] text-ink-2 ring-1 ring-line hover:text-ink data-active:bg-brand data-active:text-white data-active:ring-brand data-active:shadow-none dark:data-active:bg-brand dark:data-active:text-white";

/** The passport photo, or the employee's initials while there is none. */
function Portrait({ refs, initials }: { refs: string[]; initials: string }) {
  const { urls } = useResolvedFileUrls(refs);
  const first = refs[0];
  const src = first ? urls[first] : null;

  if (!src) {
    return (
      <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-surface text-xl font-medium text-brand ring-4 ring-surface">
        {initials || "—"}
      </div>
    );
  }
  return (
    <div className="size-16 shrink-0 overflow-hidden rounded-full bg-surface ring-4 ring-surface">
      {/* eslint-disable-next-line @next/next/no-img-element -- a storage URL, not a known-size asset */}
      <img src={src} alt="" className="size-full object-cover" />
    </div>
  );
}

/** Tab ids from ./record-layout gated by a permission, and the extra Access tab. */
const ACCESS_TAB = "access";

export function UserDetailsPage({ id }: { id: string }) {
  const rights = useUserRecordAccess();
  if (rights.isLoading || !rights.view) return null;
  return <UserDetails id={id} rights={rights} />;
}

function UserDetails({ id, rights }: { id: string; rights: ReturnType<typeof useUserRecordAccess> }) {
  const router = useRouter();
  const { data: record, isLoading, isError } = useResourceDoc<UserDoc>("/api/users", id);

  const state = toFormState(record ?? null);
  const hiddenDocs = new Set<string>(rights.docView ? [] : DOCUMENT_FIELDS);
  const section = (sectionId: string) => (sections.find((item) => item.id === sectionId)?.fields ?? []).filter((config) => !hiddenDocs.has(config.name));
  const tabs = RECORD_TABS.filter((tab) => (tab.id === "pay" ? rights.payView : tab.id === "documents" ? rights.docView : true));
  const value = (config: FieldConfig) => <ReviewValue field={config} value={withoutPlaceholder(state.values[config.name])} empty={Blank} />;

  const name = [record?.firstName, record?.lastName].filter(Boolean).join(" ");
  const initials = [record?.firstName, record?.lastName]
    .filter(Boolean)
    .map((part) => String(part)[0]?.toUpperCase() ?? "")
    .join("");

  /* Looked up by name rather than by index: ./fields is edited often, and a
     reordering there must not silently relabel anything here. */
  const basic = (fieldName: string) => section("basic").find((config) => config.name === fieldName);
  const designation = basic("designation");
  const department = basic("department");
  const active = String(state.values.activeStatus ?? "") === "active";

  /**
   * An email or a phone number on an employee record is something you act on —
   * HR opens this page to call or write to the person. So those two kinds are
   * links; every other kind goes through ReviewValue as before.
   */
  const shown = (config: FieldConfig) => {
    const raw = String(withoutPlaceholder(state.values[config.name]) ?? "").trim();
    if (!raw) return value(config);
    const href = config.kind === "email" ? `mailto:${raw}` : config.kind === "phone" ? `tel:${raw}` : null;
    if (!href) return value(config);
    return (
      <a href={href} className="underline decoration-line underline-offset-2 hover:text-brand hover:decoration-brand">
        {raw}
      </a>
    );
  };

  /** A list of fields as profile's Detail rows, two across from `sm`. */
  const details = (fields: FieldConfig[], columns = true) => (
    <dl className={cn("grid grid-cols-1 gap-x-6 gap-y-4", columns && "sm:grid-cols-2")}>
      {fields.map((config) => (
        <Detail key={config.name} icon={fieldIcon(config)} label={config.label.trim()}>
          {shown(config)}
        </Detail>
      ))}
    </dl>
  );

  /**
   * The document checklist, as a checklist.
   *
   * It was a comma-joined sentence, which answers "what was ticked" but not
   * the question the field exists for: what is still missing from this
   * employee's file. Every document the form offers is listed, ticked or not,
   * on the same chip-and-label row the rest of the record uses.
   */
  const checklist = () => {
    const config = section("checklist").find((item) => item.name === "documentChecklist");
    const chosen = new Set(Array.isArray(state.values.documentChecklist) ? state.values.documentChecklist : []);
    const rest = section("checklist").filter((item) => item.name !== "documentChecklist");
    return (
      <div className="flex flex-col gap-5">
        {config?.choices && (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {config.choices.map((choice) => {
              const held = chosen.has(choice.value);
              return (
                <li key={choice.value} className="flex min-w-0 items-center gap-3">
                  {/* the same round chip, tinted green once the document is on file */}
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full",
                      held ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300" : "bg-well text-subtle"
                    )}
                  >
                    {held ? <Check className="size-4" aria-hidden /> : <Minus className="size-4" aria-hidden />}
                  </span>
                  <div className="min-w-0">
                    <p className={cn("truncate text-[13px] font-medium", held ? "text-ink" : "text-subtle")}>{choice.label.trim()}</p>
                    <p className="text-xs text-muted">{held ? "On file" : "Not on file"}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {rest.length > 0 && details(rest)}
      </div>
    );
  };

  /** A repeater reads as a numbered list of entries, because that is what it is. */
  const entries = (repeater: Repeater, empty: string) => {
    const rows = state[repeater.name];
    if (rows.length === 0) return <p className="text-[13px] text-subtle">{empty}</p>;
    return (
      <div className="flex flex-col gap-4">
        {rows.map((row, index) => (
          <div key={row.key} className="rounded-xl bg-well p-4 ring-1 ring-line">
            {/* numbered only when there is a sequence to follow; a lone "1" is noise */}
            {rows.length > 1 && <p className="mb-3 text-xs text-muted">{index + 1}</p>}
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              {repeater.fields.map((config) => (
                <Detail key={config.name} icon={fieldIcon(config)} label={config.label.trim()}>
                  {row.values[config.name] || Blank}
                </Detail>
              ))}
            </dl>
          </div>
        ))}
      </div>
    );
  };

  /** One card of a tab, from ./record-layout's description of it. */
  const cardBody = (card: RecordCard) => {
    if (card.body === "basic-rest") return details(workFields(section("basic")));
    if (card.body === "section") return details(section(card.section ?? ""));
    if (card.body === "education") return entries(educationRepeater, "No education recorded.");
    if (card.body === "checklist") return checklist();
    return (
      <div className="flex flex-col gap-5">
        {details([empExpField], false)}
        {entries(experienceRepeater, "No previous employment recorded.")}
      </div>
    );
  };

  return (
    <Page
      title={name || "User"}
      description={record?.userCode ? `Employee Code ${record.userCode}` : undefined}
      actions={
        <>
          <Button type="button" variant="outline" onClick={() => router.push("/allusers")}>
            <ArrowLeft size={15} /> Back to Users
          </Button>
          {record && rights.edit && (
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
        <div className="flex flex-col gap-4">
          {/* the profile page's identity band, with the employee's photo in place of an avatar */}
          <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100 sm:p-5">
            <Portrait refs={state.photo} initials={initials} />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-medium text-ink">{name || "User"}</h2>
              <p className="truncate text-[13px] text-ink-2">
                {designation ? value(designation) : "—"}
                {department && (
                  <>
                    {" · "}
                    {value(department)}
                  </>
                )}
              </p>
            </div>
            <Badge variant="secondary" className="gap-1.5 bg-surface px-3 py-1 text-ink">
              <span className={cn("size-1.5 rounded-full", active ? "bg-green-500" : "bg-subtle")} aria-hidden />
              {active ? "Active" : "Inactive"}
            </Badge>
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <Card aria-labelledby="record-identity" className="h-fit">
              <div className="mb-4">
                <SectionTitle icon={User} id="record-identity">
                  Personal Information
                </SectionTitle>
              </div>
              {details(identityFields(section("basic")), false)}
            </Card>

            <Tabs defaultValue={tabs[0]?.id ?? ACCESS_TAB} className="min-w-0 gap-4">
              {/*
                Wraps; it does not scroll, and it does not use a grid.

                `justify-center` comes from the TabsList base. With
                `overflow-x-auto` that centres the overflowing row, pushing the
                FIRST trigger — "Work", the default tab — off the left edge,
                where no amount of scrolling reaches it: scrollLeft cannot go
                below zero. That is why Work went missing on a phone.

                A grid was worse in a different way: five equal columns at two
                across leave an orphan on the last row. Wrapping sizes each
                trigger to its own label and packs them from the left, so all
                five are on screen, nothing is hidden behind a scroll, and the
                last row is short rather than ragged.
              */}
              <TabsList className="flex w-full flex-wrap justify-start gap-2 bg-surface group-data-horizontal/tabs:h-auto">
                {tabs.map((tab) => {
                  const TabIcon = tab.icon;
                  return (
                    <TabsTrigger key={tab.id} value={tab.id} className={tabTrigger}>
                      <TabIcon aria-hidden /> {tab.label}
                    </TabsTrigger>
                  );
                })}
                {rights.accessView && (
                  <TabsTrigger value={ACCESS_TAB} className={tabTrigger}>
                    <KeyRound aria-hidden /> Access
                  </TabsTrigger>
                )}
              </TabsList>

              {rights.accessView && (
                <TabsContent value={ACCESS_TAB} className="flex flex-col gap-4">
                  <Card aria-labelledby="access-heading">
                    <div className="mb-4">
                      <SectionTitle icon={KeyRound} id="access-heading">
                        Users &amp; access
                      </SectionTitle>
                    </div>
                    <UserAccessPanel userId={id} />
                  </Card>
                </TabsContent>
              )}

              {tabs.map((tab) => (
                <TabsContent key={tab.id} value={tab.id} className="flex flex-col gap-4">
                  {tab.cards.map((card) => (
                    <Card key={card.id} aria-labelledby={`${card.id}-heading`}>
                      <div className="mb-4">
                        <SectionTitle icon={card.icon} id={`${card.id}-heading`}>
                          {card.title}
                        </SectionTitle>
                      </div>
                      {cardBody(card)}
                    </Card>
                  ))}
                </TabsContent>
              ))}
            </Tabs>
          </div>
        </div>
      )}
    </Page>
  );
}
