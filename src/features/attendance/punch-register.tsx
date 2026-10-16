"use client";

import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import { Button } from "@/ui/button";
import { OfficeOutDrawer } from "@/features/dashboard/components/office-out-drawer";
import { formatDuration, workedMs } from "@/queries/dashboard";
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

/** Live clock, rendered only after mount so it never causes a hydration mismatch */
function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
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
    // new Date() serialised as the JSON body did before: an ISO string
    const stamp = new Date().toISOString();
    create.mutate({ user: userId, date: stamp, officeIn: stamp, status: "Present", ipAddress });
  };

  const punch = (record: Attendance, field: PunchField) => {
    if (field === "officeIn") return officeIn();
    const punchedAt = new Date();
    const stamp = punchedAt.toISOString();
    if (field === "officeOut") {
      setClosing(record);
      return;
    }
    const flag = `buttonDisabled${field[0].toUpperCase()}${field.slice(1)}`;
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

      {!isLoading && records.length === 0 && (
        <div className="flex justify-center">
          <Button variant="dark" onClick={officeIn} loading={create.isPending} disabled={!userId}>
            <span className="size-2 rounded-full bg-[#52c41a]" aria-hidden="true" />
            {" Office In"}
          </Button>
        </div>
      )}

      {records.map((record) => (
        <div key={record._id} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {punches.map(({ field, label, flag, dot }) => {
            const done = Boolean(record[flag]);
            const time = record[field];
            return (
              <div key={field} className="flex flex-col items-center gap-1">
                <Button
                  className="w-full"
                  disabled={done || busy}
                  onClick={() => punch(record, field)}
                >
                  <span className={cn("size-2 rounded-full", dot)} aria-hidden="true" />
                  {label}
                </Button>
                {time ? <span className="text-[11px] tabular-nums text-muted">{formatTime(time)}</span> : null}
              </div>
            );
          })}
        </div>
      ))}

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
          }}
          submitting={update.isPending}
          onConfirm={(extra) => {
            const out = new Date();
            update.mutate(
              {
                _id: closing._id,
                officeOut: out.toISOString(),
                // lunch is not counted as work time
                totalWorkingHours: formatDuration(workedMs({ _id: closing._id, createdAt: "", officeIn: closing.officeIn, lunchIn: closing.lunchIn, lunchOut: closing.lunchOut }, out)),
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
