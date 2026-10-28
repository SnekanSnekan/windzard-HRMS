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
 * Ledger #16: the routes feed these values to a Mongo $regex, so the raw text
 * was a pattern (`a.b` matched `axb`, `+91` threw). Escaping every regex
 * metacharacter turns the server's regex into a literal, case-insensitive
 * substring match without changing the API.
 */
export const literal = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** GET /api/tasks?… (admin) or /api/tasks/{userId}?… (employee), the params tasks/page.js sends */
export function taskListUrl(session: Session, query: TaskQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    searchName: literal(query.searchName),
    searchEmail: literal(query.searchEmail),
    searchPhone: literal(query.searchPhone),
    // Ledger #26: the employee route lets searchAssignedTo replace its own
    // assignedTo filter, so employees never send it (they only see their tasks)
    searchAssignedTo: session.isAdmin ? literal(query.searchAssignedTo) : "",
    searchAssignedBy: literal(query.searchAssignedBy),
    searchStatus: literal(query.searchStatus),
    searchLocation: literal(query.searchLocation),
    searchClients: literal(query.searchClients),
    searchMonth: "",
    searchSourcedFrom: literal(query.searchSourcedFrom),
    selectedExperienceIn: query.selectedExperienceIn,
    selectedCurrentOrganisation: literal(query.selectedCurrentOrganisation),
    selectedCurrentCtc: literal(query.selectedCurrentCtc),
    selectedCreatedDate: query.selectedCreatedDate,
    selectedUpdatedDate: query.selectedUpdatedDate,
  }).toString();
  return session.isAdmin ? `/api/tasks?${params}` : `/api/tasks/${session.user._id}?${params}`;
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
