import { ApiError, http } from "@/lib/http";

/*
 * The one client for POST /api/tasks/resume-extract.
 *
 * Two screens read résumés and they must behave identically:
 *
 *   AddTaskForm (All Tasks → "Add Task")  one task per résumé, reviewed in cards
 *   TaskForm    (All Tasks → "Add Task emp" / Add)  one task, fields filled in place
 *
 * Only the first of those called the endpoint, which is why uploading a résumé
 * on the TaskForm screen never filled anything. Both now go through here, so
 * there is a single request shape, a single normalisation and a single notion
 * of what counts as a résumé.
 */

/** Résumé formats the extractor can read; anything else is uploaded without a draft. */
export const RESUME_EXTENSIONS = ["pdf", "doc", "docx"];

export const isResume = (key: string) =>
  RESUME_EXTENSIONS.includes((key.split("?")[0].split(".").pop() ?? "").toLowerCase());

/** One entry per résumé, as the API returns it. */
type ApiDraft = {
  key: string;
  filename: string;
  extracted: boolean;
  fields?: Record<string, string>;
  skills?: string[];
  filled?: string[];
  error?: string;
};

/** One entry per résumé, in the shape both screens hold in state. */
export type ResumeDraft = {
  /** the storage key, which is also the task's `files` value */
  files: string;
  filename: string;
  extracted: boolean;
  error?: string;
  /** names of the fields the parser actually found */
  filled: string[];
  fields: Record<string, string>;
};

/** The name an uploader chose, recovered from `{uuid}-{name}`. */
export const filenameOf = (key: string) => key.split("/").pop()?.slice(37) ?? "";

/**
 * A draft per key, never fewer.
 *
 * Extraction is an assist, not a gate: a résumé the parser could not read still
 * comes back as a row with empty fields and an explanatory `error`, so the
 * upload is never wasted and the details can be typed instead.
 */
export async function fetchResumeDrafts(keys: string[]): Promise<ResumeDraft[]> {
  if (keys.length === 0) return [];

  const blank = (key: string, error: string): ResumeDraft => ({
    files: key,
    filename: filenameOf(key),
    extracted: false,
    error,
    filled: [],
    fields: {},
  });

  try {
    const response = await http.post<{ drafts?: ApiDraft[] }>("/api/tasks/resume-extract", { keys });
    const byKey = new Map(
      (response.data?.drafts ?? []).map((draft): [string, ResumeDraft] => [
        draft.key,
        {
          files: draft.key,
          filename: draft.filename || filenameOf(draft.key),
          extracted: draft.extracted,
          error: draft.error,
          filled: draft.filled ?? [],
          fields: draft.fields ?? {},
        },
      ])
    );
    // a key the server did not answer for still gets a row, in request order
    return keys.map((key) => byKey.get(key) ?? blank(key, "Could not read this résumé automatically. Please enter the details."));
  } catch (error) {
    /*
     * The whole request failed — not one unreadable file.
     *
     * This used to be swallowed into the same generic sentence as a résumé the
     * parser could not read, so a 401, a 500 or a gateway timeout in production
     * was indistinguishable from a bad PDF and there was nothing to act on. The
     * status now reaches both the console and the card.
     *
     * Only the status and the server's own message are logged: never the file,
     * its bytes, or anything parsed out of it.
     */
    const status = error instanceof ApiError ? error.status : 0;
    const serverMessage = error instanceof Error ? error.message : "";
    console.error(`resume extraction request failed (status ${status || "network"}): ${serverMessage}`);

    return keys.map((key) => blank(key, requestFailureMessage(status, serverMessage)));
  }
}

/** What to tell the admin when the request itself failed. Manual entry always remains. */
function requestFailureMessage(status: number, serverMessage: string): string {
  if (status === 401) return "Your session expired. Sign in again, or enter the details manually.";
  if (status === 403) return "You do not have permission to read this résumé. Please enter the details.";
  if (status === 413) return "That file is too large to read. Please enter the details.";
  if (status === 429) return "Too many résumés at once. Try again shortly, or enter the details.";
  if (status === 504 || status === 408) return "Reading the résumé timed out. Please enter the details.";
  if (status >= 500) return `The résumé reader is unavailable (error ${status}). Please enter the details.`;
  if (status === 0) return "Could not reach the résumé reader. Please enter the details.";
  return serverMessage || "Could not read this résumé automatically. Please enter the details.";
}
