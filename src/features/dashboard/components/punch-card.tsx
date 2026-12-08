
"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Clock3, MoreHorizontal } from "lucide-react";

import {
  formatDuration,
  useMyTodayAttendance,
  usePunch,
  workedMs,
  type AttendanceRecord,
  type PunchAction,
} from "@/queries/dashboard";
import { pauseState, punchAvailability, type PunchActionName } from "@/features/attendance/punch-state";
import { serverNow } from "@/lib/server-clock";
import { useDismissOnOutside } from "@/ui/use-dismiss";

import { OfficeOutDrawer } from "./office-out-drawer";

/**
 * Every punch after Office In, always offered in this order.
 *
 * The card used to build this list from what was still PENDING, so Lunch In
 * disappeared the moment it was taken, both lunch buttons disappeared once
 * lunch was over, and after Office Out the list was empty and no button
 * rendered at all. An employee could not see what the card thought the state
 * of their day was. The list is fixed now and `punchAvailability` only decides
 * which entries are disabled — see requirement: never hide, always disable.
 */
const ACTIONS: { action: PunchActionName; label: string }[] = [
  { action: "lunchIn", label: "Lunch In" },
  { action: "lunchOut", label: "Lunch Out" },
  { action: "breakIn", label: "Break In" },
  { action: "breakOut", label: "Break Out" },
  { action: "officeOut", label: "Office Out" },
];

const clock = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const shortTime = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * The ticking clock behind every figure on this card.
 *
 * `serverNow()` rather than `new Date()`: the punch stamps are the server's,
 * so the elapsed time has to be measured against the server's clock or a
 * workstation that is a minute out shows a timer that is a minute wrong — or,
 * while the stamp is still in the local future, one frozen at 00:00:00. The
 * offset comes from the `Date` header of calls the app already makes
 * (src/lib/server-clock.ts) and is the local clock until a sample lands, so
 * first paint is never worse than before.
 *
 * Still null until mounted, so nothing time-dependent is rendered on the
 * server and hydration cannot mismatch.
 */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(serverNow());

    const id = setInterval(() => {
      setNow(serverNow());
    }, 1000);

    return () => clearInterval(id);
  }, []);

  return now;
}

export function PunchCard({ userId }: { userId?: string }) {
  const now = useNow();

  const { data: records = [], isLoading } =
    useMyTodayAttendance(userId);

  const punch = usePunch(userId);

  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  /*
   * The punch list is a floating surface, so a tap anywhere else closes it.
   * Both the trigger and the list count as inside: the button keeps doing its
   * own toggling, instead of being dismissed and reopened in one gesture.
   */
  const menuRef = useRef<HTMLUListElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  useDismissOnOutside([menuRef, menuTriggerRef], menuOpen, () => setMenuOpen(false));

  const record = records.at(-1);

  /*
   * One rule for "which pause is open", shared with the arithmetic — see
   * punch-state.ts. The card used to call an inverted pause (breakIn later
   * than breakOut) open while `workedMs` deducted nothing for it, so it
   * showed "On break" with the clock still running.
   */
  const { closed: isOut, onLunch, onBreak } = pauseState(record);

  /*
   * One rule for which punch may be taken, shared with the register and with
   * the server's own 409 (punch-state.ts).
   *
   * Break In can be taken any number of times, so it is always available
   * between breaks. The arrow button suggests it only for the first break;
   * after that it moves on to Office Out, and more breaks are in the menu.
   */
  const availability = punchAvailability(record);
  const next = record ? (ACTIONS.find(({ action }) => availability[action].allowed && !(action === "breakIn" && record.breakIn)) ?? null) : null;

  const nextLabel = !record ? "Office In" : (next?.label ?? "Done for today");

  const status = isLoading
    ? "Loading…"
    : !record
      ? "Not punched in"
      : isOut
        ? // the total is the headline figure now, so this says WHEN the day
          // closed rather than repeating the same number twice in one card
          `Out at ${record.officeOut ? shortTime.format(new Date(record.officeOut)) : "-"}`
        : onBreak
          ? "On break"
          : onLunch
            ? `On lunch since ${shortTime.format(
                new Date(record.lunchIn!)
              )}`
            : `In since ${
                record.officeIn
                  ? shortTime.format(new Date(record.officeIn))
                  : "-"
              }`;

  const run = (action: PunchAction) => {
    setMenuOpen(false);

    if (punch.isPending) return;
    // the button is disabled for the same reason, so this only catches a
    // keyboard or race path: the rule is enforced here as well as rendered
    if (action !== "officeIn" && !availability[action].allowed) return;

    if (action === "officeOut") {
      setDrawerOpen(true);
      return;
    }

    punch.mutate({ action });
  };

  /*
   * The card's headline figure.
   *
   * Live worked time while the day is open — paused by Lunch In / Break In
   * because `workedMs` counts an open pause up to `now`, and resumed by Lunch
   * Out / Break Out with no counter in component state, so a refresh mid-pause
   * shows the same value.
   *
   * Once Office Out is punched it must FREEZE. It used to fall through to the
   * `clock.format(now)` below, so closing the day swapped the worked total for
   * a wall clock that carried on ticking — the one thing the figure must never
   * do after Office Out. The stored total is preferred now, exactly as the
   * punch register does, with `workedMs` (which ends the span at `officeOut`)
   * as the fallback for a record closed before totals were stored.
   */
  const working =
    record && now
      ? isOut
        ? (record.totalWorkingHours ?? formatDuration(workedMs(record, now)))
        : formatDuration(workedMs(record, now))
      : null;

  return (
    <div className="relative flex h-full min-w-0 flex-col justify-between gap-2 rounded-2xl bg-inverse p-3.5 text-white">
      <div className="flex items-center justify-between gap-2 text-xs text-white/60">
        <span className="truncate">{status}</span>

        <Clock3
          size={14}
          className="shrink-0"
        />
      </div>

      <p className="text-xl font-semibold tabular-nums leading-none">
        {working ??
          (now ? clock.format(now) : "--:--:--")}
      </p>

      {!record && !isLoading ? (
        <button
          type="button"
          aria-label="Office In"
          disabled={punch.isPending}
          onClick={() => run("officeIn")}
          className="flex h-8 items-center justify-center gap-2 rounded-lg bg-brand text-[13px] font-semibold text-white shadow-[0_8px_18px_-8px_var(--color-brand)] hover:bg-brand-600 disabled:opacity-50"
        >
          Office In

          <ArrowRight
            size={14}
            aria-hidden="true"
          />
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">
            {nextLabel}
          </p>

          {/* always reachable while a record exists — the punch list is where
              Lunch In and Break In live, and a closed day still has to show
              them (disabled) rather than render nothing */}
          {record && (
            <button
              type="button"
              ref={menuTriggerRef}
              aria-label="All punch actions"
              aria-expanded={menuOpen}
              onClick={() =>
                setMenuOpen((current) => !current)
              }
              className="flex size-7 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
            >
              <MoreHorizontal size={14} />
            </button>
          )}

          <button
            type="button"
            title={next ? next.label : nextLabel}
            aria-label={next ? next.label : nextLabel}
            // disabled, not removed, when there is nothing left to punch
            disabled={isLoading || punch.isPending || (record ? !next : false)}
            onClick={() =>
              run(record ? next!.action : "officeIn")
            }
            className="flex size-7 items-center justify-center rounded-lg bg-white text-neutral-900 hover:bg-brand hover:text-white disabled:opacity-50"
          >
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {menuOpen && record && (
        <ul ref={menuRef} className="absolute inset-x-2 top-full z-20 mt-1 rounded-xl bg-inverse p-1 text-[13px] shadow-xl ring-1 ring-white/10">
          {ACTIONS.map((step) => {
            const { allowed, reason } = availability[step.action];
            return (
              <li key={step.action}>
                <button
                  type="button"
                  disabled={punch.isPending || !allowed}
                  // the refusal the server would have given, as the tooltip
                  title={reason ?? step.label}
                  aria-disabled={!allowed}
                  onClick={() => run(step.action)}
                  className="flex w-full items-baseline justify-between gap-2 rounded-lg px-3 py-1.5 text-left hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                >
                  <span>{step.label}</span>
                  {reason && <span className="truncate text-[11px] text-white/50">{reason}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {record && (
        <OfficeOutDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          record={record}
          submitting={punch.isPending}
          onConfirm={(extra) =>
            punch.mutate(
              {
                action: "officeOut",
                ...extra,
              },
              {
                onSuccess: () => {
                  setDrawerOpen(false);
                },
              }
            )
          }
        />
      )}
    </div>
  );
}
