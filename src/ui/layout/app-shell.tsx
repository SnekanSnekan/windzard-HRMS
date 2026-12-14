"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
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
import { AccountSwitcher } from "@/features/accounts/account-switcher";
import { useFollowAccountChange } from "@/features/accounts/use-accounts";
import { ThemeToggle } from "@/features/theme/theme-toggle";
import { fullName } from "@/features/dashboard/lib/metrics";
import { roleLabel } from "@/features/profile/profile-page";
import { useApplyProfileOverrides } from "@/features/profile/profile-store";
import { useLogout } from "@/features/session/use-logout";
import { useSessionUser } from "@/queries/dashboard";
import { cn } from "@/lib/cn";
import { useUIStore } from "@/stores/ui-store";
import { Avatar } from "@/ui/avatar";
import { BrandMark } from "@/ui/brand-mark";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { useDismissOnOutside } from "@/ui/use-dismiss";
import { iconPressOpensPage } from "@/features/notifications/seen-store";
import { useMarkSectionSeen, useMarkSeenOnOpen, useNavBadges } from "@/features/notifications/use-nav-badges";
import { QUEUE_BADGE_GROUPS } from "@/features/notifications/seen-store";
import { usePermissions } from "@/features/rbac/use-permissions";
import { canAny } from "@/lib/rbac/can";
import { RouteGuard } from "@/ui/rbac/route-guard";
import { accountLinks, navigationFor, utilityNavigation, type NavGroup } from "./navigation";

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

/** What a badge means, spoken. An approver's queue is waiting work; everything else is news. */
const badgeLabel = (count: number, groupId: string) =>
  count <= 0 ? "" : QUEUE_BADGE_GROUPS.has(groupId) ? `, ${count} waiting` : `, ${count} new`;

/* ---------- icon rail (reference: round icon buttons, active = filled brand) ---------- */

/**
 * `onNavigate` is given only by the mobile drawer, and only the presses that
 * actually LEAVE the drawer call it: a single-link group icon and Settings.
 * Pressing a multi-link icon opens the panel inside the drawer, which is the
 * drawer doing its job, so that path deliberately does not dismiss it.
 *
 * The desktop rail passes nothing: there is no drawer to close, and calling
 * closeMobileNav there would also shut the desktop panel and clear the active
 * group as a side effect.
 */
function IconRail({
  groups,
  onLogout,
  badges,
  onNavigate,
}: {
  groups: NavGroup[];
  onLogout: () => void;
  badges: Record<string, number>;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isPanelOpen = useUIStore((state) => state.isPanelOpen);
  const activeGroup = useUIStore((state) => state.activeGroup);
  const toggleGroup = useUIStore((state) => state.toggleGroup);
  const togglePanel = useUIStore((state) => state.togglePanel);
  const closePanel = useUIStore((state) => state.closePanel);
  const markSeenOnOpen = useMarkSeenOnOpen();

  return (
    <div className="flex h-full w-20 shrink-0 flex-col items-center gap-3 py-4">
      <Link
        href="/dashboard"
        aria-label="Windzard home"
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface shadow-sm ring-1 ring-line"
      >
        <BrandMark variant="mark" width={28} height={22} priority className="h-auto w-7" />
      </Link>
      <button
        type="button"
        onClick={togglePanel}
        title="Toggle navigation panel"
        aria-label="Toggle navigation panel"
        aria-pressed={isPanelOpen}
        className="mb-3 hidden size-11 shrink-0 items-center justify-center rounded-full text-ink-2 ring-1 ring-line hover:text-brand md:flex"
      >
        <PanelLeft size={18} strokeWidth={1.7} />
      </button>

      {/*
        `min-h-0` with `overflow-y-auto`: a flex child will not shrink below its
        content without it, so the rail simply grew past the viewport and took
        Settings and Logout off the bottom of the screen with no way to reach
        them. An admin has eight group icons; the column needs ~700px before
        those two, which a laptop viewport does not have once browser chrome is
        counted, and a phone never does.

        `w-full` + `overflow-x-hidden` + no scrollbar: centred in the rail, the
        nav was only as wide as an icon (44px), so the badge poking out at
        -right-0.5 and the active icon's shadow made it scroll sideways and a
        little scrollbar appeared under the icons, letting the whole column be
        dragged left and right. At the rail's full 80px nothing overflows
        sideways; `py-1` keeps the active shadow from being clipped.
      */}
      <nav
        aria-label="Sections"
        className="flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto overflow-x-hidden py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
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
              title={count > 0 ? `${group.label}${badgeLabel(count, group.id)}` : group.label}
              aria-label={`${group.label}${badgeLabel(count, group.id)}`}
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
                  /*
                   * Home, Recruitment (Job Postings) and an employee's Tasks
                   * go straight to a page, so neither surface that exists to
                   * list a group's pages should be left behind:
                   *
                   *   laptop — the panel stayed open on whatever group was
                   *            last pressed, so pressing Home moved the page
                   *            while the list beside it still read Users;
                   *   phone  — the drawer sat over the page just asked for.
                   *
                   * A multi-link icon is the opposite case and keeps both: it
                   * opened the panel precisely to show what is inside it.
                   */
                  closePanel();
                  onNavigate?.();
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
            onClick={onNavigate}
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

/**
 * `icons` and `footer` are passed by the phone drawer only.
 *
 * On a tablet or desktop the panel sits beside the icon rail, so repeating the
 * icons there would say the same thing twice. The phone drawer has no room for
 * two columns — an 80px rail plus a 224px panel is 304px of a 360px screen, and
 * a rail wide enough to carry its own labels would not fit at all — so there it
 * is this one list that carries both, with Settings and Logout underneath.
 */
function NavPanel({
  groups,
  onNavigate,
  icons = false,
  footer,
  badges,
  className,
  alignToRail = false,
}: {
  groups: NavGroup[];
  onNavigate: () => void;
  icons?: boolean;
  footer?: ReactNode;
  /** Counts the rail draws on its icons; the phone drawer has no rail. */
  badges?: Record<string, number>;
  /** Line the first page up with the rail's first icon. Only the panel that
   *  opens beside the rail wants this; the phone drawer has no rail to meet. */
  alignToRail?: boolean;
  /** Width override. The desktop panel keeps w-56 beside the rail; the phone
   *  drawer is the only navigation on screen, so it is given more room. */
  className?: string;
}) {
  const pathname = usePathname();
  const activeGroup = useUIStore((state) => state.activeGroup);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  /* the panel can be reached without pressing a rail icon — from the phone
     menu button — so a link here clears its own section's badge too */
  const markSeenOnOpen = useMarkSeenOnOpen();

  return (
    <div className={cn("flex h-full w-56 shrink-0 flex-col bg-canvas pb-6 pr-3", className)}>
      {/*
        Beside the rail this header is sized so the two columns read as one.

        The rail puts its first icon at 144px (py-4 + the 44px logo chip + gap-3 +
        the 44px panel toggle + mb-3 + gap-3 + the nav's py-1) and the icon is 44
        tall, so its middle is at 166. A page row here
        is 30.7 tall (py-1.5 either side of a 13px line at the inherited 1.25/
        0.875 ratio), so the header has to be 151 for the middle of "Home" to
        land on the middle of that icon — otherwise Home floats ~47px above it,
        which is what it did. `items-start pt-4` then puts the wordmark at 16px,
        the same y as the logo chip, instead of centring it in the taller box.

        The phone drawer keeps the short header: it has no rail beside it, and
        147px there is just a hole above the first page.
      */}
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className={cn("flex shrink-0 pl-2", alignToRail ? "h-[151px] items-start pt-4" : "h-14 items-center")}
      >
        {/* 104×54 at w-26 left barely a pixel inside the shorter bar, so it is
            scaled to sit in it with a little room */}
        <BrandMark variant="wordmark" alt="Windzard" width={104} height={54} priority className="h-auto w-22" />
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
                className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 font-semibold ${active ? "text-brand" : "text-ink hover:text-brand"}`}
              >
                {icons && <group.icon size={16} strokeWidth={1.7} className="shrink-0 text-muted" aria-hidden="true" />}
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
                <span className="flex min-w-0 items-center gap-2.5">
                  {icons && <group.icon size={16} strokeWidth={1.7} className="shrink-0 text-muted" aria-hidden="true" />}
                  <span className="truncate">{group.label}</span>
                  {Boolean(badges?.[group.id]) && (
                    <span className="flex min-w-4 shrink-0 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-4 text-white">
                      {badges![group.id] > 9 ? "9+" : badges![group.id]}
                    </span>
                  )}
                </span>
                <ChevronDown size={14} className={`shrink-0 text-muted transition-transform ${isCollapsed ? "-rotate-90" : ""}`} />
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
              className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 font-semibold ${active ? "text-brand" : "text-ink hover:text-brand"}`}
            >
              {icons && <link.icon size={16} strokeWidth={1.7} className="shrink-0 text-muted" aria-hidden="true" />}
              {link.label}
            </Link>
          );
        })}
        {footer}
      </div>
    </div>
  );
}

/* ---------- top bar ---------- */

function TopBar({ groups }: { groups: NavGroup[] }) {
  const router = useRouter();
  const { user } = useSessionUser();
  const { access } = usePermissions();
  const canOpenTasks = canAny(access, ["TK-TSK:view", "SS-TSK:view"]);
  // the role the user holds, where the permissions name one; the user type otherwise
  const role = access?.roles?.[0]?.name ?? roleLabel(user);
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
                  {role}
                </span>
              </div>
            </div>
            <DropdownMenuSeparator />
            <AccountSwitcher />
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
        {canOpenTasks && (
        <Link
          href="/tasks"
          title="Tasks"
          aria-label="Tasks"
          className="flex size-10 items-center justify-center rounded-full bg-brand text-white shadow-[0_8px_18px_-8px_var(--color-brand)] hover:bg-brand-600"
        >
          <Plus size={18} />
        </Link>
        )}
      </div>
      {logoutDialog}
    </header>
  );
}

/* ---------- shell ---------- */

export function AppShell({ children }: { children: ReactNode }) {
  const { access } = usePermissions();
  const isPanelOpen = useUIStore((state) => state.isPanelOpen);
  const closePanel = useUIStore((state) => state.closePanel);
  const isMobileNavOpen = useUIStore((state) => state.isMobileNavOpen);
  const closeMobileNav = useUIStore((state) => state.closeMobileNav);
  const { ask: askLogout, dialog: logoutDialog } = useLogoutConfirm();
  useApplyProfileOverrides();
  useFollowAccountChange();
  // ONE navigation tree; a link shows only with a permission that opens it (RBAC blueprint §10)
  const groups = useMemo(() => navigationFor(access), [access]);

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
          <IconRail groups={groups} onLogout={askLogout} badges={badges} />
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
                <NavPanel groups={groups} onNavigate={closePanel} alignToRail />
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
            {/*
              One labelled column, not the rail beside the panel: every row is
              its icon and its name together, which is what a phone has room
              for. Logout rides in the panel's own footer, under Settings,
              because the rail that used to carry it is not here.
            */}
            <aside className="wz-slide-in relative flex h-full w-fit bg-canvas pl-3 shadow-xl">
              <NavPanel
                groups={groups}
                onNavigate={closeMobileNav}
                icons
                badges={badges}
                className="w-72 pr-4"
                footer={
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileNav();
                      askLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 font-semibold text-ink hover:text-brand"
                  >
                    <LogOut size={16} strokeWidth={1.7} className="shrink-0 text-muted" aria-hidden="true" />
                    Logout
                  </button>
                }
              />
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
          <main>
            <RouteGuard>{children}</RouteGuard>
          </main>
        </div>
      </div>
      {logoutDialog}
    </div>
  );
}
