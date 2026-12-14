"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Eye, EyeOff, History, ImageUp, Pencil, RotateCcw, Save, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { uploadRejection } from "@/lib/upload-limits";
import { uploadFiles } from "@/lib/uploads";
import { Button } from "@/ui/button";
import { Page } from "@/ui/page";
import { FieldShell, Select, TextInput } from "@/ui/form-controls";
import { useCanAny } from "@/features/rbac/use-permissions";
import { DESIGN_KEYS, LETTER_DESIGNS, type DesignKey } from "./designs";
import { LetterPreview } from "./letter-preview";
import { LETTER_KEYS, LETTER_LABELS, PLACEHOLDERS, type LetterKey } from "./template";
import { letterTemplateSchema } from "./template-schemas";
import { LetterBlockEditor } from "./letter-block-editor";
import {
  CUSTOM_DESIGN,
  LETTERHEAD_MARGINS,
  newLetterhead,
  sameLetterhead,
  type Letterhead,
  type MarginKey,
} from "./letterhead";
import { UploadedLetterhead } from "./uploaded-letterhead";
import { LETTERHEAD_PICK_ACCEPT, LetterheadImageError, toLetterheadImage } from "./letterhead-image";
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
 * Beside the four built-in designs an admin may upload the company's own
 * letterhead (a PDF, PNG or JPG, turned into one A4 image in the browser; see
 * letterhead-image.ts) and set the margins that keep the words clear of its
 * masthead and footer.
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

/** The template's design, read as the page uses it: one of the four, or "custom". */
const designFrom = (template: { design?: string }) =>
  template.design === CUSTOM_DESIGN ? CUSTOM_DESIGN : ((template.design as DesignKey) ?? "wave");

const designLabel = (design: string) =>
  design === CUSTOM_DESIGN ? "Uploaded letterhead" : (LETTER_DESIGNS[design as DesignKey]?.name ?? "—");

const LETTER_OPTIONS = [LETTER_KEYS.joining, LETTER_KEYS.completion, LETTER_KEYS.offer, LETTER_KEYS.relieving].map(
  (key) => ({ value: key, label: LETTER_LABELS[key] })
);

export function LetterTemplatesPage() {
  // saving a version is POST /api/letter-templates: LT-TPL create or edit
  const canEdit = useCanAny(["LT-TPL:edit", "LT-TPL:create"]);
  const selectedKey = useLetterUIStore((state) => state.selectedKey);
  const select = useLetterUIStore((state) => state.select);
  // read-only without edit access, even if a previous session left the editor open
  const isEditing = useLetterUIStore((state) => state.isEditing) && canEdit;
  const setEditing = useLetterUIStore((state) => state.setEditing);
  const isHistoryOpen = useLetterUIStore((state) => state.isHistoryOpen);
  const toggleHistory = useLetterUIStore((state) => state.toggleHistory);
  const isPreviewOpen = useLetterUIStore((state) => state.isPreviewOpen);
  const setPreviewOpen = useLetterUIStore((state) => state.setPreviewOpen);

  const { template, isLoading } = useLetterTemplate(selectedKey);
  const history = useLetterTemplateHistory(selectedKey, isHistoryOpen);
  const save = useSaveLetterTemplate();

  const [title, setTitle] = useState(template.title);
  const [design, setDesign] = useState<string>(designFrom(template));
  const [letterhead, setLetterhead] = useState<Letterhead | null>(template.letterhead ?? null);
  const [blocks, setBlocks] = useState<Block[]>(() => blocksFrom(template.body));
  const [error, setError] = useState<string>();
  const [letterheadError, setLetterheadError] = useState<string>();
  const [letterheadNote, setLetterheadNote] = useState<string>();
  const [isUploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  // follow the loaded template, except while an edit is in progress
  useEffect(() => {
    if (isEditing) return;
    setTitle(template.title);
    setDesign(designFrom(template));
    setLetterhead(template.letterhead ?? null);
    setBlocks(blocksFrom(template.body));
    setLetterheadError(undefined);
    setLetterheadNote(undefined);
  }, [template, isEditing]);

  const body = bodyFrom(blocks);
  // the two employee letters keep some structure outside the template
  const isBodyEditableInFull = selectedKey === LETTER_KEYS.joining || selectedKey === LETTER_KEYS.completion;
  const isCustom = design === CUSTOM_DESIGN;
  const isDirty =
    isEditing &&
    (title !== template.title ||
      design !== designFrom(template) ||
      (isCustom && !sameLetterhead(letterhead, template.letterhead)) ||
      !sameBody(body, template.body));

  const reset = () => {
    setTitle(template.title);
    setDesign(designFrom(template));
    setLetterhead(template.letterhead ?? null);
    setBlocks(blocksFrom(template.body));
    setError(undefined);
    setLetterheadError(undefined);
    setLetterheadNote(undefined);
  };

  /*
   * Upload the picked image and switch the letter to it. The file goes to
   * storage straight away, but the template only changes when it is saved.
   */
  const uploadLetterhead = async (picked: File) => {
    setLetterheadError(undefined);
    setUploading(true);
    try {
      // a PDF becomes its first page; anything not A4 is fitted onto an A4 page
      const { file, notes } = await toLetterheadImage(picked);
      const refused = uploadRejection(file, "letterheads");
      if (refused) throw new LetterheadImageError(refused);
      const [key] = await uploadFiles([file], { module: "letterheads", durable: true });
      setLetterheadNote(notes.length ? notes.join(" ") : undefined);
      setLetterhead((previous) => (previous ? { ...previous, file: key } : newLetterhead(key)));
      setDesign(CUSTOM_DESIGN);
    } catch (failure) {
      setLetterheadError(failure instanceof Error ? failure.message : "The letterhead could not be uploaded");
    } finally {
      setUploading(false);
    }
  };

  const chooseCustom = () => {
    if (letterhead?.file) setDesign(CUSTOM_DESIGN);
    else picker.current?.click();
  };

  const setMargin = (key: MarginKey, value: number) =>
    setLetterhead((previous) => (previous ? { ...previous, [key]: value } : previous));

  const submit = async () => {
    const parsed = letterTemplateSchema.safeParse({
      key: selectedKey,
      title,
      body,
      design,
      letterhead: isCustom ? letterhead : null,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === "letterhead") setLetterheadError(issue.message);
      else setError(issue?.message);
      return;
    }
    setError(undefined);
    setLetterheadError(undefined);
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
          {canEdit &&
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
              : isCustom
                ? "Uploaded letterhead — the company's own artwork"
                : `${LETTER_DESIGNS[design as DesignKey].name} — ${LETTER_DESIGNS[design as DesignKey].summary}`}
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
          {(isEditing || letterhead?.file) && (
            <li>
              <UploadChoice
                letterhead={letterhead}
                selected={isCustom}
                disabled={!isEditing}
                uploading={isUploading}
                onSelect={chooseCustom}
              />
            </li>
          )}
        </ul>

        <input
          ref={picker}
          type="file"
          className="hidden"
          accept={LETTERHEAD_PICK_ACCEPT}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void uploadLetterhead(file);
          }}
        />

        {letterheadError && (
          <p role="alert" className="text-xs text-brand">
            {letterheadError}
          </p>
        )}
        {letterheadNote && isCustom && <p className="text-xs text-muted">{letterheadNote}</p>}

        {isEditing && isCustom && letterhead && (
          <div className="flex flex-col gap-3 rounded-2xl bg-canvas/60 p-4 ring-1 ring-line">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted">
                Move the margins until the words in the preview sit clear of the letterhead&apos;s logo and footer.
              </p>
              <Button size="sm" variant="outline" loading={isUploading} onClick={() => picker.current?.click()}>
                {!isUploading && <ImageUp size={14} />}
                Replace image
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {(Object.keys(LETTERHEAD_MARGINS) as MarginKey[]).map((key) => {
                const { label, min, max } = LETTERHEAD_MARGINS[key];
                return (
                  <label key={key} className="flex flex-col gap-1.5 text-xs font-medium text-ink-2">
                    <span className="flex justify-between">
                      {label}
                      <span className="tabular-nums text-muted">{letterhead[key]} px</span>
                    </span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={2}
                      value={letterhead[key]}
                      onChange={(event) => setMargin(key, Number(event.target.value))}
                      className="accent-[var(--color-brand)]"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        )}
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
                      {designLabel(version.design ?? "wave")} ·{" "}
                      {version.updatedBy?.email ?? "—"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!canEdit && <p className="text-xs text-muted">You can view the templates; changing a letter&apos;s wording needs edit access to Letter templates.</p>}
        </div>

        {isPreviewOpen && (
          <LetterPreview
            letterKey={selectedKey}
            design={design}
            letterhead={isCustom ? letterhead : null}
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

/** The fifth card: the company's own letterhead, or the button that uploads one. */
function UploadChoice({
  letterhead,
  selected,
  disabled,
  uploading,
  onSelect,
}: {
  letterhead: Letterhead | null;
  selected: boolean;
  disabled?: boolean;
  uploading?: boolean;
  onSelect: () => void;
}) {
  const scale = 116 / 794;
  const label = letterhead?.file ? "Uploaded" : "Upload";
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={letterhead?.file ? "Uploaded letterhead" : "Upload a letterhead (PDF, PNG or JPG)"}
      title="Your own letterhead: PDF, PNG or JPG (from Word, save as PDF first)"
      disabled={disabled || uploading}
      onClick={onSelect}
      className={cn(
        "group relative flex w-[132px] flex-col gap-2 rounded-2xl bg-canvas/60 p-2 text-left ring-1 ring-line transition-[box-shadow,opacity] duration-200",
        selected ? "ring-2 ring-brand" : "hover:ring-brand-100",
        disabled && "cursor-default"
      )}
    >
      <span
        className="relative block overflow-hidden rounded-xl bg-well ring-1 ring-line"
        style={{ width: 116, height: Math.round(1123 * scale) }}
      >
        {letterhead?.file ? (
          <span className="absolute left-0 top-0 block origin-top-left" style={{ width: 794, height: 1123, transform: `scale(${scale})` }}>
            <UploadedLetterhead file={letterhead.file} />
          </span>
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-1.5 border-2 border-dashed border-line text-muted">
            <ImageUp size={20} />
            <span className="px-2 text-center text-[10px] leading-tight">PDF, PNG or JPG</span>
          </span>
        )}
        {uploading && (
          <span className="absolute inset-0 flex items-center justify-center bg-surface/70 text-[11px] font-medium text-ink">
            Preparing…
          </span>
        )}
        {selected && (
          <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-brand">
            <Check size={12} color="#ffffff" />
          </span>
        )}
      </span>
      <span className="px-1 pb-0.5 text-xs font-semibold text-ink">{label}</span>
    </button>
  );
}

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
