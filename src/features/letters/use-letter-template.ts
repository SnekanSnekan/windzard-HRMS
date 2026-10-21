"use client";

import { create } from "zustand";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import type { Doc } from "@/features/resources/use-resource";
import { DEFAULT_TEMPLATES, templateKeyOf, type LetterKey, type LetterTemplate } from "./template";
import type { Internship } from "./lib";

/*
 * Letter templates and issued letters.
 *
 * Server data goes through TanStack Query (the templates, their history and
 * the snapshots). Zustand holds only what the screen is doing — which letter
 * is selected, whether the preview is open, whether the editor is in edit
 * mode — and nothing that must survive a reload.
 */

const TEMPLATES = "/api/letter-templates";
const SNAPSHOTS = "/api/letter-snapshots";

export type StoredTemplate = Doc &
  LetterTemplate & {
    isCurrent?: boolean;
    updatedBy?: { firstName?: string; lastName?: string; email?: string } | null;
  };

export const letterTemplateKey = (key?: LetterKey, history = false) =>
  ["letter-template", key ?? "all", history ? "history" : "current"] as const;

/**
 * The wording a letter should render with. Falls back to the transcribed
 * default while it loads and if the API cannot be reached, so a letter is
 * never blank.
 */
export function useLetterTemplate(key: LetterKey) {
  const query = useQuery({
    queryKey: letterTemplateKey(key),
    queryFn: async () => storedTemplate((await http.get<StoredTemplate | null>(`${TEMPLATES}?key=${key}`)).data),
  });
  return { ...query, template: query.data ?? DEFAULT_TEMPLATES[key] };
}

/**
 * A response only counts as a template when it is one. Nothing that answers
 * this route is trusted to be a saved template: the fallback above exists so a
 * letter is never blank, and it can only do that if anything else — a null, an
 * empty list, a half-written record — comes back as null.
 */
const storedTemplate = (data: unknown): StoredTemplate | null =>
  data !== null && typeof data === "object" && !Array.isArray(data) && Array.isArray((data as StoredTemplate).body)
    ? (data as StoredTemplate)
    : null;

/** Every saved version of one letter, newest first. */
export function useLetterTemplateHistory(key: LetterKey, enabled = true) {
  return useQuery({
    queryKey: letterTemplateKey(key, true),
    queryFn: async () => (await http.get<StoredTemplate[]>(`${TEMPLATES}?key=${key}&history=1`)).data ?? [],
    enabled,
  });
}

/** Saving stores a new version; the previous wording is kept. */
export function useSaveLetterTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { key: LetterKey; title: string; body: string[] }) => http.post<StoredTemplate>(TEMPLATES, body),
    onSuccess: async (response) => {
      notify.success(response.message);
      await queryClient.invalidateQueries({ queryKey: ["letter-template"] });
    },
    onError: notify.error,
  });
}

/** The letters already issued for one record. */
export function useLetterSnapshots(recordId?: string) {
  return useQuery({
    queryKey: ["letter-snapshots", recordId ?? "all"],
    queryFn: async () => (await http.get<Doc[]>(`${SNAPSHOTS}?record=${recordId}`)).data ?? [],
    enabled: Boolean(recordId),
  });
}

/**
 * Freeze a letter as issued. Called when it is downloaded or printed, so the
 * copy that left the building can always be read back.
 */
export function useSaveLetterSnapshot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      templateKey: LetterKey;
      templateVersion: number;
      record: string;
      recordModel?: string;
      title: string;
      body: string[];
      issuedOn?: string;
    }) => http.post(SNAPSHOTS, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["letter-snapshots"] }),
    // a snapshot must never block the download the user asked for
    onError: () => undefined,
  });
}

/** `templateKeyOf`, re-exported so screens need one import. */
export { templateKeyOf };
export type { Internship };

/* ---------- UI state only (Zustand): nothing here outlives a reload ---------- */

type LetterUIState = {
  /** the letter the editor is showing */
  selectedKey: LetterKey;
  /** the editor is in edit mode rather than read-only */
  isEditing: boolean;
  /** the version history panel is open */
  isHistoryOpen: boolean;
  /** the preview pane is open */
  isPreviewOpen: boolean;
  select: (key: LetterKey) => void;
  setEditing: (editing: boolean) => void;
  toggleHistory: () => void;
  setPreviewOpen: (open: boolean) => void;
};

export const useLetterUIStore = create<LetterUIState>((set) => ({
  selectedKey: "internship-joining",
  isEditing: false,
  isHistoryOpen: false,
  isPreviewOpen: true,
  // changing letter leaves edit mode, so an unsaved draft cannot follow it over
  select: (key) => set({ selectedKey: key, isEditing: false }),
  setEditing: (editing) => set({ isEditing: editing }),
  toggleHistory: () => set((state) => ({ isHistoryOpen: !state.isHistoryOpen })),
  setPreviewOpen: (open) => set({ isPreviewOpen: open }),
}));
