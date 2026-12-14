import Link from "next/link";
import { ArrowUpRight, CalendarDays, Megaphone, Paperclip } from "lucide-react";

import type { HrmsEvent, Notice } from "@/queries/dashboard";
import { Card } from "@/ui/card";
import { formatDate } from "../lib/metrics";

type ListCardProps = {
  title: string;
  icon: React.ReactNode;
  href?: string;
  linkLabel: string;
  empty: string;
  children: React.ReactNode;
  isEmpty: boolean;
};

function ListCard({ title, icon, href, linkLabel, empty, children, isEmpty }: ListCardProps) {
  return (
    <Card className="flex min-w-0 flex-col gap-2 p-3.5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-[13px] font-semibold">
          <span className="flex size-7 items-center justify-center rounded-full bg-brand-50 text-brand">{icon}</span>
          {title}
        </p>
        {href && (
          <Link href={href} className="flex items-center gap-1 text-[12px] font-medium text-ink-2 hover:text-brand">
            {linkLabel} <ArrowUpRight size={13} />
          </Link>
        )}
      </div>
      {isEmpty ? <p className="py-6 text-center text-[13px] text-muted">{empty}</p> : <ul className="flex flex-col divide-y divide-line">{children}</ul>}
    </Card>
  );
}

function FileLinks({ files }: { files?: string[] }) {
  const real = (files ?? []).filter((file) => file && file !== "required" && file !== "true");
  if (real.length === 0) return null;
  return (
    <span className="flex shrink-0 items-center gap-1">
      {real.slice(0, 3).map((file, index) => (
        <a
          key={file}
          href={file}
          target="_blank"
          rel="noopener noreferrer"
          title={`Attachment ${index + 1}`}
          className="flex size-6 items-center justify-center rounded-full bg-well text-ink-2 hover:text-brand"
        >
          <Paperclip size={12} />
        </a>
      ))}
    </span>
  );
}

export function Announcements({
  notices,
  events,
  canManage,
}: {
  notices: Notice[];
  events: HrmsEvent[];
  /** CM-NTC:view: the "View All" links go to the management screens. Everyone reads the cards. */
  canManage: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <ListCard
        title="Latest Openings"
        icon={<Megaphone size={14} />}
        href={canManage ? "/notices" : undefined}
        linkLabel="View All Notices"
        empty="No openings posted."
        isEmpty={notices.length === 0}
      >
        {notices.slice(0, 3).map((notice) => (
          <li key={notice._id} className="flex items-start gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{notice.name}</p>
              <p className="line-clamp-1 text-[12px] text-muted">{notice.reason || notice.description}</p>
            </div>
            <FileLinks files={notice.files} />
            <span className="shrink-0 text-[11px] text-subtle">{formatDate(notice.createdAt)}</span>
          </li>
        ))}
      </ListCard>

      <ListCard
        title="Upcoming Events"
        icon={<CalendarDays size={14} />}
        href={canManage ? "/events" : undefined}
        linkLabel="View All Events"
        empty="No events scheduled."
        isEmpty={events.length === 0}
      >
        {events.slice(0, 3).map((event) => {
          const date = event.eventDate ? new Date(event.eventDate) : null;
          return (
            <li key={event._id} className="flex items-center gap-3 py-2.5">
              <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-xl bg-well leading-none">
                <span className="text-[13px] font-semibold">{date ? date.getDate() : "–"}</span>
                <span className="text-[9px] uppercase text-muted">
                  {date ? date.toLocaleString("en-IN", { month: "short" }) : ""}
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{event.name}</p>
                <p className="line-clamp-1 text-[12px] text-muted">{event.reason || event.description}</p>
              </div>
            </li>
          );
        })}
      </ListCard>
    </div>
  );
}
