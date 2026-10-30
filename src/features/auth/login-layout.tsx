import { CalendarCheck, FileText, Users } from "lucide-react";
import type { ReactNode } from "react";

import { ThemeToggle } from "@/features/theme/theme-toggle";
import { BrandMark } from "@/ui/brand-mark";

const highlights = [
  { icon: Users, title: "Manage Employees", text: "Keep your team organized" },
  { icon: CalendarCheck, title: "Track Attendance", text: "Monitor work hours & leaves" },
  { icon: FileText, title: "Streamline Processes", text: "Simple. Fast. Secure." },
];

/** Split-screen shell for the login page only; register and forgot-password keep AuthLayout. */
export function LoginLayout({
  children,
  greeting = "Welcome Back!",
  intro = "Sign in to access your dashboard and manage your work efficiently.",
}: {
  children: ReactNode;
  greeting?: string;
  intro?: string;
}) {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-white dark:bg-[#0a1324]">
      {/* background lighting and watermark: decorative only */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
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

      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_minmax(0,28rem)] lg:gap-16 lg:py-16">
        <section className="flex flex-col gap-6 lg:gap-8">
          <div className="flex items-center gap-3 self-start">
            <BrandMark variant="mark" fallback="none" width={64} height={52} priority className="h-12 w-auto sm:h-14" />
            <div className="leading-none">
              <p className="text-3xl font-extrabold tracking-tight text-[#1b2a41] sm:text-4xl dark:text-white">
                Wind<span className="text-brand">zard</span>
              </p>
              <p className="mt-1.5 text-[11px] text-muted">People &nbsp;·&nbsp; Process &nbsp;·&nbsp; Progress</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-base text-ink-2">{greeting}</p>
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl lg:text-[2.6rem]">
              Your People.
              <br />
              Our <span className="text-brand">Priority.</span>
            </h1>
            <p className="mt-2 max-w-sm text-[15px] text-ink-2">{intro}</p>
          </div>

          <ul className="hidden flex-col gap-5 sm:flex">
            {highlights.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand dark:bg-[#1a2740]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">{title}</p>
                  <p className="text-[13px] text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="w-full">{children}</div>
      </div>

      <footer className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 pb-6 text-xs text-muted sm:px-8">
        <p>© {new Date().getFullYear()} Windzard. All rights reserved.</p>
        <p>v1.0.0</p>
      </footer>
    </main>
  );
}
