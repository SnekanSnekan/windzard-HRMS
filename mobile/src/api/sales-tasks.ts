import { api } from './client';
import { getPage, PAGE_SIZE, type Page, type PersonRef } from '../sales/common';

// Sales tasks — the web's /sales-tasks (src/features/sales-tasks/config.tsx, hrRecords.salesTasks).
//
//   GET    /api/sales-tasks?page&limit&q&client&assignedTo&status&from&to   SL-TSK:view all, SS-SLS:view own
//   POST   /api/sales-tasks   { client, salesStatus?, assignedTo, date?, remarks?, files?, assignedBy }  SL-TSK:create
//   PUT    /api/sales-tasks   { _id, ... }   SL-TSK:edit, or SS-SLS:edit on one's own (no assignedTo / assignedBy)
//   DELETE /api/sales-tasks/:salesTaskId     SL-TSK:delete
//   GET    /api/sales-tasks/status           the status master list
//
// There is no GET for one task (the [id] GET is a per-USER list), so a detail reads the list.

export type ClientRef = { _id?: string; clientName?: string; email?: string; mobile?: string } | string | null;
export type SalesStatusRef = { _id?: string; name?: string } | string | null;

export type SalesTask = {
  _id: string;
  date?: string | null;
  remarks?: string;
  files?: string[];
  client?: ClientRef;
  assignedTo?: PersonRef;
  assignedBy?: PersonRef;
  salesStatus?: SalesStatusRef;
  createdAt?: string;
};

export type SalesStatus = { _id: string; name: string; description?: string };
export type Client = { _id: string; clientName?: string; email?: string; mobile?: string };

export type SalesFilters = { q?: string; client?: string; assignedTo?: string; status?: string; from?: string; to?: string };

export const salesKeys = {
  all: ['sales-tasks'] as const,
  list: (f: SalesFilters) => ['sales-tasks', 'list', f] as const,
  one: (id: string) => ['sales-tasks', 'one', id] as const,
};

export const listSalesTasks = (f: SalesFilters, page: number): Promise<Page<SalesTask>> =>
  getPage<SalesTask>('/api/sales-tasks', { ...f, page, limit: PAGE_SIZE, sort: 'date.desc' });

export async function getSalesTask(id: string): Promise<SalesTask | null> {
  const rows = (await api.get<SalesTask[]>('/api/sales-tasks')).data ?? [];
  return rows.find((r) => r._id === id) ?? null;
}

export type SalesTaskInput = {
  client?: string;
  salesStatus?: string;
  assignedTo?: string;
  date?: string;
  remarks?: string;
  assignedBy?: string;
};

export const createSalesTask = async (body: SalesTaskInput) => (await api.post<SalesTask>('/api/sales-tasks', body)).message;
export const updateSalesTask = async (id: string, body: SalesTaskInput) =>
  (await api.put<SalesTask>('/api/sales-tasks', { _id: id, ...body })).message;
export const deleteSalesTask = async (id: string) => (await api.delete<null>(`/api/sales-tasks/${id}`)).message;

export const clientName = (c: ClientRef | undefined) => (c && typeof c === 'object' ? (c.clientName ?? '') : '');
export const statusName = (s: SalesStatusRef | undefined, statuses: readonly SalesStatus[] = []) =>
  !s ? '' : typeof s === 'object' ? (s.name ?? '') : (statuses.find((x) => x._id === s)?.name ?? '');
