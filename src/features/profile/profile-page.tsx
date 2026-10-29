"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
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
import { formatDate } from "@/lib/dates";
import { isDemoActive } from "@/lib/demo";
import { useSessionUser } from "@/queries/dashboard";
import { Avatar } from "@/ui/avatar";
import { Page } from "@/ui/page";
import { userTypeLabel } from "@/features/users/user-type";
import { AttendanceTab } from "./attendance-tab";
import { ProfileForm } from "./profile-form";

export const roleLabel = (user: { userType?: string; role?: string }) =>
  user.userType === "employer" ? "Admin" : user.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "Employee";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** Work and account details are display-only demo data: the session user carries no such fields. */
const workDetails = {
  employer: { department: "Engineering", designation: "System Administrator", location: "Chennai", employmentType: "Full Time" },
  employee: { department: "Recruitment", designation: "Recruiter", location: "Chennai", employmentType: "Full Time" },
};

const leaveBalance = [
  { type: "Casual Leave", total: 12, used: 3 },
  { type: "Sick Leave", total: 8, used: 1 },
  { type: "Earned Leave", total: 15, used: 5 },
];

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

function Verified({ label = "Verified" }: { label?: string }) {
  return (
    <Badge variant="secondary" className="gap-1 bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
      <CheckCircle2 className="size-3" aria-hidden /> {label}
    </Badge>
  );
}

const tabTrigger =
  "h-9 flex-none gap-2 rounded-lg px-4 text-[13px] data-active:bg-brand data-active:text-white  data-active:shadow-none dark:data-active:bg-brand dark:data-active:text-white";

export function ProfilePage() {
  const { user } = useSessionUser();
  const [editing, setEditing] = useState(false);
  const extra = user as typeof user & { department?: { name?: string } | string; designation?: { name?: string } | string };
  const nameOf = (value?: { name?: string } | string) => (typeof value === "string" ? value : value?.name);
  const work = workDetails[user.userType === "employer" ? "employer" : "employee"];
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
              {!editing && (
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
              Two across on a phone, four from `sm` up. Forced into four equal
              columns a 360px screen gives each trigger ~84px, and one needs
              ~134px — px-4 either side, a 16px icon, the gap, then a label as
              long as "Work Details". The labels were being clipped.
            */}
            <TabsList className="grid grid-cols-2 gap-2 bg-surface sm:grid-cols-4">
              <TabsTrigger value="work" className={tabTrigger}>
                <Briefcase aria-hidden /> Work Details
              </TabsTrigger>
              <TabsTrigger value="leave" className={tabTrigger}>
                <CalendarDays aria-hidden /> Leave Balance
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
                  <Detail icon={Building2} label="Department" value={nameOf(extra.department) ?? work.department} />
                  <Detail icon={User} label="Manager" value="Not Assigned" />
                  <Detail icon={IdCard} label="Designation" value={nameOf(extra.designation) ?? work.designation} />
                  <Detail icon={MapPin} label="Location" value={work.location} />
                  <Detail icon={CalendarDays} label="Joining Date" value={user.joinedDate ? formatDate(user.joinedDate) : undefined} />
                  <Detail icon={Briefcase} label="Employment Type" value={work.employmentType} />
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
                  <Detail icon={BadgeCheck} label="Account Status">
                    <Verified label={active ? "Active" : "Inactive"} />
                  </Detail>
                </dl>
              </section>
            </TabsContent>

            <TabsContent value="leave">
              <section className="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
                <div className="mb-4">
                  <SectionTitle icon={CalendarDays}>Leave Balance</SectionTitle>
                </div>
                <ul className="flex flex-col gap-4">
                  {leaveBalance.map((leave) => (
                    <li key={leave.type}>
                      <div className="mb-1.5 flex items-center justify-between text-[13px]">
                        <span className="font-medium text-ink">{leave.type}</span>
                        <span className="text-muted">
                          {leave.total - leave.used} of {leave.total} left
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-well" role="img" aria-label={`${leave.used} of ${leave.total} days used`}>
                        <div className="h-full rounded-full bg-brand" style={{ width: `${(leave.used / leave.total) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-muted">Sample balances (demo)</p>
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
