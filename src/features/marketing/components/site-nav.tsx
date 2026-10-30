"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

import { ThemeToggle } from "@/features/theme/theme-toggle";
import { BrandMark } from "@/ui/brand-mark";

const links = [
  { label: "Features", href: "#features" },
  { label: "Modules", href: "#modules" },
  { label: "Roles", href: "#roles" },
];

export function SiteNav() {
  const [open, setOpen] = useState(false);

  /*
   * The bar takes the PAGE's base colour at 85%, not `canvas`: the backdrop in
   * marketing-page.tsx is white / deep navy, and canvas is neutral in dark
   * mode, which left this bar looking grey against the navy behind it.
   */
  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur dark:bg-[#0a1324]/85">
      <nav aria-label="Main" className="mx-auto flex h-18 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Windzard home" className="shrink-0">
          <BrandMark variant="wordmark" alt="Windzard" width={104} height={54} priority className="h-auto w-26" />
        </Link>

        <ul className="hidden items-center gap-1 rounded-full bg-surface p-1 text-[13px] font-medium ring-1 ring-line md:flex">
          {links.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="block rounded-full px-4 py-1.5 text-ink-2 hover:bg-well hover:text-ink">
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        {/*
          Sign in, Login and the theme toggle.

          Both links go to /login: the prominent one replaced "Open dashboard",
          which promised a dashboard and delivered a login form (the proxy sends
          a visitor who is not signed in from /dashboard to /login).

          The toggle is the app's own ThemeToggle. It works here because
          ThemeProvider is mounted in the ROOT layout, not the (app) one, so the
          landing page is inside it — `useTheme` throws when it is not.
        */}
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <ThemeToggle className="size-10 rounded-full border-0 bg-surface ring-1 ring-line hover:ring-brand-100" />
          <Link href="/register" prefetch={false} className="rounded-full px-4 py-2 text-[13px] font-medium text-ink-2 hover:text-ink hover:bg-well">
            Register
          </Link>
          <Link
            href="/login"
            prefetch={false}
            className="flex items-center gap-2 rounded-full bg-brand py-2 pl-4 pr-2 text-[13px] font-semibold text-white shadow-[0_8px_18px_-8px_var(--color-brand)] hover:bg-brand-600"
          >
            Login
            <span className="flex size-6 items-center justify-center rounded-full bg-white/20">
              <ArrowRight size={13} />
            </span>
          </Link>
        </div>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="ml-auto flex size-10 items-center justify-center rounded-full bg-surface ring-1 ring-line md:hidden"
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-line bg-canvas px-4 pb-4 md:hidden">
          <ul className="flex flex-col py-2 text-sm font-medium">
            {links.map((link) => (
              <li key={link.href}>
                <a href={link.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2.5 text-ink-2 hover:bg-well">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          {/*
            The same two destinations the bar offers above md: Register and
            Login. Both of these pointed at /login — one of them labelled
            "Sign in" — so a phone visitor had two buttons that did the same
            thing and no way at all to reach /register.
          */}
          <div className="grid grid-cols-2 gap-2">
            <Link href="/register" prefetch={false} className="rounded-full bg-surface py-2.5 text-center text-[13px] font-medium ring-1 ring-line">
              Register
            </Link>
            <Link href="/login" prefetch={false} className="rounded-full bg-brand py-2.5 text-center text-[13px] font-semibold text-white">
              Login
            </Link>
          </div>
          {/* the toggle is in the panel on a phone, where the nav row has no space for it */}
          <div className="mt-2 flex items-center justify-between rounded-xl bg-surface px-3 py-2 ring-1 ring-line">
            <span className="text-[13px] font-medium text-ink-2">Theme</span>
            <ThemeToggle className="size-9 rounded-full border-0 bg-canvas ring-1 ring-line" />
          </div>
        </div>
      )}
    </header>
  );
}
