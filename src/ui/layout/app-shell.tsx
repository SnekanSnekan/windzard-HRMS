"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu, PanelLeft, Plus, Search, Settings, User, X } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/features/theme/theme-toggle";
import { fullName } from "@/features/dashboard/lib/metrics";
import { roleLabel } from "@/features/profile/profile-page";
import { useApplyProfileOverrides } from "@/features/profile/profile-store";
import { useLogout } from "@/features/session/use-logout";
import { useSessionUser } from "@/queries/dashboard";
import { useUIStore } from "@/stores/ui-store";
import { Avatar } from "@/ui/avatar";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { useDismissOnOutside } from "@/ui/use-dismiss";
import { iconPressOpensPage } from "@/features/notifications/seen-store";
import { useMarkSectionSeen, useMarkSeenOnOpen, useNavBadges } from "@/features/notifications/use-nav-badges";
import { accountLinks, adminNavigation, employeeNavigation, utilityNavigation, type NavGroup } from "./navigation";

const isAccountPath = (pathname: string) => pathname === "/settings" || pathname === "/profile";

/**
 * Signing out asks first, from the rail icon and from the account menu alike.
 *
 * It is a Dialog rather than the Popover-based Confirm because one of the two
 * triggers lives inside a dropdown menu, which closes (and unmounts a popover
 * anchored to it) the moment the item is chosen.
 *
 * Cancel leaves the session untouched. Only a logout the server confirmed
 * navigates away; a failure keeps the dialog open with the error. Attendance
 * is never touched either way.
 */
function useLogoutConfirm() {
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const confirm = async () => {
    setPending(true);
    setError(undefined);
    try {
      await logout();
      setOpen(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not log out. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const ask = () => {
    setError(undefined);
    setOpen(true);
  };

  const dialog = (
    <Dialog
      open={open}
      onOpenChange={(next) => !pending && setOpen(next)}
      title="Log out?"
      description="You will need to sign in again to get back in."
      footer={
        <>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="primary" loading={pending} onClick={confirm}>
            Log out
          </Button>
        </>
      }
    >
      <p className="text-[13px] text-ink-2">Your attendance for today is not affected.</p>
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-brand">
          {error}
        </p>
      )}
    </Dialog>
  );

  return { ask, dialog };
}


const isNavActive = (href: string, pathname: string) =>
  pathname === href ||
  (href !== "/" && pathname.startsWith(`${href}/`));

const isGroupActive = (group: NavGroup, pathname: string) =>
  group.links.some((link) => isNavActive(link.href, pathname));

/**
 * Unread/pending count on a section icon.
 *
 * Positioned on the icon rather than beside the label, because the rail is
 * icon-only — the count is the only hint there is at that width. Capped at
 * "9+" so a long queue cannot widen the dot and shift the rail.
 *
 * `aria-hidden` on the number with the real meaning in the button's
 * `aria-label` (see below): a screen reader should hear "Users, 3 waiting",
 * not "Users" followed by a stray "3".
 */
function NavBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-4 text-white ring-2 ring-canvas"
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/** What a badge means, spoken. Admin counts are a queue; employee counts are news. */
const badgeLabel = (count: number, isAdmin: boolean) =>
  count <= 0 ? "" : isAdmin ? `, ${count} waiting` : `, ${count} new`;

/* ---------- icon rail (reference: round icon buttons, active = filled brand) ---------- */

function IconRail({ groups, onLogout, badges, isAdmin }: { groups: NavGroup[]; onLogout: () => void; badges: Record<string, number>; isAdmin: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPanelOpen = useUIStore((state) => state.isPanelOpen);
  const activeGroup = useUIStore((state) => state.activeGroup);
  const toggleGroup = useUIStore((state) => state.toggleGroup);
  const togglePanel = useUIStore((state) => state.togglePanel);
  const markSeenOnOpen = useMarkSeenOnOpen();

  return (
    <div className="flex h-full w-20 shrink-0 flex-col items-center gap-3 py-4">
      <Link
        href="/dashboard"
        aria-label="Windzard home"
        className="mb-6 flex size-11 shrink-0 items-center justify-center rounded-full bg-surface shadow-sm ring-1 ring-line"
      >
        <Image src="/brand/windzard-mark.webp" alt="" width={28} height={22} priority className="h-auto w-7" />
      </Link>

      {/*
        `min-h-0` with `overflow-y-auto`: a flex child will not shrink below its
        content without it, so the rail simply grew past the viewport and took
        Settings and Logout off the bottom of the screen with no way to reach
        them. An admin has eight group icons; the column needs ~700px before
        those two, which a laptop viewport does not have once browser chrome is
        counted, and a phone never does.
      */}
      <nav aria-label="Sections" className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto">
        {groups.map((group) => {
          const Icon = group.icon;
          const isCurrent = isGroupActive(group, pathname);
          const isOpen = isPanelOpen && activeGroup === group.id;
          const single = group.links.length === 1;
          const count = badges[group.id] ?? 0;

          return (
            <button
              key={group.id}
              type="button"
              title={count > 0 ? `${group.label}${badgeLabel(count, isAdmin)}` : group.label}
              aria-label={`${group.label}${badgeLabel(count, isAdmin)}`}
              aria-current={isCurrent ? "page" : undefined}
              aria-expanded={single ? undefined : isOpen}
              onClick={() => {
                /*
                 * Only opening a PAGE clears the badge.
                 *
                 * A group with several links does not navigate on an icon
                 * press — it just opens the flyout panel — and a glance at the
                 * menu must not silence work that is still waiting. The links
                 * inside the panel mark their own group when followed, and
                 * useMarkSectionSeen is the backstop for arriving any other
                 * way (typed URL, bookmark, back/forward).
                 */
                if (iconPressOpensPage(group)) {
                  // marked before navigating, so the count goes the instant it is pressed
                  markSeenOnOpen(group.id);
                  router.push(group.links[0].href);
                } else {
                  toggleGroup(group.id);
                }
              }}
              className={`relative flex size-11 items-center justify-center rounded-full transition-colors ${
                isCurrent
                  ? "bg-brand text-white shadow-[0_8px_18px_-8px_var(--color-brand)]"
                  : isOpen
                    ? "bg-surface text-brand ring-1 ring-brand-100"
                    : "text-ink-2 hover:bg-surface hover:text-brand"
              }`}
            >
              <Icon size={18} strokeWidth={1.7} />
              <NavBadge count={count} />
            </button>
          );
        })}
      </nav>

      {utilityNavigation.map((link) => {
        const Icon = link.icon;
        const active = isAccountPath(pathname);
        return (
          <Link
            key={link.href}
            href={link.href}
            title={link.label}
            aria-label={link.label}
            aria-current={active ? "page" : undefined}
            className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors ${
              active ? "bg-brand text-white shadow-[0_8px_18px_-8px_var(--color-brand)]" : "text-ink-2 ring-1 ring-line hover:text-brand"
            }`}
          >
            <Icon size={18} strokeWidth={1.7} />
          </Link>
        );
      })}
      <button
        type="button"
        onClick={togglePanel}
        title="Toggle navigation panel"
        aria-label="Toggle navigation panel"
        aria-pressed={isPanelOpen}
        className="hidden size-11 shrink-0 items-center justify-center rounded-full text-ink-2 ring-1 ring-line hover:text-brand md:flex"
      >
        <PanelLeft size={18} strokeWidth={1.7} />
      </button>
      <button
        type="button"
        onClick={onLogout}
        title="Logout"
        aria-label="Logout"
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 ring-1 ring-line hover:text-brand"
      >
        <LogOut size={18} strokeWidth={1.7} />
      </button>
    </div>
  );
}

/* ---------- navigation panel (reference: tree with guide lines) ---------- */

function NavPanel({ groups, onNavigate }: { groups: NavGroup[]; onNavigate: () => void }) {
  const pathname = usePathname();
  const activeGroup = useUIStore((state) => state.activeGroup);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  /* the panel can be reached without pressing a rail icon — from the phone
     menu button — so a link here clears its own section's badge too */
  const markSeenOnOpen = useMarkSeenOnOpen();

  return (
    <div className="flex h-full w-56 shrink-0 flex-col bg-canvas pb-6 pr-3">
      {/* same height as the top bar, so the logo and the search row line up */}
      <Link href="/dashboard" onClick={onNavigate} className="flex h-14 items-center pl-2">
        {/* 104×54 at w-26 left barely a pixel inside the shorter bar, so it is
            scaled to sit in it with a little room */}
        <Image src="/brand/windzard-logo.webp" alt="Windzard" width={104} height={54} priority className="h-auto w-22" />
      </Link>

      <nav aria-label="Pages" className="flex flex-1 flex-col gap-0.5 overflow-y-auto text-[13px]">
        {groups.map((group) => {
          if (group.links.length === 1) {
            const link = group.links[0];
            const active = link.href === pathname;
            return (
              <Link
                key={group.id}
                href={link.href}
                onClick={() => {
                  markSeenOnOpen(group.id);
                  onNavigate();
                }}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-2 py-1.5 font-semibold ${active ? "text-brand" : "text-ink hover:text-brand"}`}
              >
                {link.label}
              </Link>
            );
          }

          // Opened from a rail icon: only that group starts expanded. Opened from the
          // menu button (no group): everything starts expanded.
          const isCollapsed = collapsed[group.id] ?? (activeGroup !== null && group.id !== activeGroup);
          return (
            <div key={group.id} className="mt-1">
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() => setCollapsed((state) => ({ ...state, [group.id]: !isCollapsed }))}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 font-semibold hover:text-brand ${
                  group.id === activeGroup ? "text-brand" : "text-ink"
                }`}
              >
                {group.label}
                <ChevronDown size={14} className={`text-muted transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
              </button>
              {!isCollapsed && (
                <ul className="ml-3.5 border-l border-line pl-3">
                  {group.links.map((link) => {
                    const active = link.href === pathname;
                    return (
                      <li key={link.href} className="relative">
                        <span aria-hidden="true" className="absolute -left-3 top-1/2 h-px w-2.5 bg-line" />
                        <Link
                          href={link.href}
                          onClick={() => {
                            markSeenOnOpen(group.id);
                            onNavigate();
                          }}
                          aria-current={active ? "page" : undefined}
                          className={`block rounded-lg px-2 py-1.5 ${active ? "font-medium text-brand" : "text-ink-2 hover:text-brand"}`}
                        >
                          {link.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      <div className="mt-2 border-t border-line pt-2 text-[13px]">
        {utilityNavigation.map((link) => {
          const active = isAccountPath(pathname);
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`block rounded-lg px-2 py-1.5 font-semibold ${active ? "text-brand" : "text-ink hover:text-brand"}`}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- top bar ---------- */

function TopBar({ groups }: { groups: NavGroup[] }) {
  const router = useRouter();
  const { user } = useSessionUser();
  const openMobileNav = useUIStore((state) => state.openMobileNav);
  const { ask: askLogout, dialog: logoutDialog } = useLogoutConfirm();
  const [query, setQuery] = useState("");

  const links = [...groups.flatMap((group) => group.links), ...accountLinks];
  const term = query.trim().toLowerCase();
  const matches = term ? links.filter((link) => link.label.toLowerCase().includes(term)) : [];

  const go = (href: string) => {
    setQuery("");
    router.push(href);
  };

  return (
    /* Stays put while the page scrolls, as the icon rail beside it already did.
       Opaque, or the content would show through it; z-20 keeps it above the
       page but below the rail and the floating nav panel (z-30), so opening the
       panel still covers it. globals.css already clears the legacy
       `overflow-x` on body that would otherwise break sticky. */
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 bg-canvas">
      <button
        type="button"
        onClick={openMobileNav}
        aria-label="Open menu"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface ring-1 ring-line md:hidden"
      >
        <Menu size={18} />
      </button>

      {/* min-w-0 so the search is what narrows on a phone; without it the flex
          row cannot shrink here and squeezes the round buttons on the right
          into ovals instead */}
      <div className="relative w-full min-w-0 max-w-80">
        {/* antdOverride.css forces input width/height/padding with !important,
            so the pill is drawn by the wrapper, not the input. */}
        <div className="flex h-10 items-center gap-2 rounded-full bg-surface pl-4 pr-2 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand-100">
          <Search size={16} className="shrink-0 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && matches[0]) go(matches[0].href);
              if (event.key === "Escape") setQuery("");
            }}
            placeholder='Try searching "tasks"'
            aria-label="Jump to a page"
            className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-ink outline-none placeholder:text-subtle"
          />
        </div>
        {matches.length > 0 && (
          <ul className="absolute inset-x-0 top-12 z-30 overflow-hidden rounded-2xl bg-surface p-1 text-[13px] shadow-lg ring-1 ring-line">
            {matches.slice(0, 6).map((link) => (
              <li key={link.href}>
                <button
                  type="button"
                  onClick={() => go(link.href)}
                  className="w-full rounded-xl px-3 py-2 text-left text-ink-2 hover:bg-well hover:text-ink"
                >
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <ThemeToggle className="size-10 rounded-full border-0 bg-surface ring-1 ring-line hover:ring-brand-100" />
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Account menu"
            className="flex size-10 items-center justify-center rounded-full bg-surface ring-1 ring-line hover:ring-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Avatar person={user} size="sm" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-64 max-w-[calc(100vw-2rem)] rounded-2xl p-1.5">
            <div className="flex items-center gap-3 px-2 py-2">
              <Avatar person={user} size="md" />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-foreground">{fullName(user)}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                <span className="mt-1 inline-block rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                  {roleLabel(user)}
                </span>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/profile" />} className="py-1.5 text-[13px]">
              <User /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href="/settings" />} className="py-1.5 text-[13px]">
              <Settings /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={askLogout} className="py-1.5 text-[13px]">
              <LogOut /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Link
          href="/tasks"
          title="Tasks"
          aria-label="Tasks"
          className="flex size-10 items-center justify-center rounded-full bg-brand text-white shadow-[0_8px_18px_-8px_var(--color-brand)] hover:bg-brand-600"
        >
          <Plus size={18} />
        </Link>
      </div>
      {logoutDialog}
    </header>
  );
}

/* ---------- shell ---------- */

export function AppShell({ children }: { children: ReactNode }) {
  const { isAdmin } = useSessionUser();
  const isPanelOpen = useUIStore((state) => state.isPanelOpen);
  const closePanel = useUIStore((state) => state.closePanel);
  const isMobileNavOpen = useUIStore((state) => state.isMobileNavOpen);
  const closeMobileNav = useUIStore((state) => state.closeMobileNav);
  const { ask: askLogout, dialog: logoutDialog } = useLogoutConfirm();
  useApplyProfileOverrides();
  const groups = isAdmin ? adminNavigation : employeeNavigation;

  /*
   * Tapping the page closes the navigation panel.
   *
   * Below `lg` the dimmed backdrop already did this, but from `lg` up the panel
   * sits in the layout and that backdrop is hidden, so it stayed open until the
   * rail icon was pressed again. The whole rail is inside this ref, so the
   * toggle buttons keep working normally and only a pointer landing on the
   * content closes it — the same gesture that works on a phone.
   */
  const sidebarRef = useRef<HTMLElement | null>(null);
  useDismissOnOutside(sidebarRef, isPanelOpen, closePanel);

  // sidebar intimation counts, and clearing them once the section is opened
  const badges = useNavBadges();
  useMarkSectionSeen(groups);

  return (
    <div className="wz-app min-h-screen bg-canvas text-sm">
      <div className="flex">
        {/* Tablet and desktop: rail always, panel on demand */}
        <aside ref={sidebarRef} className="sticky top-0 z-30 hidden h-screen shrink-0 md:flex">
          <IconRail groups={groups} onLogout={askLogout} badges={badges} isAdmin={isAdmin} />
          {isPanelOpen && (
            <>
              {/* Tablet: the panel floats over the content */}
              <button
                type="button"
                aria-label="Close navigation panel"
                onClick={closePanel}
                className="fixed inset-0 left-20 z-0 bg-ink/20 lg:hidden"
              />
              <div className="relative z-10 shadow-xl lg:shadow-none max-lg:absolute max-lg:left-20 max-lg:top-0 max-lg:h-full">
                <NavPanel groups={groups} onNavigate={closePanel} />
              </div>
            </>
          )}
        </aside>

        {/* Mobile drawer */}
        {isMobileNavOpen && (
          <div className="wz-fade-in fixed inset-0 z-40 md:hidden">
            <button
              type="button"
              aria-label="Close menu"
              onClick={closeMobileNav}
              className="absolute inset-0 bg-ink/30"
            />
            <aside className="wz-slide-in relative flex h-full w-fit bg-canvas shadow-xl">
              <IconRail groups={groups} onLogout={askLogout} badges={badges} isAdmin={isAdmin} />
              <NavPanel groups={groups} onNavigate={closeMobileNav} />
              <button
                type="button"
                onClick={closeMobileNav}
                aria-label="Close menu"
                className="absolute right-3 top-4 flex size-8 items-center justify-center rounded-full bg-surface ring-1 ring-line"
              >
                <X size={16} />
              </button>
            </aside>
          </div>
        )}

        <div className="min-w-0 flex-1 px-4 pb-6 md:pl-1 md:pr-6">
          <TopBar groups={groups} />
          <main>{children}</main>
        </div>
      </div>
      {logoutDialog}
    </div>
  );
}
