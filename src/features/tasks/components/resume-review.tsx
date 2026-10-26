"use client";

import type { FieldKind } from "@/fields/kinds";

import { fileLabel } from "@/lib/file-ref";
import { FieldShell, TextInput, TextArea } from "@/ui/form-controls";

/*
 * The review step of Admin "Add Task".
 *
 * One card per uploaded résumé, pre-filled with what the parser found and fully
 * editable before anything is saved. Nothing here is a guess: a field the
 * parser could not match is simply empty, and the admin types it. Fields that
 * WERE taken from the document are marked, so a wrong auto-fill is easy to
 * spot rather than hidden among typed values.
 *
 * Each résumé is independent — its own fields, its own extraction outcome, its
 * own storage key. A file whose text could not be read still gets a card, with
 * the reason shown, so the batch is never lost to one bad PDF.
 */

/** The task fields the review step edits. Every one exists on models/Task.ts. */
export type CandidateDraft = {
  /** Supabase storage key for this résumé — carried through untouched. */
  files: string;
  filename: string;
  extracted: boolean;
  error?: string;
  /** keys the parser filled, for the "from résumé" marker */
  filled: string[];
  fields: Record<string, string>;
};

/**
 * The fields of the card, in order.
 *
 * `kind` is the project's own field-rule set (src/fields/kinds.ts), so these
 * inputs normalise and validate exactly like the equivalent fields on the task
 * edit form. CTC stays `text` rather than `amount` on purpose: the model keeps
 * these as free text and a résumé writes them as "12 LPA", which an amount
 * filter would strip to "12".
 */
const FIELDS: Array<{ key: string; label: string; kind: FieldKind; wide?: boolean; textarea?: boolean }> = [
  { key: "candidateName", label: "Name", kind: "name" },
  { key: "candidateEmail", label: "Email", kind: "email" },
  { key: "candidatePhone", label: "Phone", kind: "phone" },
  { key: "candidateAlternatePhone", label: "Alternate Phone", kind: "phone" },
  { key: "candidateLocation", label: "Location", kind: "text" },
  { key: "candidateState", label: "State", kind: "text" },
  { key: "CurrentOrganisation", label: "Current Organisation", kind: "text" },
  { key: "totalYearsOfExp", label: "Total Years Of Exp", kind: "text" },
  { key: "currentCtc", label: "Current Ctc", kind: "text" },
  { key: "expectedCtc", label: "Expected Ctc", kind: "text" },
  { key: "remarks", label: "Remarks / Skills", kind: "notes", wide: true, textarea: true },
];

function FromResume() {
  return (
    <span className="ml-1 rounded bg-brand-100 px-1 py-0.5 text-[10px] font-medium uppercase tracking-wide text-brand">
      from résumé
    </span>
  );
}

export function ResumeReview({
  drafts,
  onChange,
  loading,
}: {
  drafts: CandidateDraft[];
  onChange: (index: number, key: string, value: string) => void;
  loading: boolean;
}) {
  if (loading) {
    return (
      <p role="status" className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-muted">
        Reading the résumés…
      </p>
    );
  }
  if (drafts.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">
          Review candidate details ({drafts.length} {drafts.length === 1 ? "résumé" : "résumés"})
        </h3>
        <p className="text-xs text-muted">Correct anything before saving. Empty fields stay empty.</p>
      </div>

      {drafts.map((draft, index) => (
        <section key={draft.files} className="flex flex-col gap-3 rounded-xl border border-line p-4">
          <header className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-ink">{draft.filename || fileLabel(draft.files, index)}</span>
            {draft.extracted ? (
              <span className="text-xs text-muted">
                {draft.filled.length} field{draft.filled.length === 1 ? "" : "s"} found
              </span>
            ) : (
              <span className="text-xs text-brand">{draft.error ?? "Nothing could be read — please enter the details"}</span>
            )}
          </header>

          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map((field) => {
              const id = `draft-${index}-${field.key}`;
              const auto = draft.filled.includes(field.key);
              return (
                <FieldShell
                  key={field.key}
                  id={id}
                  label={
                    <>
                      {field.label}
                      {auto && <FromResume />}
                    </>
                  }
                  className={field.wide ? "sm:col-span-2" : undefined}
                >
                  {field.textarea ? (
                    <TextArea
                      id={id}
                      value={draft.fields[field.key] ?? ""}
                      onValueChange={(value) => onChange(index, field.key, value)}
                      rows={3}
                      placeholder="Not found in the résumé"
                    />
                  ) : (
                    <TextInput
                      id={id}
                      kind={field.kind}
                      value={draft.fields[field.key] ?? ""}
                      onValueChange={(value) => onChange(index, field.key, value)}
                      placeholder="Not found in the résumé"
                    />
                  )}
                </FieldShell>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
