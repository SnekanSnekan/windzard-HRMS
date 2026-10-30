import Image from "next/image";
import Link from "next/link";
import { BrandMark } from "@/ui/brand-mark";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  Check,
  Clock3,
  FileText,
  Megaphone,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { adminNavigation, employeeNavigation } from "@/ui/layout/navigation";
import { LiveClock } from "./components/live-clock";
import { SiteNav } from "./components/site-nav";

/* Facts taken from the app itself: AttendanceRegister.js punch buttons, the task
   status list in TaskCountForEmps, the two sidebar menus, and the four PDF templates. */
const highlights = [
  { label: "Punch actions", value: "6", sub: "Office In → Office Out" },
  { label: "Candidate statuses", value: "50+", sub: "first call to joined", highlight: true },
  { label: "Role views", value: "2", sub: "admin · employee" },
  { label: "HR documents", value: "4", sub: "payslip & letters" },
];

const punchSteps = ["Office In", "Lunch In", "Lunch Out", "Break In", "Break Out", "Office Out"];

const pipeline = [
  { name: "Arun K.", initials: "AK", tint: "bg-[#fde2e3] text-[#a3161b] dark:bg-[#3d2022] dark:text-[#f5a9ab]", status: "Interview Scheduled", count: 46 },
  { name: "Rahul V.", initials: "RV", tint: "bg-[#e7e7ea] text-[#404040]", status: "Joined Organisation", count: 39, active: true },
  { name: "Priya S.", initials: "PS", tint: "bg-[#e6f2e8] text-[#2c6a3a]", status: "2nd Followup", count: 38 },
];

const sources = [
  { label: "Naukri", height: 100 },
  { label: "LinkedIn", height: 72 },
  { label: "Indeed", height: 58 },
  { label: "Referral", height: 44 },
  { label: "Walk-in", height: 30 },
];

const documents = ["Payslip", "Offer letter", "Relieving letter", "Internship letter"];

function SectionHeading({ eyebrow, title, muted, body }: { eyebrow: string; title: string; muted: string; body: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="mx-auto w-fit rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand">{eyebrow}</p>
      <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
        {title} <span className="text-subtle">{muted}</span>
      </h2>
      <p className="mt-4 text-[15px] leading-relaxed text-ink-2">{body}</p>
    </div>
  );
}

export function MarketingPage() {
  return (
    <div className="wz-app relative min-h-screen bg-white text-sm dark:bg-[#0a1324]">
      {/*
        The login page's backdrop, so the two screens read as one product:
        a near-white (or deep navy) base, two soft radial washes at the top,
        and the brand mark turned and faded behind it. Carried verbatim from
        `src/features/auth/login-layout.tsx`, which is where it was designed —
        change it there first if it changes.

        It departs from the `canvas` token on purpose, as the login page
        already does: canvas is a neutral #121214 in dark mode while this is
        navy, and a neutral base is what made the two screens look unrelated.

        `overflow-hidden` sits on THIS wrapper rather than the page root, which
        is the one difference from login. The root cannot have it: `overflow`
        other than visible makes an element a scroll container, and that would
        stop the sticky SiteNav sticking to the viewport.
      */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(60rem_40rem_at_10%_0%,rgba(148,163,184,0.12),transparent),radial-gradient(40rem_30rem_at_90%_10%,rgba(239,68,68,0.07),transparent)] dark:bg-[radial-gradient(60rem_40rem_at_10%_0%,rgba(30,58,110,0.35),transparent),radial-gradient(40rem_30rem_at_90%_5%,rgba(239,68,68,0.12),transparent)]" />
        <div className="absolute -bottom-40 -left-20 hidden size-[30rem] rounded-full bg-transparent lg:block dark:bg-amber-500/10 dark:blur-3xl" />
        <BrandMark
          variant="mark"
          fallback="none"
          width={600}
          height={480}
          priority
          className="absolute -right-32 -top-24 h-auto w-[min(90vw,720px)] rotate-[18deg] opacity-[0.1] dark:opacity-[0.16]"
        />
      </div>

      <SiteNav />

      <main className="relative z-10">
        {/* ---------- hero ---------- */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
          <div className="mx-auto max-w-3xl text-center">
            <p className="mx-auto flex w-fit items-center gap-2 rounded-full bg-surface py-1 pl-1 pr-3 text-xs font-medium ring-1 ring-line">
              <span className="rounded-full bg-brand px-2 py-0.5 font-semibold text-white">HRMS</span>
              Built for recruitment teams
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Your people and your hiring pipeline. <span className="text-subtle">One calm workspace.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">
              Windzard HRMS brings attendance, recruitment tasks, leave, payslips and HR letters into a single
              dashboard, so admins and recruiters see the whole day at a glance.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {/* both go to /login — see the note in site-nav.tsx */}
              <Link
                href="/login"
                prefetch={false}
                className="flex items-center gap-2 rounded-full bg-brand py-2.5 pl-5 pr-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_var(--color-brand)] hover:bg-brand-600"
              >
                Login
                <span className="flex size-7 items-center justify-center rounded-full bg-white/20">
                  <ArrowRight size={14} />
                </span>
              </Link>
              <Link href="/register" prefetch={false} className="rounded-full bg-surface px-5 py-3 text-sm font-medium ring-1 ring-line hover:ring-brand">
                register for free
              </Link>
            </div>
          </div>

          {/* product preview in the dashboard's canvas frame */}
          <div className="relative mx-auto mt-14 max-w-6xl">
            <div className="rounded-[2rem] bg-surface p-2 shadow-[0_40px_80px_-40px_rgb(28_28_32/0.35)] ring-1 ring-line sm:p-3">
              <Image
                src="/brand/dashboard-preview.webp"
                alt="The Windzard HRMS dashboard: task totals, attendance clock, recruiter leaderboard and client charts"
                width={2880}
                height={1800}
                priority
                sizes="(min-width: 1152px) 1152px, 100vw"
                className="h-auto w-full rounded-3xl"
              />
            </div>

            {/* floating cards, same anatomy as the dashboard tiles */}
            <div className="absolute -left-4 top-1/3 hidden w-52 rounded-2xl bg-inverse p-4 text-white shadow-2xl lg:block">
              <p className="flex items-center justify-between text-xs text-white/60">
                Attendance <Clock3 size={14} />
              </p>
              <LiveClock className="mt-2 block text-xl font-semibold" />
              <p className="mt-2 flex items-center justify-between text-[13px] font-semibold">
                Lunch Out
                <span className="flex size-7 items-center justify-center rounded-lg bg-white text-neutral-900">
                  <ArrowRight size={14} />
                </span>
              </p>
            </div>
            <div className="absolute -right-4 bottom-12 hidden w-44 flex-col items-center gap-2 rounded-2xl bg-surface p-4 text-center shadow-2xl ring-2 ring-brand lg:flex">
              <p className="text-xs font-medium text-ink-2">Present today</p>
              <p className="rounded-full bg-brand px-3 py-0.5 text-sm font-semibold text-white">41</p>
              <p className="text-[11px] text-ink-2">85% of the team</p>
            </div>
          </div>
        </section>

        {/* ---------- highlights (KPI tile style) ---------- */}
        <section aria-label="Highlights" className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {highlights.map((item) => (
              <li
                key={item.label}
                className={`flex flex-col items-center gap-2 rounded-2xl bg-surface px-3 py-5 text-center ${
                  item.highlight ? "ring-2 ring-brand" : "ring-1 ring-line"
                }`}
              >
                <p className="text-xs font-medium text-ink-2">{item.label}</p>
                <p
                  className={`rounded-full px-3 py-0.5 text-lg font-semibold ${
                    item.highlight ? "bg-brand text-white" : "bg-well text-ink"
                  }`}
                >
                  {item.value}
                </p>
                <p className="text-[11px] text-muted">{item.sub}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- features (bento) ---------- */}
        <section id="features" className="scroll-mt-20 bg-surface py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHeading
              eyebrow="Features"
              title="Everything HR runs on,"
              muted="laid out like your day."
              body="The same cards you see on the dashboard: clock in, move candidates forward, check where they came from and send the paperwork."
            />

            <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-6">
              {/* attendance: dark card */}
              <article className="flex flex-col justify-between gap-8 rounded-3xl bg-inverse p-6 text-white md:col-span-2">
                <div>
                  <p className="flex items-center justify-between text-xs text-white/60">
                    Attendance <Clock3 size={15} />
                  </p>
                  <LiveClock className="mt-3 block text-4xl font-semibold" />
                </div>
                <ul className="grid grid-cols-2 gap-1.5 text-xs font-medium">
                  {punchSteps.map((step, index) => (
                    <li
                      key={step}
                      className={`rounded-lg px-2.5 py-1.5 ${
                        index === 0 ? "bg-white/20" : index === punchSteps.length - 1 ? "bg-brand" : "bg-white/10"
                      }`}
                    >
                      {step}
                    </li>
                  ))}
                </ul>
                <div>
                  <h3 className="text-lg font-semibold">Punch in from the dashboard</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-white/70">
                    Office in, lunch, breaks and office out are stamped with the time, and working hours are worked out
                    for you.
                  </p>
                </div>
              </article>

              {/* pipeline: white card with leaderboard rows */}
              <article className="flex flex-col justify-between gap-8 rounded-3xl bg-canvas p-6 ring-1 ring-line md:col-span-4">
                <div className="flex flex-col gap-2">
                  {pipeline.map((row) => (
                    <div
                      key={row.name}
                      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] ring-1 ${
                        row.active ? "bg-linear-to-r from-brand-50 to-surface ring-brand-100" : "bg-surface ring-line"
                      }`}
                    >
                      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${row.tint}`}>
                        {row.initials}
                      </span>
                      <span className="w-20 shrink-0 font-medium">{row.name}</span>
                      <span className="min-w-0 flex-1 truncate">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs ${
                            row.active ? "bg-brand font-semibold text-white" : "bg-well text-ink-2"
                          }`}
                        >
                          {row.status}
                        </span>
                      </span>
                      <span className="rounded-full bg-inverse px-2 py-0.5 text-xs font-semibold text-white">{row.count}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="max-w-md">
                    <h3 className="text-lg font-semibold">A recruitment pipeline, not a spreadsheet</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
                      Every candidate is a task. Assign it to a recruiter, move it through 50+ statuses from first call to
                      Joined Organisation, and bulk-reassign when priorities change.
                    </p>
                  </div>
                  <Link href="/dashboard" prefetch={false} className="flex items-center gap-1 text-[13px] font-semibold text-brand hover:text-brand-600">
                    See the leaderboard <ArrowUpRight size={15} />
                  </Link>
                </div>
              </article>

              {/* sources: well card with hatch bars */}
              <article className="flex flex-col justify-between gap-6 rounded-3xl bg-well p-6 md:col-span-3">
                <ul className="flex h-40 items-end gap-2" aria-label="Example: candidates by source">
                  {sources.map((source, index) => (
                    <li key={source.label} className="flex h-full flex-1 flex-col justify-end">
                      <div
                        style={{ height: `${source.height}%` }}
                        className={`flex flex-col items-center rounded-xl pt-2 ${index === 0 ? "bg-surface" : "bg-hatch ring-1 ring-line"}`}
                      >
                        <span className="flex size-6 items-center justify-center rounded-full bg-brand-50 text-[10px] font-bold uppercase text-brand">
                          {source.label.slice(0, 2)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                <div>
                  <h3 className="text-lg font-semibold">Know where candidates come from</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
                    Sources, clients and recruiters are counted for the month or all time, with one toggle.
                  </p>
                </div>
              </article>

              {/* payroll & letters: red summary panel */}
              <article className="flex flex-col overflow-hidden rounded-3xl bg-well md:col-span-3 sm:flex-row">
                <div className="flex shrink-0 flex-col justify-end gap-3 bg-brand p-6 text-white sm:w-44 sm:rounded-tr-[28px]">
                  <FileText size={22} />
                  <p className="text-[11px] text-white/75">Generated as</p>
                  <p className="text-2xl font-semibold leading-none">PDF</p>
                  <p className="text-[11px] text-white/75">ready to print or send</p>
                </div>
                <div className="flex flex-1 flex-col justify-between gap-6 p-6">
                  <ul className="flex flex-col gap-1.5">
                    {documents.map((doc) => (
                      <li key={doc} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-[13px]">
                        <Check size={14} className="text-brand" />
                        {doc}
                      </li>
                    ))}
                  </ul>
                  <div>
                    <h3 className="text-lg font-semibold">Payroll and HR letters</h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
                      Payslips, offer, relieving and internship letters come out of the same records you already keep.
                    </p>
                  </div>
                </div>
              </article>

              {/* small cards */}
              {[
                {
                  icon: <CalendarCheck size={16} />,
                  title: "Leave and payslip requests",
                  body: "Employees raise requests; admins approve them with remarks and the status stays visible to both.",
                },
                {
                  icon: <Megaphone size={16} />,
                  title: "Openings and notices",
                  body: "Share job openings with attachments, and target them by department or client.",
                },
                {
                  icon: <CalendarDays size={16} />,
                  title: "Events and holidays",
                  body: "Upcoming events and the holiday list sit right next to the work, not in a separate tool.",
                },
              ].map((card) => (
                <article key={card.title} className="rounded-3xl bg-surface p-6 ring-1 ring-line md:col-span-2">
                  <span className="flex size-9 items-center justify-center rounded-full bg-brand-50 text-brand">{card.icon}</span>
                  <h3 className="mt-5 text-base font-semibold">{card.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{card.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- modules (from the sidebar registry) ---------- */}
        <section id="modules" className="scroll-mt-20 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHeading
              eyebrow="Modules"
              title="One sidebar,"
              muted="every HR task."
              body="Each group below is a section of the app's navigation. Open it from the icon rail and the pages are one click away."
            />

            <ul className="mt-14 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {adminNavigation
                .filter((group) => group.links.length > 1)
                .map((group) => {
                  const Icon = group.icon;
                  return (
                    <li key={group.id} className="rounded-3xl bg-surface p-5 ring-1 ring-line">
                      <p className="flex items-center gap-3 text-[15px] font-semibold">
                        <span className="flex size-10 items-center justify-center rounded-full bg-brand text-white shadow-[0_8px_18px_-8px_var(--color-brand)]">
                          <Icon size={18} strokeWidth={1.8} />
                        </span>
                        {group.label}
                      </p>
                      <ul className="mt-4 flex flex-wrap gap-1.5">
                        {group.links.map((link) => (
                          <li key={link.href} className="rounded-full bg-well px-3 py-1 text-xs text-ink-2">
                            {link.label}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
            </ul>
          </div>
        </section>

        {/* ---------- roles ---------- */}
        <section id="roles" className="scroll-mt-20 bg-surface py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionHeading
              eyebrow="Roles"
              title="Admins run the company."
              muted="Employees run their day."
              body="Two menus, chosen by the account type. Each person only sees what their role needs."
            />

            <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-2">
              {[
                {
                  icon: <ShieldCheck size={18} />,
                  title: "Admin",
                  body: "Users, attendance for everyone, the full task pipeline, clients, master data, payroll and letters.",
                  links: adminNavigation.flatMap((group) => group.links).slice(1),
                  dark: true,
                },
                {
                  icon: <UserRound size={18} />,
                  title: "Employee",
                  body: "Their own tasks and punch clock, plus leave and payslip requests.",
                  links: employeeNavigation.flatMap((group) => group.links).slice(1),
                  dark: false,
                },
              ].map((role) => (
                <article
                  key={role.title}
                  className={`flex flex-col gap-6 rounded-3xl p-6 sm:p-8 ${role.dark ? "bg-inverse text-white" : "bg-canvas ring-1 ring-line"}`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex size-10 items-center justify-center rounded-full ${role.dark ? "bg-brand text-white" : "bg-brand-50 text-brand"}`}
                    >
                      {role.icon}
                    </span>
                    <h3 className="text-xl font-semibold">{role.title}</h3>
                  </div>
                  <p className={`text-[13px] leading-relaxed ${role.dark ? "text-white/70" : "text-ink-2"}`}>{role.body}</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {role.links.map((link) => (
                      <li
                        key={link.href}
                        className={`rounded-full px-3 py-1 text-xs ${role.dark ? "bg-white/10 text-white/85" : "bg-surface text-ink-2 ring-1 ring-line"}`}
                      >
                        {link.label}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- call to action ---------- */}
        <section className="px-4 py-20 sm:px-6">
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-brand px-6 py-14 text-center text-white sm:px-12">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/3 opacity-20 [background-image:repeating-linear-gradient(135deg,white_0_1.5px,transparent_1.5px_9px)] sm:block" />
            <h2 className="relative text-3xl font-semibold tracking-tight sm:text-4xl">See your workspace in action</h2>
            <p className="relative mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/80">
              Log in and explore it with demo data: punch the clock, switch the timeframe and expand a
              recruiter.
            </p>
            <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/login"
                prefetch={false}
                className="flex items-center gap-2 rounded-full  bg-white py-2.5 pl-5 pr-2.5 text-sm font-semibold text-black hover:text-white hover:bg-brand-50"
              >
                Login
                <span className="flex size-7 items-center justify-center rounded-full bg-inverse text-white">
                  <ArrowRight size={14} />
                </span>
              </Link>
              <Link href="/register" prefetch={false} className="rounded-full px-5 py-3 text-sm font-medium text-white ring-1 ring-white/40 hover:ring-white">
                register
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
          <BrandMark variant="wordmark" alt="Windzard" width={88} height={46} className="h-auto w-22" />
          <p className="text-xs text-muted">© {new Date().getFullYear()} Windzard Technologies Private Limited</p>
          <div className="flex gap-4 text-xs font-medium text-ink-2">
            <Link href="/register" prefetch={false} className="hover:text-brand">
              register
            </Link>
            {/* was "Dashboard" → /dashboard, which only redirected here anyway */}
            <Link href="/login" prefetch={false} className="hover:text-brand">
              Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
