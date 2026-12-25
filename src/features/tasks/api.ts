"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, isValid, parseISO } from "date-fns";

import { NAV_BADGE_KEY } from "@/features/notifications/badge-queries";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import type { Session } from "@/features/resources/types";
import type { StatusTrackerEntry, Task, TaskPage } from "./types";
import type { TaskQuery } from "./use-task-query";

/** moment "DD - MMMM - YYYY" (utils/helpers getDateMonthYearFormat); invalid or "Nil" → "-" (ledger #44) */
export function formatDayMonthYear(value: string | null | undefined) {
  if (!value) return "-";
  const date = parseISO(value);
  return isValid(date) ? format(date, "dd - MMMM - yyyy") : "-";
}

/**
 * GET /api/tasks?… (admin) or /api/tasks/{userId}?… (employee), the params
 * tasks/page.js sends.
 *
 * The values go out as typed. They used to be put through `literal` here as
 * well as in `contains` on the server, and escaping a regex twice does not
 * make it safer, it makes it wrong: "a.b" left as `a\.b`, which matches a
 * backslash followed by any character. Every filter value holding a `.`, `+`
 * or `(` — a CTC of 3.5, "C++", "Acme (India)" — therefore matched nothing,
 * and the screen looked like the filter had been ignored. Escaping belongs
 * where the regex is built, which is `buildTaskQuery`, and it is still done
 * there; ledger #16 is unaffected.
 *
 * A filter may now hold several values, encoded by src/features/tasks/
 * filter-values.ts; the server decodes them before escaping each one.
 */
export function taskListUrl(session: Session, query: TaskQuery) {
  // TK-TSK:view reads every task; otherwise SS-TSK, the caller's own
  const allTasks = session.can("TK-TSK", "view");
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    q: (query.q ?? "").trim(),
    searchName: query.searchName,
    searchEmail: query.searchEmail,
    searchPhone: query.searchPhone,
    // Ledger #26: the own-tasks route lets searchAssignedTo replace its own
    // assignedTo filter, so the self-service scope never sends it
    searchAssignedTo: allTasks ? query.searchAssignedTo : "",
    searchAssignedBy: query.searchAssignedBy,
    searchStatus: query.searchStatus,
    searchLocation: query.searchLocation,
    searchClients: query.searchClients,
    searchMonth: "",
    searchSourcedFrom: query.searchSourcedFrom,
    selectedExperienceIn: query.selectedExperienceIn,
    selectedCurrentOrganisation: query.selectedCurrentOrganisation,
    selectedCurrentCtc: query.selectedCurrentCtc,
    selectedCreatedDate: query.selectedCreatedDate,
    selectedUpdatedDate: query.selectedUpdatedDate,
  }).toString();
  return allTasks ? `/api/tasks?${params}` : `/api/tasks/${session.user._id}?${params}`;
}

/*
 * Every task the current filters match, for the CSV export.
 *
 * It has to be fetched rather than taken from the table, which holds one page.
 * And it has to be fetched a page at a time, because `taskPaging` clamps limit
 * to 100 (src/server/services/tasks.ts) — asking for "all" in one request
 * silently returns the first hundred, which is the quiet kind of wrong this
 * export already had once.
 *
 * The loop stops on a short page, and `total` is a second brake in case the
 * server ever keeps answering full ones.
 */
const EXPORT_PAGE_SIZE = 100;

export async function fetchAllTasks(listUrl: string): Promise<Task[]> {
  const url = new URL(listUrl, window.location.origin);
  url.searchParams.set("limit", String(EXPORT_PAGE_SIZE));

  const all: Task[] = [];
  for (let page = 1; ; page += 1) {
    url.searchParams.set("page", String(page));
    const body = (await http.get<Task[]>(`${url.pathname}${url.search}`)) as TaskPage;
    const rows = body.data ?? [];
    all.push(...rows);
    if (rows.length < EXPORT_PAGE_SIZE || all.length >= (body.total ?? all.length)) return all;
  }
}

export const tasksKey = ["tasks"] as const;

export function useTaskPage(url: string) {
  return useQuery({
    queryKey: [...tasksKey, url],
    queryFn: async () => {
      try {
        return (await http.get<Task[]>(url)) as TaskPage;
      } catch (error) {
        // legacy toast wording: 'Error fetching tasks: ' + error.message
        notify.error(new Error(`Error fetching tasks: ${error instanceof Error ? error.message : ""}`));
        throw error;
      }
    },
    placeholderData: keepPreviousData,
  });
}

export function useStatusHistory(taskId: string | undefined) {
  return useQuery({
    queryKey: [...tasksKey, "tracker", taskId],
    queryFn: async () => (await http.get<StatusTrackerEntry[]>(`/api/tasks/tracker/${taskId}`)).data ?? [],
    enabled: Boolean(taskId),
  });
}

/**
 * Every task write: shows the server's message (or the legacy fixed text) and
 * refetches the lists — and the sidebar badge, which counts an employee's
 * recently changed tasks off its own query key and so was never marked stale by
 * a write. A task assigned now shows on the icon now, rather than at the next
 * two-minute poll. One small projected request per write; nothing is added to
 * the steady state.
 */
export function useTaskMutation<TInput>(request: (input: TInput) => Promise<{ message?: string }>, successText?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (response) => {
      notify.success(successText ?? response.message);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: tasksKey }),
        queryClient.invalidateQueries({ queryKey: NAV_BADGE_KEY }),
      ]);
    },
    onError: notify.error,
  });
}
