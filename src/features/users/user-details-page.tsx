"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  CalendarCheck,
  Check,
  ClipboardCheck,
  Coins,
  GraduationCap,
  IdCard,
  Landmark,
  Mail,
  MapPin,
  Minus,
  Pencil,
  Phone,
  UserCog,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/cn";
import { useResolvedFileUrls } from "@/lib/file-url";
import { ReviewValue } from "@/features/resources/review-value";
import type { FieldConfig } from "@/features/resources/types";
import { useResourceDoc } from "@/features/resources/use-resource";
import { CardHeading, SettingsCard } from "@/features/settings/settings-card";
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
 * LAID OUT AS THE SETTINGS PAGE IS
 * --------------------------------
 * The record used to carry its own chrome — a brand-tinted gradient masthead
 * and a row of shadowed KPI tiles, both borrowed from the dashboard, over a
 * ruled sheet of `divide-y` sections. Three vocabularies on one page, and none
 * of them the one the rest of the account screens use.
 *
 * It now uses the settings page's: a `SettingsCard` per section (flat surface,
 * `ring-1 ring-line`, `rounded-2xl`) introduced by a `CardHeading` — the same
 * brand icon chip, the same 15px title, the same muted line of description.
 * Those two components are imported from src/features/settings rather than
 * copied, so this page cannot drift from the look it is meant to match.
 * Everything nested inside a card is `bg-well ring-1 ring-line`, which is what
 * Appearance already does with its theme tiles.
 *
 * One deliberate departure: settings puts its cards in two columns, and this
 * page keeps one. The sections hold sixty fields between them, and a
 * half-width card drops the field grid from three columns to two, which makes
 * Basic details twenty rows long. The job here is scanning for one fact, so
 * the cards stay full width and the grid keeps its third column.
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

/*
 * The record's sections, in the order the form collects them, each with the
 * icon and the line of description its card heading carries. One list, so the
 * index beside the record and the cards themselves cannot fall out of step.
 *
 * `scroll-mt-20` on each section is not cosmetic: the app shell's top bar is
 * `sticky top-0 h-14`, so an anchor that lands at the very top of a section
 * puts its heading underneath that bar. 5rem clears the 3.5rem bar with room.
 */
const SECTIONS = [
  { id: "basic", title: "Basic details", icon: UserCog, description: "Name, contact, role and working arrangement" },
  { id: "personal", title: "Personal details", icon: IdCard, description: "Address, family and identity documents" },
  { id: "education", title: "Education", icon: GraduationCap, description: "Qualifications on file" },
  { id: "experience", title: "Employment experience", icon: Briefcase, description: "Fresher or experienced, and previous employers" },
  { id: "salary", title: "Salary details", icon: Wallet, description: "CTC, gross and the statutory percentages" },
  { id: "bank", title: "Bank details", icon: Landmark, description: "Where the salary is paid" },
  { id: "earnings", title: "Earnings per month", icon: Coins, description: "The monthly breakdown the salary is made of" },
  { id: "checklist", title: "Document checklist", icon: ClipboardCheck, description: "What is on file, and what is still missing" },
] as const;

/** Which icon each fact in the identity card gets, by field. */
const factIcon: Record<string, LucideIcon> = {
  joinedDate: CalendarCheck,
  workLocation: MapPin,
  mobileNumber: Phone,
  email: Mail,
};

/** Nothing on file. Present, so the field is accounted for, but it recedes. */
const Blank = <span className="text-subtle">-</span>;

/** The passport photo, or the employee's initials while there is none. */
function Portrait({ refs, initials }: { refs: string[]; initials: string }) {
  const { urls } = useResolvedFileUrls(refs);
  const first = refs[0];
  const src = first ? urls[first] : null;

  if (!src) {
    return (
      <div className="flex aspect-3/4 w-24 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-lg font-semibold text-brand ring-1 ring-brand-100">
        {initials || "—"}
      </div>
    );
  }
  return (
    <div className="aspect-3/4 w-24 shrink-0 overflow-hidden rounded-xl bg-well ring-1 ring-line">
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

  /* The role leads the identity card, the department sits under it. */
  const designation = basic("designation");
  const department = basic("department");
  const userType = basic("userType");

  /** The identity card's lower row: when they started, where they sit, how to reach them. */
  const facts = ["joinedDate", "workLocation", "mobileNumber", "email"]
    .map(basic)
    .filter((config): config is FieldConfig => Boolean(config));

  /**
   * An email or a phone number on an employee record is something you act on —
   * HR opens this page to call or write to the person. So those two kinds are
   * links; every other kind goes through ReviewValue as before.
   */
  const shown = (config: FieldConfig) => {
    const raw = String(state.values[config.name] ?? "").trim();
    if (!raw) return value(config);
    const href = config.kind === "email" ? `mailto:${raw}` : config.kind === "phone" ? `tel:${raw}` : null;
    if (!href) return value(config);
    return (
      <a href={href} className="underline decoration-line underline-offset-2 hover:text-brand hover:decoration-brand">
        {raw}
      </a>
    );
  };

  const grid = (fields: FieldConfig[]) => (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
      {fields.map((config) => (
        <div key={config.name} className={cn("flex min-w-0 flex-col gap-0.5", config.multiline && "sm:col-span-2 xl:col-span-3")}>
          <dt className="text-[11px] text-muted">{config.label.trim()}</dt>
          <dd className="break-words text-[13px] font-semibold text-ink">{shown(config)}</dd>
        </div>
      ))}
    </dl>
  );

  /**
   * The document checklist, as a checklist.
   *
   * It was a comma-joined sentence, which answers "what was ticked" but not
   * the question the field exists for: what is still missing from this
   * employee's file. Every document the form offers is listed, ticked or not.
   */
  const checklist = () => {
    const config = section("checklist").fields.find((item) => item.name === "documentChecklist");
    const chosen = new Set(Array.isArray(state.values.documentChecklist) ? state.values.documentChecklist : []);
    const rest = section("checklist").fields.filter((item) => item.name !== "documentChecklist");
    return (
      <div className="flex flex-col gap-5">
        {config?.choices && (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {config.choices.map((choice) => {
              const held = chosen.has(choice.value);
              /*
               * On file reads as a filled tile, missing as an outline — the
               * same `bg-well` / plain-ring pair Appearance uses for a chosen
               * and an unchosen theme. The tick keeps its own green: a
               * document checklist is about completeness, not about which
               * option is selected.
               */
              return (
                <li
                  key={choice.value}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] ring-1 ring-line",
                    held ? "bg-well font-medium text-ink" : "text-subtle"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-lg",
                      held
                        ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                        : "bg-canvas text-subtle ring-1 ring-line"
                    )}
                  >
                    {held ? <Check size={13} aria-hidden="true" /> : <Minus size={13} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 truncate">{choice.label.trim()}</span>
                  <span className="sr-only">{held ? "on file" : "not on file"}</span>
                </li>
              );
            })}
          </ul>
        )}
        {rest.length > 0 && grid(rest)}
      </div>
    );
  };

  /** A repeater reads as a numbered list of entries, because that is what it is. */
  const entries = (repeater: Repeater, empty: string) => {
    const rows = state[repeater.name];
    if (rows.length === 0) return <p className="text-[13px] text-subtle">{empty}</p>;
    return (
      <div className="flex flex-col gap-3">
        {rows.map((row, index) => (
          <div key={row.key} className="rounded-xl bg-well p-4 ring-1 ring-line">
            {/* numbered only when there is a sequence to follow; a lone "1" is noise */}
            {rows.length > 1 && <p className="mb-2 text-xs text-muted">{index + 1}</p>}
            <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
              {repeater.fields.map((config) => (
                <div key={config.name} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-[11px] text-muted">{config.label.trim()}</dt>
                  <dd className="break-words text-[13px] font-semibold text-ink">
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

  /**
   * One section as a settings card.
   *
   * The heading is `CardHeading`, so the icon chip, the title size and the
   * description line are the settings page's own and not a second copy of
   * them. `aria-labelledby` points at the heading the way every card on that
   * page does, which is what makes each section a named region.
   */
  const block = (sectionId: string, body: ReactNode) => {
    const meta = SECTIONS.find((item) => item.id === sectionId);
    const headingId = `${sectionId}-heading`;
    return (
      <SettingsCard key={sectionId} id={sectionId} aria-labelledby={headingId} className="scroll-mt-20">
        <CardHeading id={headingId} icon={meta?.icon ?? UserCog} title={meta?.title ?? sectionId} description={meta?.description} />
        <div className="mt-4">{body}</div>
      </SettingsCard>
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
        <div className="flex flex-col gap-4">
          {/*
            The identity card: who this is, in one card rather than a masthead.

            It carries no `CardHeading` on purpose. Every other card has one
            because its body is a list of labelled values that needs naming;
            this one's body IS the naming — a portrait, the role, the
            department and the status — and an icon chip reading "Identity"
            above a photograph would be a label on a label.
          */}
          <SettingsCard aria-label="Identity">
            <div className="flex flex-col gap-5 sm:flex-row sm:gap-6">
              <Portrait refs={state.photo} initials={initials} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <p className="min-w-0 text-xl font-semibold leading-tight tracking-tight text-ink">
                    {designation ? value(designation) : "—"}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    {userType && (
                      <span className="rounded-full bg-well px-2.5 py-1 text-[11px] font-medium text-ink-2 ring-1 ring-line">
                        {value(userType)}
                      </span>
                    )}
                    <StatusPill status={String(state.values.activeStatus ?? "")} />
                  </div>
                </div>
                {department && <p className="truncate text-[13px] text-muted">{value(department)}</p>}
              </div>
            </div>

            {/* the facts as the card's own inner tiles, ruled off rather than boxed away */}
            <dl className="mt-5 grid grid-cols-1 gap-2 border-t border-line pt-5 sm:grid-cols-2 xl:grid-cols-4">
              {facts.map((config) => {
                const Icon = factIcon[config.name];
                return (
                  <div key={config.name} className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-well p-3.5 ring-1 ring-line">
                    <dt className="flex items-center gap-1.5 text-[11px] text-muted">
                      {Icon && <Icon size={14} aria-hidden="true" className="shrink-0 text-ink-2" />}
                      <span className="truncate">{config.label.trim()}</span>
                    </dt>
                    <dd className="truncate text-[13px] font-semibold text-ink">{shown(config)}</dd>
                  </div>
                );
              })}
            </dl>
          </SettingsCard>

          <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
            {/*
              An index, because the record is long: eight sections and sixty
              fields. Every section stays on the page — hiding them behind tabs
              would break the browser's own find — so this only jumps.
            */}
            <nav aria-label="Sections" className="hidden lg:block lg:w-44 lg:shrink-0">
              <ul className="sticky top-20 flex flex-col gap-0.5">
                {SECTIONS.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="block rounded-lg px-3 py-1.5 text-[13px] text-ink-2 hover:bg-well hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      {item.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {/* The record itself: one card per section, as on the settings page */}
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {block("basic", grid(section("basic").fields))}
              {block("personal", grid(section("personal").fields))}
              {block("education", entries(educationRepeater, "No education recorded."))}
              {block(
                "experience",
                <div className="flex flex-col gap-4">
                  {grid([empExpField])}
                  {entries(experienceRepeater, "No previous employment recorded.")}
                </div>
              )}
              {block("salary", grid(section("salary").fields))}
              {block("bank", grid(section("bank").fields))}
              {block("earnings", grid(section("earnings").fields))}
              {block("checklist", checklist())}
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
