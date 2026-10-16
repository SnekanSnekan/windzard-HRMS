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
import { OfficeOutDrawer } from "./office-out-drawer";

// Button labels carried over from AttendanceRegister.js
const steps: {
  action: Exclude<PunchAction, "officeIn">;
  label: string;
  done: keyof AttendanceRecord;
}[] = [
  { action: "lunchIn", label: "Lunch In", done: "buttonDisabledLunchIn" },
  { action: "lunchOut", label: "Lunch Out", done: "buttonDisabledLunchOut" },
  { action: "breakIn", label: "Break In", done: "buttonDisabledBreakIn" },
  { action: "breakOut", label: "Break Out", done: "buttonDisabledBreakOut" },
  { action: "officeOut", label: "Office Out", done: "buttonDisabledOfficeOut" },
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

function useNow() {
  // null on the server render, so the clock never causes a hydration mismatch
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Reference "Best deal" card: dark, compact, one primary action. */
export function PunchCard({ userId }: { userId?: string }) {
  const now = useNow();
  const { data: records = [], isLoading } = useMyTodayAttendance(userId);
  const punch = usePunch(userId);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const record = records.at(-1);
  const isOut = Boolean(record?.buttonDisabledOfficeOut);
  const pending = record ? steps.filter((step) => !record[step.done]) : [];
  const next = record ? pending[0] : undefined;
  const nextLabel = !record ? "Office In" : isOut ? null : next?.label;

  const status = isLoading
    ? "Loading…"
    : !record
      ? "Not punched in"
      : isOut
        ? `Worked ${record.totalWorkingHours ?? ""}`
        : record.lunchIn && !record.lunchOut
          ? `On lunch since ${shortTime.format(new Date(record.lunchIn))}`
          : `In since ${record.officeIn ? shortTime.format(new Date(record.officeIn)) : "-"}`;

  const run = (action: PunchAction) => {
    setMenuOpen(false);
    // Office Out is confirmed in the drawer, after the day's tasks are updated
    if (action === "officeOut") return setDrawerOpen(true);
    punch.mutate({ action });
  };

  // live work timer from Office In (paused during lunch); the wall clock otherwise
  const working =
    record && !isOut && now ? formatDuration(workedMs(record, now)) : null;

  return (
    <div className="relative flex h-full min-w-0 flex-col justify-between gap-2 rounded-2xl bg-inverse p-3.5 text-white">
      <div className="flex items-center justify-between gap-2 text-xs text-white/60">
        <span className="truncate">{status}</span>
        <Clock3 size={14} className="shrink-0" />
      </div>

      <p className="text-xl font-semibold tabular-nums leading-none">
        {working ?? (now ? clock.format(now) : "--:--:--")}
      </p>

      {!record && !isLoading ? (
        <button
          type="button"
          aria-label="Office In"
          disabled={punch.isPending}
          onClick={() => run("officeIn")}
          className="flex h-8 items-center justify-center gap-2 rounded-lg bg-brand text-[13px] font-semibold text-white shadow-[0_8px_18px_-8px_var(--color-brand)] hover:bg-brand-600 disabled:opacity-50"
        >
          Office In <ArrowRight size={14} aria-hidden="true" />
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
              onClick={() => setMenuOpen((open) => !open)}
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
              onClick={() => run(record ? next!.action : "officeIn")}
              className="flex size-7 items-center justify-center rounded-lg bg-white text-neutral-900 hover:bg-brand hover:text-white disabled:opacity-50"
            >
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}

      {menuOpen && record && (
        <ul className="absolute inset-x-2 top-full z-20 mt-1 rounded-xl bg-inverse p-1 text-[13px] shadow-xl ring-1 ring-white/10">
          {pending.map((step) => (
            <li key={step.action}>
              <button
                type="button"
                onClick={() => run(step.action)}
                className="w-full rounded-lg px-3 py-1.5 text-left hover:bg-white/10"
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
              { action: "officeOut", ...extra },
              { onSuccess: () => setDrawerOpen(false) },
            )
          }
        />
      )}
    </div>
  );
}
