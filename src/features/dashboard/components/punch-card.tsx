
"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Clock3, MoreHorizontal } from "lucide-react";

import {
  formatDuration,
  useMyTodayAttendance,
  usePunch,
  workedMs,
  type AttendanceRecord,
  type PunchAction,
} from "@/queries/dashboard";
import { pauseState } from "@/features/attendance/punch-state";

import { OfficeOutDrawer } from "./office-out-drawer";

type Action = Exclude<PunchAction, "officeIn">;

type PendingAction = {
  action: Action;
  label: string;
};

const clock = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const shortTime = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
});

function useNow() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());

    const id = setInterval(() => {
      setNow(new Date());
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

  const record = records.at(-1);

  /*
   * One rule for "which pause is open", shared with the arithmetic — see
   * punch-state.ts. The card used to call an inverted pause (breakIn later
   * than breakOut) open while `workedMs` deducted nothing for it, so it
   * showed "On break" with the clock still running.
   */
  const { closed: isOut, onLunch, onBreak, lunchInDone, lunchOutDone, breakInDone, breakOutDone } = pauseState(record);

  const pending: PendingAction[] = [];


if (record && !isOut) {
  if (!lunchInDone) {
    pending.push({
      action: "lunchIn",
      label: "Lunch In",
    });
  } else if (!lunchOutDone) {
    pending.push({
      action: "lunchOut",
      label: "Lunch Out",
    });
  }

  /*
   * Break is offered the same way lunch is: once each. It used to flip back
   * to "Break In" after Break Out, and an admin — who bypasses the server's
   * punch-sequence guard — could punch it again, overwriting `breakIn` with a
   * later stamp and leaving `breakOut` behind it. The schema holds one pause
   * per kind, so that second punch corrupted the day rather than adding a
   * second break.
   */
  if (!breakInDone) {
    pending.push({
      action: "breakIn",
      label: "Break In",
    });
  } else if (!breakOutDone) {
    pending.push({
      action: "breakOut",
      label: "Break Out",
    });
  }

  pending.push({
    action: "officeOut",
    label: "Office Out",
  });
}
  const next = pending[0];

  const nextLabel = !record
    ? "Office In"
    : isOut
      ? null
      : next?.label;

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

    if (punch.isPending || isOut) return;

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
            {nextLabel ?? "Done for today"}
          </p>

          {record && !isOut && pending.length > 1 && (
            <button
              type="button"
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

          {nextLabel && (
            <button
              type="button"
              title={nextLabel}
              aria-label={nextLabel}
              disabled={isLoading || punch.isPending}
              onClick={() =>
                run(record ? next!.action : "officeIn")
              }
              className="flex size-7 items-center justify-center rounded-lg bg-white text-neutral-900 hover:bg-brand hover:text-white disabled:opacity-50"
            >
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}

      {menuOpen && record && !isOut && (
        <ul className="absolute inset-x-2 top-full z-20 mt-1 rounded-xl bg-inverse p-1 text-[13px] shadow-xl ring-1 ring-white/10">
          {pending.map((step) => (
            <li key={step.action}>
              <button
                type="button"
                disabled={punch.isPending}
                onClick={() => run(step.action)}
                className="w-full rounded-lg px-3 py-1.5 text-left hover:bg-white/10 disabled:opacity-50"
              >
                {step.label}
              </button>
            </li>
          ))}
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
