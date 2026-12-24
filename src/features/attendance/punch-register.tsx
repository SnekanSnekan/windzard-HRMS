"use client";

import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import { Button } from "@/ui/button";
import { OfficeOutDrawer } from "@/features/dashboard/components/office-out-drawer";
import { formatDuration, workedMs } from "@/queries/dashboard";
import { serverNow } from "@/lib/server-clock";
import { PUNCH_REFUSALS, pauseState, punchAvailability } from "./punch-state";
import type { Attendance, PunchField } from "./types";
import { attendanceEndpoints, useAttendanceList, useAttendanceWrite, useClientIp } from "./use-attendance";

/*
 * AttendanceRegister.js: today's punch buttons for the signed-in user.
 * Labels and colour coding are the legacy ones (green office in, cyan lunch,
 * purple break, red office out). Punch times are taken from the browser clock
 * and the IP from ipify, as today (ledger #20). Each punch refetches instead
 * of reloading the page.
 */
const punches: { field: PunchField; label: string; flag: keyof Attendance; dot: string }[] = [
  { field: "officeIn", label: " Office In", flag: "buttonDisabledOfficeIn", dot: "bg-[#52c41a]" },
  { field: "lunchIn", label: " Lunch In", flag: "buttonDisabledLunchIn", dot: "bg-[#13c2c2]" },
  { field: "lunchOut", label: "Lunch Out", flag: "buttonDisabledLunchOut", dot: "bg-[#13c2c2]" },
  { field: "breakIn", label: " Break In", flag: "buttonDisabledBreakIn", dot: "bg-[#722ed1]" },
  { field: "breakOut", label: " Break Out", flag: "buttonDisabledBreakOut", dot: "bg-[#722ed1]" },
  { field: "officeOut", label: "Office Out", flag: "buttonDisabledOfficeOut", dot: "bg-[#f5222d]" },
];

/**
 * Live clock, rendered only after mount so it never causes a hydration
 * mismatch.
 *
 * Server-aligned (src/lib/server-clock.ts) for the same reason the dashboard
 * card is: the punch stamps come from the server, so a duration measured
 * against the local clock is wrong by whatever that machine is out by. Using
 * the one clock in both places is also what keeps the two displays agreeing.
 */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(serverNow());
    const id = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * Working time for the day, live until Office Out.
 *
 * Always derived from the PERSISTED `officeIn` timestamp and the current clock —
 * never an incrementing counter — so it is correct immediately after Office In
 * and still correct after a refresh, a navigation or a re-login, because the
 * start time comes back from the record rather than from component state. The
 * stored stamps are ISO instants, so the arithmetic is timezone-independent;
 * only the rendered wall clock is localised.
 *
 * Once Office Out is punched, `workedMs` ends the span at `officeOut`, so the
 * figure freezes. The stored `totalWorkingHours` is preferred then, since that
 * is the value the record was closed with.
 *
 * The single interval that drives this lives in `useNow` at the top of the
 * register, so adding this display adds no second timer.
 */
function WorkedTime({ record, now }: { record: Attendance; now: Date | null }) {
  if (!record.officeIn) return null;

  /*
   * Every stamp this app writes is an ISO instant, and all of today's records
   * parse. A legacy row holding something else would make the arithmetic NaN
   * and render "NaN:NaN:NaN", so an unparseable start time falls back to the
   * stored total (or a placeholder) instead. Guarded here rather than in the
   * shared `workedMs`, whose callers depend on its current behaviour.
   */
  const startedAt = new Date(record.officeIn).getTime();
  if (Number.isNaN(startedAt)) {
    return (
      <p className="text-center text-xs text-muted">
        {record.totalWorkingHours ? `Worked today ${record.totalWorkingHours}` : "Working time unavailable for this record"}
      </p>
    );
  }

  const closed = Boolean(record.officeOut);
  const span = {
    _id: record._id,
    createdAt: record.createdAt ?? "",
    officeIn: record.officeIn,
    officeOut: record.officeOut,
    lunchIn: record.lunchIn,
    lunchOut: record.lunchOut,
    // break pauses the clock exactly as lunch does; omitting it here is what
    // made Break In leave the timer running
    breakIn: record.breakIn,
    breakOut: record.breakOut,
    breaks: record.breaks,
  };

  // before mount `now` is null, so nothing time-dependent is rendered on the server
  const value = closed
    ? (record.totalWorkingHours ?? formatDuration(workedMs(span, serverNow())))
    : now
      ? formatDuration(workedMs(span, now))
      : null;

  return (
    <p className="flex flex-wrap items-baseline justify-center gap-2 text-center">
      <span className="text-xs text-muted">{closed ? "Worked today" : "Working time"}</span>
      <span
        aria-live={closed ? "off" : "polite"}
        aria-label={closed ? "Total worked today" : "Working time so far"}
        className="text-lg font-semibold tabular-nums text-ink"
      >
        {value ?? "--:--:--"}
      </span>
      {!closed && <span className="text-xs text-muted">since {formatTime(record.officeIn)}</span>}
    </p>
  );
}

export function PunchRegister({ userId }: { userId?: string }) {
  const now = useNow();
  const { data: records = [], isLoading } = useAttendanceList(attendanceEndpoints.todayFor(userId ?? ""), Boolean(userId));
  const { data: ipAddress = "" } = useClientIp();
  const { create, update } = useAttendanceWrite();
  const busy = create.isPending || update.isPending;
  // Office Out is confirmed in the drawer, after the day's tasks are updated
  const [closing, setClosing] = useState<Attendance | null>(null);

  const officeIn = () => {
    // an ISO string on the server's clock, the one the timer reads (the server stamps it too)
    const stamp = serverNow().toISOString();
    create.mutate({ user: userId, date: stamp, officeIn: stamp, status: "Present", ipAddress });
  };

  const punch = (record: Attendance | null, field: PunchField) => {
    if (field === "officeIn") return officeIn();
    // the same rule the button is disabled by, enforced on the handler too
    if (!record || !punchAvailability(record)[field].allowed) return;
    if (field === "officeOut") {
      setClosing(record);
      return;
    }
    // serverNow(), not new Date(): the cached stamp is what freezes the timer,
    // and the timer runs on the server's clock — a local stamp made it jump
    const stamp = serverNow().toISOString();
    const flag = `buttonDisabled${field[0].toUpperCase()}${field.slice(1)}`;
    /*
     * `update` patches the cached record before it sends, so the stamp is in
     * place on the click: Lunch In / Break In freeze the working time
     * immediately and Lunch Out / Break Out resume it from the frozen value,
     * with no counter held in component state (use-attendance.ts).
     */
    update.mutate({ _id: record._id, [field]: stamp, [flag]: true });
  };

  return (
    <section aria-labelledby="punch-title" className="flex flex-col gap-4 rounded-3xl bg-canvas p-4 ring-1 ring-line sm:p-5">
      <h2 id="punch-title" className="flex flex-wrap items-center justify-center gap-2 text-center text-[15px] font-semibold text-ink">
        <Clock3 size={16} className="text-brand" aria-hidden="true" />
        <span>
          {" Punch Your Attendance Here - "}
          <span className="tabular-nums">{now ? now.toLocaleTimeString() : ""}</span>
        </span>
      </h2>

      {isLoading && <p className="text-center text-xs text-muted">Loading…</p>}

      {/*
        * The same six-button grid in every state, including before the day is
        * opened: `[null]` stands for "no record yet", where Office In is the
        * one enabled button and the rest are disabled with the reason the
        * server would give. It replaces a lone Office In button, which hid the
        * punch layout until the day started — and the grid is what keeps Lunch
        * In and Break In on screen at all times.
        */}
      {!isLoading &&
        (records.length > 0 ? records : [null]).map((record) => {
          /*
           * All six buttons are rendered for every record, in every state. What
           * changes is which are DISABLED, and why — never whether they are
           * there: the register is the only place an employee can see their own
           * punch state, so a button that vanishes once used (or once the day is
           * closed) hides exactly the information it should be showing.
           *
           * `punchAvailability` is the same rule the server refuses by, so a
           * greyed-out button and a 409 can no longer disagree.
           */
          const availability = punchAvailability(record);
          const { closed } = pauseState(record);
          return (
            <div key={record?._id ?? "unopened"} className="flex flex-col gap-3">
              {record && <WorkedTime record={record} now={now} />}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {punches.map(({ field, label, flag, dot }) => {
                const time = record?.[field];
                /*
                 * Office In is the one punch this map does not take from
                 * `punchAvailability`, which only answers for the punches that
                 * follow it: it is open until the day exists, then spent. The
                 * legacy flag is honoured for rows that carry it without a stamp.
                 */
                const state =
                  field === "officeIn"
                    ? record
                      ? { allowed: false, reason: Boolean(record[flag]) || record.officeIn ? null : PUNCH_REFUSALS.officeInFirst }
                      : { allowed: Boolean(userId), reason: userId ? null : "Sign in to punch" }
                    : availability[field];
                const blocked = !state.allowed;
                return (
                  <div key={field} className="flex flex-col items-center gap-1">
                    <Button
                      // a spent punch stays readable: grey fill instead of the 50% fade
                      className="w-full disabled:bg-well disabled:text-ink-2 disabled:opacity-100 disabled:ring-0"
                      // the day-opening punch keeps the legacy dark button
                      variant={field === "officeIn" && !record ? "dark" : undefined}
                      disabled={blocked || busy}
                      aria-disabled={blocked}
                      loading={field === "officeIn" && !record ? create.isPending : undefined}
                      // the refusal the server would answer with, so the reason
                      // is readable instead of implied by a grey button
                      title={state.reason ?? label.trim()}
                      onClick={() => punch(record, field)}
                    >
                      <span className={cn("size-2 rounded-full", dot)} aria-hidden="true" />
                      {label}
                    </Button>
                    {time ? <span className="text-[11px] font-medium tabular-nums text-ink-2">{formatTime(time)}</span> : null}
                  </div>
                );
              })}
              </div>
              {closed && (
                <p className="text-center text-[11px] text-muted">{PUNCH_REFUSALS.dayClosed} — the working time is final.</p>
              )}
            </div>
          );
        })}

      {closing && (
        <OfficeOutDrawer
          open
          onClose={() => setClosing(null)}
          record={{
            _id: closing._id,
            createdAt: closing.createdAt ?? "",
            officeIn: closing.officeIn,
            lunchIn: closing.lunchIn,
            lunchOut: closing.lunchOut,
            /*
             * The drawer previews the day's hours with `workedMs`, so the
             * break stamps have to travel with the record: without them the
             * preview counted break time as work and showed a larger figure
             * than the total this same component then stored on confirm.
             */
            breakIn: closing.breakIn,
            breakOut: closing.breakOut,
            breaks: closing.breaks,
          }}
          submitting={update.isPending}
          onConfirm={(extra) => {
            const out = serverNow();
            update.mutate(
              {
                _id: closing._id,
                officeOut: out.toISOString(),
                /*
                 * Neither lunch nor break is counted as work time, and the
                 * same fields the live display used are passed here — so the
                 * stored total matches the figure the employee last saw.
                 */
                totalWorkingHours: formatDuration(
                  workedMs(
                    {
                      officeIn: closing.officeIn,
                      lunchIn: closing.lunchIn,
                      lunchOut: closing.lunchOut,
                      breakIn: closing.breakIn,
                      breakOut: closing.breakOut,
                      breaks: closing.breaks,
                    },
                    out
                  )
                ),
                buttonDisabledOfficeOut: true,
                ...(extra.workSummary ? { workSummary: extra.workSummary } : {}),
                dayStatus: extra.dayStatus,
              },
              { onSuccess: () => setClosing(null) }
            );
          }}
        />
      )}
    </section>
  );
}
