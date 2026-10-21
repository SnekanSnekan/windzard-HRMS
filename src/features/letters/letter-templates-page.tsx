"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, History, Pencil, RotateCcw, Save, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import { Page } from "@/ui/page";
import { FieldShell, Select, TextInput } from "@/ui/form-controls";
import { useSession } from "@/features/resources/use-session";
import { DESIGN_KEYS, LETTER_DESIGNS, type DesignKey } from "./designs";
import { LetterPreview } from "./letter-preview";
import { LETTER_KEYS, LETTER_LABELS, PLACEHOLDERS, type LetterKey } from "./template";
import { letterTemplateSchema } from "./template-schemas";
import { LetterBlockEditor } from "./letter-block-editor";
import { blocksFrom, bodyFrom, sameBody, type Block } from "./blocks";
import {
  useLetterTemplate,
  useLetterTemplateHistory,
  useLetterUIStore,
  useSaveLetterTemplate,
} from "./use-letter-template";

/*
 * Letter templates: pick a letter, pick the letterhead it prints on, and — for
 * the two internship letters — edit its paragraphs.
 *
 * The design is chosen here and nowhere else, so one choice covers every copy
 * of that letter. The sheet on the right is the real letter component showing
 * the draft, so the effect of a change is visible before it is saved.
 *
 * Saving never overwrites: the API stores a new version and the old one stays
 * readable, so a letter issued under last month's wording and letterhead can
 * still be reproduced. Server data comes from TanStack Query; Zustand holds
 * only which letter is selected and whether the panels are open.
 */

const LETTER_OPTIONS = [LETTER_KEYS.joining, LETTER_KEYS.completion, LETTER_KEYS.offer, LETTER_KEYS.relieving].map(
  (key) => ({ value: key, label: LETTER_LABELS[key] })
);

export function LetterTemplatesPage() {
  const { isAdmin } = useSession();
  const selectedKey = useLetterUIStore((state) => state.selectedKey);
  const select = useLetterUIStore((state) => state.select);
  const isEditing = useLetterUIStore((state) => state.isEditing);
  const setEditing = useLetterUIStore((state) => state.setEditing);
  const isHistoryOpen = useLetterUIStore((state) => state.isHistoryOpen);
  const toggleHistory = useLetterUIStore((state) => state.toggleHistory);
  const isPreviewOpen = useLetterUIStore((state) => state.isPreviewOpen);
  const setPreviewOpen = useLetterUIStore((state) => state.setPreviewOpen);

  const { template, isLoading } = useLetterTemplate(selectedKey);
  const history = useLetterTemplateHistory(selectedKey, isHistoryOpen);
  const save = useSaveLetterTemplate();

  const [title, setTitle] = useState(template.title);
  const [design, setDesign] = useState<DesignKey>((template.design as DesignKey) ?? "wave");
  const [blocks, setBlocks] = useState<Block[]>(() => blocksFrom(template.body));
  const [error, setError] = useState<string>();

  // follow the loaded template, except while an edit is in progress
  useEffect(() => {
    if (isEditing) return;
    setTitle(template.title);
    setDesign((template.design as DesignKey) ?? "wave");
    setBlocks(blocksFrom(template.body));
  }, [template, isEditing]);

  const body = bodyFrom(blocks);
  // the two employee letters keep some structure outside the template
  const isBodyEditableInFull = selectedKey === LETTER_KEYS.joining || selectedKey === LETTER_KEYS.completion;
  const isDirty =
    isEditing &&
    (title !== template.title || design !== ((template.design as DesignKey) ?? "wave") || !sameBody(body, template.body));

  const reset = () => {
    setTitle(template.title);
    setDesign((template.design as DesignKey) ?? "wave");
    setBlocks(blocksFrom(template.body));
    setError(undefined);
  };

  const submit = async () => {
    const parsed = letterTemplateSchema.safeParse({ key: selectedKey, title, body, design });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    await save.mutateAsync(parsed.data);
    setEditing(false);
  };

  return (
    <Page
      title="Letter templates"
      description="Letterhead and wording"
      actions={
        <>
          <Button variant="ghost" onClick={() => setPreviewOpen(!isPreviewOpen)}>
            {isPreviewOpen ? <EyeOff size={15} /> : <Eye size={15} />}
            {isPreviewOpen ? "Hide preview" : "Show preview"}
          </Button>
          <Button variant="outline" onClick={toggleHistory}>
            <History size={15} /> {isHistoryOpen ? "Hide history" : "Version history"}
          </Button>
          {isAdmin &&
            (isEditing ? (
              <>
                <Button variant="ghost" disabled={!isDirty || save.isPending} onClick={reset}>
                  <RotateCcw size={15} /> Undo changes
                </Button>
                <Button
                  variant="ghost"
                  disabled={save.isPending}
                  onClick={() => {
                    reset();
                    setEditing(false);
                  }}
                >
                  <X size={15} /> Cancel
                </Button>
                <Button variant="primary" loading={save.isPending} disabled={!isDirty} onClick={submit}>
                  <Save size={15} /> Save as new version
                </Button>
              </>
            ) : (
              <Button variant="primary" onClick={() => setEditing(true)}>
                <Pencil size={15} /> Edit
              </Button>
            ))}
        </>
      }
    >
      {/* ---------- which letter ---------- */}
      <div className="flex flex-wrap items-end gap-4">
        <FieldShell id="letter-key" label="Letter" className="w-[280px]">
          <Select
            id="letter-key"
            value={selectedKey}
            onValueChange={(value) => select(value as LetterKey)}
            options={LETTER_OPTIONS}
          />
        </FieldShell>
        <p className="pb-2 text-xs text-muted" aria-live="polite">
          {isLoading ? "Loading template…" : `Version ${template.version}`}
          {isDirty && <span className="ml-2 font-semibold text-brand">Unsaved changes</span>}
        </p>
      </div>

      {/* ---------- which letterhead ---------- */}
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-ink-2">Letterhead design</h2>
          <p className="text-xs text-muted">
            {isEditing
              ? "Pick a design; the preview follows it straight away."
              : `${LETTER_DESIGNS[design].name} — ${LETTER_DESIGNS[design].summary}`}
          </p>
        </div>
        <ul className="flex flex-wrap gap-3">
          {DESIGN_KEYS.map((key) => (
            <li key={key}>
              <DesignChoice
                design={key}
                selected={design === key}
                disabled={!isEditing}
                onSelect={() => setDesign(key)}
              />
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- the letter ---------- */}
      <div className={cn("grid grid-cols-1 items-start gap-5", isPreviewOpen && "xl:grid-cols-2")}>
        <div className="flex flex-col gap-4">
          <FieldShell id="letter-title" label="Title" required error={error}>
            <TextInput id="letter-title" kind="text" value={title} onValueChange={setTitle} disabled={!isEditing} />
          </FieldShell>

          <LetterBlockEditor
            blocks={blocks}
            onChange={setBlocks}
            placeholders={PLACEHOLDERS[selectedKey]}
            disabled={!isEditing}
          />

          {!isBodyEditableInFull && (
            <p className="rounded-2xl bg-canvas/60 p-4 text-xs text-muted ring-1 ring-line">
              The employee block at the top{selectedKey === LETTER_KEYS.offer ? ", the compensation table" : ""} and the
              signature rows are laid out by the letter itself and are not edited here.
            </p>
          )}

          {isHistoryOpen && (
            <div className="rounded-2xl bg-canvas/60 p-4 ring-1 ring-line">
              <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-2">Version history</h3>
              {history.isLoading && <p className="mt-3 text-xs text-muted">Loading…</p>}
              {!history.isLoading && (history.data ?? []).length === 0 && (
                <p className="mt-3 text-xs text-muted">Nothing saved yet; the built-in wording is in use.</p>
              )}
              <ul className="mt-3 flex flex-col gap-2">
                {(history.data ?? []).map((version) => (
                  <li key={version._id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-ink">
                      Version {version.version}
                      {version.isCurrent && <span className="ml-2 text-brand">current</span>}
                    </span>
                    <span className="text-muted">
                      {LETTER_DESIGNS[(version.design as DesignKey) ?? "wave"]?.name ?? "—"} ·{" "}
                      {version.updatedBy?.email ?? "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!isAdmin && <p className="text-xs text-muted">Only an admin can change a letter&apos;s wording.</p>}
        </div>

        {isPreviewOpen && (
          <LetterPreview
            letterKey={selectedKey}
            design={design}
            title={title}
            body={body}
            version={template.version}
          />
        )}
      </div>
    </Page>
  );
}

/* ---------- design picker ---------- */

/** One card in the design gallery: the letterhead's art at thumbnail size. */
function DesignChoice({
  design,
  selected,
  disabled,
  onSelect,
}: {
  design: DesignKey;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  const { name, summary } = LETTER_DESIGNS[design];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={`${name} — ${summary}`}
      title={summary}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "group relative flex w-[132px] flex-col gap-2 rounded-2xl bg-canvas/60 p-2 text-left ring-1 ring-line transition-[box-shadow,opacity] duration-200",
        selected ? "ring-2 ring-brand" : "hover:ring-brand-100",
        disabled && "cursor-default"
      )}
    >
      <span className="relative block overflow-hidden rounded-xl ring-1 ring-line">
        <DesignThumb design={design} />
        {selected && (
          <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-brand">
            <Check size={12} color="#ffffff" />
          </span>
        )}
      </span>
      <span className="px-1 pb-0.5 text-xs font-semibold text-ink">{name}</span>
    </button>
  );
}

/** The real sheet, scaled right down, so the gallery cannot drift from the letter. */
function DesignThumb({ design }: { design: DesignKey }) {
  const scale = 116 / 794;
  return (
    <span className="relative block bg-well" style={{ width: 116, height: Math.round(1123 * scale) }}>
      <span className="absolute left-0 top-0 block origin-top-left" style={{ width: 794, transform: `scale(${scale})` }}>
        <LetterSheetThumb design={design} />
      </span>
    </span>
  );
}

function LetterSheetThumb({ design }: { design: DesignKey }) {
  const { Frame } = LETTER_DESIGNS[design];
  return (
    <span className="relative block h-[1123px] w-[794px] overflow-hidden bg-[#ffffff]">
      <Frame />
    </span>
  );
}
