"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  CircleSlash,
  Clock,
  Code2,
  FileText,
  IdCard,
  Lock,
  Mail,
  MapPin,
  Network,
  Pencil,
  Phone,
  ShieldCheck,
  Star,
  User,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fullName } from "@/features/dashboard/lib/metrics";
import { withoutPlaceholder } from "@/lib/display";
import { ReviewValue } from "@/features/resources/review-value";
import { allFields } from "@/features/users/fields";
import { refId } from "@/features/users/user-model";
import { formatDate } from "@/lib/dates";
import { isDemoActive } from "@/lib/demo";
import { cn } from "@/lib/utils";
import { useSessionUser } from "@/queries/dashboard";
import { Avatar } from "@/ui/avatar";
import { Page } from "@/ui/page";
import { userTypeLabel } from "@/features/users/user-type";
import { AttendanceTab } from "./attendance-tab";
import { ProfileForm } from "./profile-form";
import { useCan } from "@/features/rbac/use-permissions";

export const roleLabel = (user: { userType?: string; role?: string }) =>
  user.userType === "employer" ? "Admin" : user.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "Employee";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/*
 * Department, Designation, Location and Employment Type come off the record
 * now, not out of this file.
 *
 * They used to be invented here — a table of plausible-looking defaults per
 * user type ("Engineering", "System Administrator", "Chennai", "Full Time") —
 * and they were wrong in both directions at once:
 *
 *   - Location and Employment Type NEVER read the record. Every employee was
 *     shown Chennai and Full Time, whatever `workLocation` and `jobType` held.
 *   - Department and Designation went through `nameOf(value) ?? fallback`, and
 *     /api/users/currentuser does not populate its refs, so the real value
 *     arriving was a 24-character ObjectId STRING. `typeof value === "string"`
 *     was then true, the id was handed back as if it were a name, and the `??`
 *     never fired. The page printed `6adf45fd460a54377d5435b3` for anybody who
 *     HAD a department, and a made-up name for anybody who did not.
 *
 * `RefValue` below resolves an id to its name on the client, from lists the app
 * already loads, so the current-user query does not have to start populating:
 * it runs on every page load, and three more lookups there would be paid for
 * everywhere to fix one screen.
 *
 * The Leave Balance tab that stood here is gone. It was three hardcoded rows —
 * Casual 12, Sick 8, Earned 15 — shown to everyone, in production as much as in
 * a demo, under a caption that was not itself gated on demo mode either.
 * Neither application has the data: `LeaveRequest` carries requestedBy,
 * startDate, endDate, reason and the approval fields, and nothing else, in the
 * legacy app and in this one. A balance needs a leave type and a per-employee
 * entitlement that no model declares, so the tab could only ever have told
 * every employee the same invented numbers about their own leave.
 */

const documents = ["Offer letter", "ID proof", "Address proof", "Relieving letter (previous employer)"];

function IconChip({ icon: IconComponent }: { icon: Icon }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand">
      <IconComponent className="size-4" aria-hidden />
    </span>
  );
}

function Detail({ icon, label, value, children }: { icon: Icon; label: string; value?: string | null; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <IconChip icon={icon} />
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="mt-0.5 break-words text-[13px] font-medium text-ink">{children ?? (value || "-")}</dd>
      </div>
    </div>
  );
}

function SectionTitle({ icon: IconComponent, children }: { icon: Icon; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-white">
        <IconComponent className="size-4" aria-hidden />
      </span>
      <h2 className="text-[15px] font-medium text-ink">{children}</h2>
    </div>
  );
}

/**
 * One of the user form's own fields, rendered the way that form renders it.
 *
 * `ReviewValue` is what the employee record and the editor's review step use:
 * it turns a stored id into its option label (`/api/cities`,
 * `/api/departments`, `/api/designations`) and a stored code into its text —
 * " FULL TIME" rather than "fullTime". Those lists are ordinary `requireUser`
 * reads, so an employee may fetch them, and TanStack Query shares them with
 * every other screen that has already asked.
 *
 * The raw value may arrive as an id or, on a path that populates, as the
 * document itself; both reduce to the id the options are keyed on.
 */
function RefValue({ name, raw }: { name: string; raw: unknown }) {
  const field = allFields.find((item) => item.name === name);
  if (!field) return <>-</>;
  /* a stored "nil" is a model default, not an answer (see withoutPlaceholder) */
  return <ReviewValue field={field} value={withoutPlaceholder(refId(raw))} empty="-" />;
}

function Verified({ label = "Verified" }: { label?: string }) {
  return (
    <Badge variant="secondary" className="gap-1 bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
      <CheckCircle2 className="size-3" aria-hidden /> {label}
    </Badge>
  );
}

const tabTrigger =
  /* the unselected state carries the affordance: the base trigger is
     border-transparent with dimmed text, so only the active tab had a shape */
  "h-9 flex-none whitespace-nowrap gap-2 rounded-lg bg-well px-4 text-[13px] text-ink-2 ring-1 ring-line hover:text-ink data-active:bg-brand data-active:text-white data-active:ring-brand data-active:shadow-none dark:data-active:bg-brand dark:data-active:text-white";

export function ProfilePage() {
  const { user } = useSessionUser();
  // read-only without SS-PRF:edit
  const canEdit = useCan("SS-PRF", "edit");
  const [editingState, setEditing] = useState(false);
  const editing = editingState && canEdit;
  const active = user.isActive !== false;

  return (
    <Page title="Profile" description="Your personal details">
      <div className="flex flex-col gap-4">
        <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100 sm:p-5">
          <Avatar person={user} size="md" className="size-16 text-xl ring-4" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-medium text-ink">{fullName(user)}</h2>
            <p className="truncate text-[13px] text-ink-2">{user.email}</p>
            <Badge variant="secondary" className="mt-1.5 bg-surface text-ink">
              {roleLabel(user)}
            </Badge>
          </div>
          <Badge variant="secondary" className="gap-1.5 bg-surface px-3 py-1 text-ink">
            <span className={`size-1.5 rounded-full ${active ? "bg-green-500" : "bg-subtle"}`} aria-hidden />
            {active ? "Active" : "Inactive"}
          </Badge>
        </section>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <section aria-labelledby="profile-details" className="h-fit rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <SectionTitle icon={IdCard}>
                <span id="profile-details">{editing ? "Edit profile" : "Personal Information"}</span>
              </SectionTitle>
              {!editing && canEdit && (
                <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
                  <Pencil aria-hidden="true" /> Edit
                </Button>
              )}
            </div>

            {editing ? (
              <ProfileForm idPrefix="profile" onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
            ) : (
              <>
                <dl className="flex flex-col gap-4">
                  <Detail icon={User} label="Full Name" value={fullName(user)} />
                  <Detail icon={Mail} label="Email Address" value={user.email} />
                  <Detail icon={Phone} label="Mobile Number" value={user.mobileNumber} />
                  <Detail icon={ShieldCheck} label="Role" value={roleLabel(user)} />
                  <Detail icon={Users} label="User Type" value={userTypeLabel(user.userType)} />
                  <Detail icon={Code2} label="Employee Code" value={user.userCode} />
                  <Detail icon={MapPin} label="Address" value={user.address} />
                </dl>
                {isDemoActive() && <p className="mt-4 text-xs text-muted">Edits are saved on this device (demo)</p>}
              </>
            )}
          </section>

          <Tabs defaultValue="work" className="min-w-0 gap-4">
            {/*
              Wraps; it does not scroll, and it does not use a grid.

              `justify-center` comes from the TabsList base. With
              `overflow-x-auto` that centres the overflowing row, pushing the
              FIRST trigger — "Work Details", the default tab — off the left edge,
              where no amount of scrolling reaches it: scrollLeft cannot go
              below zero. That is why Work went missing on a phone.

              A grid was worse in a different way: five equal columns at two
              across leave an orphan on the last row. Wrapping sizes each
              trigger to its own label and packs them from the left, so all
              five are on screen, nothing is hidden behind a scroll, and the
              last row is short rather than ragged.
              */}
            <TabsList className="flex w-full flex-wrap justify-start gap-2 bg-surface group-data-horizontal/tabs:h-auto">
              <TabsTrigger value="work" className={tabTrigger}>
                <Briefcase aria-hidden /> Work Details
              </TabsTrigger>
              <TabsTrigger value="attendance" className={tabTrigger}>
                <Clock aria-hidden /> Attendance
              </TabsTrigger>
              <TabsTrigger value="documents" className={tabTrigger}>
                <FileText aria-hidden /> Documents
              </TabsTrigger>
            </TabsList>
            

            <TabsContent value="work" className="flex flex-col gap-4">
              <section className="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
                <div className="mb-4">
                  <SectionTitle icon={Briefcase}>Work Information</SectionTitle>
                </div>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Detail icon={Building2} label="Department">
                    <RefValue name="department" raw={user.department} />
                  </Detail>
                  <Detail icon={User} label="Manager" value="Not Assigned" />
                  <Detail icon={IdCard} label="Designation">
                    <RefValue name="designation" raw={user.designation} />
                  </Detail>
                  <Detail icon={MapPin} label="Location">
                    <RefValue name="workLocation" raw={user.workLocation} />
                  </Detail>
                  <Detail icon={CalendarDays} label="Joining Date" value={user.joinedDate ? formatDate(user.joinedDate) : undefined} />
                  <Detail icon={Briefcase} label="Employment Type">
                    <RefValue name="jobType" raw={user.jobType} />
                  </Detail>
                  <Detail icon={Star} label="Experience" value={undefined} />
                  <Detail icon={Network} label="Reporting To" value={undefined} />
                </dl>
              </section>

              <section className="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
                <div className="mb-4">
                  <SectionTitle icon={Lock}>Account Information</SectionTitle>
                </div>
                <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Detail icon={Mail} label="Email Verification">
                    <Verified />
                  </Detail>
                  <Detail icon={Phone} label="Phone Verification">
                    <Verified />
                  </Detail>
                  <Detail icon={Clock} label="Last Login" value={undefined} />
                  {/*
                    Not `Verified`: that badge is green with a tick whatever it
                    is given, so a switched-off account was announced as a
                    green, ticked "Inactive" — on the one row whose whole job is
                    to say which of the two it is.
                  */}
                  <Detail icon={BadgeCheck} label="Account Status">
                    <Badge
                      variant="secondary"
                      className={cn("gap-1", active ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300" : "bg-well text-ink-2")}
                    >
                      {active ? <CheckCircle2 className="size-3" aria-hidden /> : <CircleSlash className="size-3" aria-hidden />}
                      {active ? "Active" : "Inactive"}
                    </Badge>
                  </Detail>
                </dl>
              </section>
            </TabsContent>

            <TabsContent value="attendance">
              <section className="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
                <AttendanceTab />
              </section>
            </TabsContent>

            <TabsContent value="documents">
              <section className="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
                <div className="mb-4">
                  <SectionTitle icon={FileText}>Documents</SectionTitle>
                </div>
                <ul className="flex flex-col gap-3">
                  {documents.map((name) => (
                    <li key={name} className="flex items-center gap-3 text-[13px]">
                      <IconChip icon={FileText} />
                      <span className="font-medium text-ink">{name}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-muted">Sample documents (demo)</p>
              </section>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </Page>
  );
}
