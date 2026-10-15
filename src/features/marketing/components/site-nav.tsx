"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

const links = [
  { label: "Features", href: "#features" },
  { label: "Modules", href: "#modules" },
  { label: "Roles", href: "#roles" },
];

export function SiteNav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-canvas/85 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex h-18 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Windzard home" className="shrink-0">
          <Image src="/brand/windzard-logo.webp" alt="Windzard" width={104} height={54} priority className="h-auto w-26" />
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

        <div className="ml-auto hidden items-center gap-2 md:flex">
          <Link href="/login" prefetch={false} className="rounded-full px-4 py-2 text-[13px] font-medium text-ink-2 hover:text-ink">
            Sign in
          </Link>
          <Link
            href="/dashboard"
            prefetch={false}
            className="flex items-center gap-2 rounded-full bg-brand py-2 pl-4 pr-2 text-[13px] font-semibold text-white shadow-[0_8px_18px_-8px_var(--color-brand)] hover:bg-brand-600"
          >
            Open dashboard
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
          <div className="grid grid-cols-2 gap-2">
            <Link href="/login" prefetch={false} className="rounded-full bg-surface py-2.5 text-center text-[13px] font-medium ring-1 ring-line">
              Sign in
            </Link>
            <Link href="/dashboard" prefetch={false} className="rounded-full bg-brand py-2.5 text-center text-[13px] font-semibold text-white">
              Open dashboard
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
