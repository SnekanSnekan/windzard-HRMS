"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarCheck, Check, Mail, MapPin, Minus, Pencil, Phone, type LucideIcon } from "lucide-react";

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

/*
 * The record's sections, in the order the form collects them. One list, so the
 * index beside the record and the sections themselves cannot fall out of step.
 *
 * `scroll-mt-20` on each section is not cosmetic: the app shell's top bar is
 * `sticky top-0 h-14`, so an anchor that lands at the very top of a section
 * puts its heading underneath that bar. 5rem clears the 3.5rem bar with room.
 */
const SECTIONS = [
  { id: "basic", title: "Basic details" },
  { id: "personal", title: "Personal details" },
  { id: "education", title: "Education" },
  { id: "experience", title: "Employment experience" },
  { id: "salary", title: "Salary details" },
  { id: "bank", title: "Bank details" },
  { id: "earnings", title: "Earnings per month" },
  { id: "checklist", title: "Document checklist" },
] as const;

/*
 * The dashboard's own card vocabulary, reused rather than reinvented so this
 * page reads as part of the same product (src/features/dashboard/components):
 *
 *   tileShadow   the long, soft drop every KPI tile carries
 *   tones        the tinted rounded-square an icon sits in
 *   headline     the brand-tinted gradient on the dashboard's lead card
 *
 * Copied as values, not imported: those modules export the dashboard's data
 * components, not a theme, and importing a card to borrow its class string
 * would couple this page to the dashboard's markup.
 */
const tileShadow = "shadow-[0_10px_24px_-18px_rgb(28_28_32/0.35)]";
const tones = {
  blue: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  green: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  red: "bg-brand text-white",
} as const;
const headline =
  "bg-linear-to-br from-surface via-surface to-brand-50 shadow-[0_10px_30px_-18px_rgb(230_73_76/0.35)] ring-1 ring-line dark:to-brand/15";

/** Which icon and tint each band fact gets, by field. */
const factLook: Record<string, { icon: LucideIcon; tone: keyof typeof tones }> = {
  joinedDate: { icon: CalendarCheck, tone: "blue" },
  workLocation: { icon: MapPin, tone: "green" },
  mobileNumber: { icon: Phone, tone: "red" },
  email: { icon: Mail, tone: "blue" },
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

  /* The role leads the band, the department sits under it. */
  const designation = basic("designation");
  const department = basic("department");
  const userType = basic("userType");

  /** The footer row: when they started, where they sit, how to reach them. */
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
    <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map((config) => (
        <div key={config.name} className={cn("flex min-w-0 flex-col gap-0.5", config.multiline && "sm:col-span-2 lg:col-span-3")}>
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
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {config.choices.map((choice) => {
              const held = chosen.has(choice.value);
              return (
                <li
                  key={choice.value}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] ring-1 ring-line",
                    held ? "bg-surface font-medium text-ink" : "text-subtle"
                  )}
                >
                  {/* the same tinted square the band's facts use, so a tick reads as a state */}
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-lg",
                      held ? tones.green : "bg-well text-subtle"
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
          <div key={row.key} className="rounded-2xl bg-canvas p-4 ring-1 ring-line">
            {/* numbered only when there is a sequence to follow; a lone "1" is noise */}
            {rows.length > 1 && <p className="mb-2 text-xs text-muted">{index + 1}</p>}
            <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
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

  const block = (id: string, body: ReactNode) => {
    const title = SECTIONS.find((item) => item.id === id)?.title ?? id;
    return (
      <section key={id} id={id} className="scroll-mt-20 py-6 first:pt-0 last:pb-0">
        <h2 className="mb-4 text-sm font-semibold tracking-tight text-ink">{title}</h2>
        {body}
      </section>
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
        <div className="flex flex-col gap-6">
          {/*
            Identity band.
            
            It had no hierarchy — a portrait, a pill and four equal facts in a
            flat grey box, every line the same size. The role is what identifies
            somebody at work after their name, so it leads; the department sits
            under it; and the facts are a footer row, divided rather than boxed.
            The page's one large line lives here, and nothing below competes.
          */}
          <div className="flex flex-col gap-3">
            {/* the dashboard's lead card: brand-tinted gradient, soft brand shadow */}
            <div className={cn("flex flex-col gap-5 rounded-2xl p-5 sm:flex-row sm:gap-6 sm:p-6", headline)}>
              <Portrait refs={state.photo} initials={initials} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <p className="min-w-0 text-xl font-semibold leading-tight tracking-tight text-ink">
                    {designation ? value(designation) : "—"}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    {userType && (
                      <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-2 ring-1 ring-line">
                        {value(userType)}
                      </span>
                    )}
                    <StatusPill status={String(state.values.activeStatus ?? "")} />
                  </div>
                </div>
                {department && <p className="truncate text-[13px] text-muted">{value(department)}</p>}
              </div>
            </div>

            {/* …and its KPI row underneath: one tile per fact, each with its tinted icon */}
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {facts.map((config) => {
                const look = factLook[config.name];
                const Icon = look?.icon;
                return (
                  <div
                    key={config.name}
                    className={cn("flex min-w-0 flex-col justify-between gap-2 rounded-2xl bg-surface p-3.5 ring-1 ring-line", tileShadow)}
                  >
                    <dt className="flex items-center gap-1.5 text-[11px] font-medium text-ink-2">
                      {Icon && (
                        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-lg", tones[look.tone])}>
                          <Icon size={13} aria-hidden="true" />
                        </span>
                      )}
                      <span className="truncate">{config.label.trim()}</span>
                    </dt>
                    <dd className="truncate text-[13px] font-semibold text-ink">{shown(config)}</dd>
                  </div>
                );
              })}
            </dl>
          </div>

          <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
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

            {/* The record itself: ruled sections, no nested boxes */}
            <div className="min-w-0 flex-1 divide-y divide-line">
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
