"use client";

import { formatDateTime } from "@/lib/dates";
import { useStatusHistory } from "../api";

/** "Remarks" cell: first letter upper-case, the rest lower-case, "-" when empty (taskForm.js:650-656) */
const capitalizeFirstLetter = (text?: string) => (text ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase() : "-");

/** The task's status changes (GET /api/tasks/tracker/{taskId}), newest first, under the edit form. */
export function StatusHistory({ taskId }: { taskId: string }) {
  const { data = [], isLoading } = useStatusHistory(taskId);

  return (
    <section aria-labelledby="status-history" className="flex flex-col gap-3">
      <h4 id="status-history" className="text-sm font-semibold text-ink">
        Status History:
      </h4>
      <div className="max-h-96 overflow-auto rounded-2xl ring-1 ring-line">
        <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-left text-[13px]">
          <thead className="sticky top-0 bg-well text-xs text-muted">
            <tr>
              {["S.No", "Previous Status", "Updated Status", "Remarks", "Updated By", "Changes Date & Time"].map((title) => (
                <th key={title} className="px-3 py-2.5 font-medium">
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((entry, index) => (
              <tr key={entry._id}>
                <td className="border-t border-line px-3 py-2 text-muted">{index + 1}</td>
                <td className="border-t border-line px-3 py-2">{entry.previousStatus}</td>
                <td className="border-t border-line px-3 py-2">{entry.currentStatus}</td>
                <td className="border-t border-line px-3 py-2">{capitalizeFirstLetter(entry.remarks)}</td>
                <td className="border-t border-line px-3 py-2">{`${entry.updatedBy?.firstName} (${entry.updatedBy?.userCode})`}</td>
                <td className="border-t border-line px-3 py-2 whitespace-nowrap">{formatDateTime(entry.createdAt)}</td>
              </tr>
            ))}
            {!isLoading && data.length === 0 && (
              <tr>
                <td colSpan={6} className="border-t border-line px-3 py-6 text-center text-muted">
                  No data
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
