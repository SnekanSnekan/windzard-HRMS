"use client";

import { useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown, Eye, Plus, EyeOff, FileText, Loader2, Paperclip, UploadCloud, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { notify } from "@/lib/toast";
import { fileLabel, uploadFiles, type StorageModule } from "@/lib/uploads";
import { useResolvedFileUrls } from "@/lib/file-url";
import { acceptForModule, uploadRejection } from "@/lib/upload-limits";
import { isRealFile, useFilePreview } from "@/ui/file-dialog";
import { kinds, type FieldKind } from "@/fields/kinds";
import { DatePicker } from "@/ui/date-picker";

/*
 * antdOverride.css forces `input, select { height; width; padding-left }` with
 * !important while legacy CSS is loaded, so every control draws its chrome on a
 * wrapper and keeps the native element transparent.
 */
const chrome =
  "flex min-h-10 w-full items-center rounded-xl bg-surface px-3 text-[13px] ring-1 ring-input transition-shadow focus-within:ring-2 focus-within:ring-brand-100 has-[[aria-invalid=true]]:ring-brand";

/* ---------- field shell: label, hint, error ---------- */

type FieldShellProps = {
  id: string;
  label: ReactNode;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function FieldShell({ id, label, required, error, hint, className, children }: FieldShellProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-medium text-ink-2">
        {label}
        {required && <span className="ml-0.5 text-brand">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-brand">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/* ---------- text input (FFR-aware) ---------- */

type TextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type"> & {
  kind: FieldKind;
  value: string;
  onValueChange: (value: string) => void;
  invalid?: boolean;
};

export function TextInput({ kind, value, onValueChange, invalid, className, id, ...props }: TextInputProps) {
  /*
   * Declared before the calendar branch below, not inside the password one:
   * a hook after an early return would run on some renders and not others.
   */
  const [revealed, setRevealed] = useState(false);

  // every date, datetime and month field is a calendar picker (same value formats as the native inputs)
  if (kind === "date" || kind === "datetime" || kind === "month") {
    return (
      <DatePicker
        id={id}
        name={props.name}
        kind={kind}
        value={value}
        onValueChange={onValueChange}
        min={typeof props.min === "string" ? props.min : undefined}
        max={typeof props.max === "string" ? props.max : undefined}
        invalid={invalid}
        disabled={props.disabled}
        placeholder={props.placeholder}
        className={className}
      />
    );
  }
  const rule = kinds[kind];
  const isPassword = kind === "password";
  return (
    <div className={cn(chrome, className)}>
      <input
        id={id}
        type={isPassword && revealed ? "text" : rule.type}
        inputMode={rule.inputMode}
        // With a filter, cap after filtering so a pasted "98765-43210" keeps all 10 digits
        maxLength={rule.filter ? undefined : rule.maxLength}
        value={value}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onChange={(event) => {
          const raw = event.target.value;
          const next = rule.filter ? rule.filter(raw).slice(0, rule.maxLength) : raw;
          onValueChange(next);
        }}
        className="min-w-0 flex-1 border-0 bg-transparent py-2 text-ink outline-none placeholder:text-subtle"
        {...props}
      />
      {/*
        Show / hide, for every password box a field config produces — the user
        form's among them, which had no way to check what was being typed.

        The auth screens have their own PasswordInput: it wraps the shadcn
        `Input`, whose chrome is its own, while this draws inside the wrapper
        every other field here uses. Sharing one component would mean one of
        the two looking out of place on its own screen, so the toggle is
        repeated and the inputs are not.

        `tabIndex={-1}` keeps Tab going from the password straight to the next
        field, as it did before; the button is still reachable by click and is
        announced by its label.
      */}
      {isPassword && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setRevealed((shown) => !shown)}
          aria-label={revealed ? "Hide password" : "Show password"}
          aria-pressed={revealed}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted outline-none hover:bg-well hover:text-ink focus-visible:ring-2 focus-visible:ring-brand-100"
        >
          {revealed ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}

/* ---------- textarea ---------- */

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> & {
  value: string;
  onValueChange: (value: string) => void;
  invalid?: boolean;
};

export function TextArea({ value, onValueChange, invalid, className, ...props }: TextAreaProps) {
  return (
    <textarea
      value={value}
      aria-invalid={invalid || undefined}
      maxLength={kinds.notes.maxLength}
      onChange={(event) => onValueChange(event.target.value)}
      className={cn(
        "min-h-24 w-full rounded-xl bg-surface px-3 py-2 text-[13px] text-ink outline-none ring-1 ring-input placeholder:text-subtle focus:ring-2 focus:ring-brand-100 aria-invalid:ring-brand",
        className
      )}
      {...props}
    />
  );
}

/* ---------- select (Base UI) ---------- */

export type SelectOption = { value: string; label: string };

type SelectProps = {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  /** an "Add …" button pinned under the options (e.g. create a department without leaving the form) */
  onAdd?: () => void;
  addLabel?: string;
};

export function Select({ id, value, onValueChange, options, placeholder = "Select", invalid, disabled, className, onAdd, addLabel = "Add new" }: SelectProps) {
  const selected = options.find((option) => option.value === value);
  const [open, setOpen] = useState(false);
  return (
    <BaseSelect.Root
      value={value || null}
      onValueChange={(next) => onValueChange((next as string | null) ?? "")}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
    >
      <BaseSelect.Trigger
        id={id}
        aria-invalid={invalid || undefined}
        className={cn(chrome, "justify-between gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-100 aria-invalid:ring-brand data-[disabled]:opacity-50 data-[popup-open]:ring-2 data-[popup-open]:ring-brand-100", className)}
      >
        <BaseSelect.Value className={cn("truncate", !selected && "text-subtle")}>
          {() => selected?.label ?? placeholder}
        </BaseSelect.Value>
        <BaseSelect.Icon className="text-muted">
          <ChevronDown size={14} />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-[60] outline-none">
          <BaseSelect.Popup className="wz-app max-h-72 min-w-[var(--anchor-width)] overflow-y-auto rounded-2xl bg-surface p-1 text-[13px] shadow-xl ring-1 ring-line">
            {options.length === 0 && <p className="px-3 py-2 text-muted">No options</p>}
            {options.map((option) => (
              <BaseSelect.Item
                key={option.value}
                value={option.value}
                className="flex cursor-default items-center justify-between gap-3 rounded-xl px-3 py-2 outline-none data-[highlighted]:bg-well data-[selected]:font-medium"
              >
                <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                <BaseSelect.ItemIndicator>
                  <Check size={14} className="text-brand" />
                </BaseSelect.ItemIndicator>
              </BaseSelect.Item>
            ))}
            {onAdd && (
              <div className="sticky -bottom-1 -mx-1 -mb-1 mt-1 border-t border-line bg-surface p-1">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onAdd();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-brand outline-none hover:bg-brand-50 focus-visible:bg-brand-50"
                >
                  <Plus size={14} aria-hidden="true" />
                  {addLabel}
                </button>
              </div>
            )}
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

/* ---------- multi select (antd Select mode="multiple") ---------- */

type MultiSelectProps = Omit<SelectProps, "value" | "onValueChange"> & {
  value: string[];
  onValueChange: (value: string[]) => void;
};

export function MultiSelect({ id, value, onValueChange, options, placeholder = "Select", invalid, disabled, className }: MultiSelectProps) {
  const labels = value.map((item) => options.find((option) => option.value === item)?.label ?? item);
  return (
    <BaseSelect.Root multiple value={value} onValueChange={(next) => onValueChange((next as string[]) ?? [])} disabled={disabled}>
      <BaseSelect.Trigger
        id={id}
        aria-invalid={invalid || undefined}
        className={cn(chrome, "h-auto min-h-10 justify-between gap-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-100 aria-invalid:ring-brand data-[disabled]:opacity-50 data-[popup-open]:ring-2 data-[popup-open]:ring-brand-100", className)}
      >
        <BaseSelect.Value className="flex min-w-0 flex-wrap gap-1">
          {() =>
            labels.length === 0 ? (
              <span className="text-subtle">{placeholder}</span>
            ) : (
              labels.map((label, index) => (
                <span key={`${label}-${index}`} className="rounded-full bg-well px-2 py-0.5 text-xs text-ink">
                  {label}
                </span>
              ))
            )
          }
        </BaseSelect.Value>
        <BaseSelect.Icon className="shrink-0 text-muted">
          <ChevronDown size={14} />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-[60] outline-none">
          <BaseSelect.Popup className="wz-app max-h-72 min-w-[var(--anchor-width)] overflow-y-auto rounded-2xl bg-surface p-1 text-[13px] shadow-xl ring-1 ring-line">
            {options.length === 0 && <p className="px-3 py-2 text-muted">No options</p>}
            {options.map((option) => (
              <BaseSelect.Item
                key={option.value}
                value={option.value}
                className="flex cursor-default items-center justify-between gap-3 rounded-xl px-3 py-2 outline-none data-[highlighted]:bg-well data-[selected]:font-medium"
              >
                <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                <BaseSelect.ItemIndicator>
                  <Check size={14} className="text-brand" />
                </BaseSelect.ItemIndicator>
              </BaseSelect.Item>
            ))}
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

/* ---------- files (antd Upload.Dragger → uploaded URLs) ---------- */

type FileFieldProps = {
  id: string;
  value: string[];
  onValueChange: (value: string[]) => void;
  /** verbatim dragger text from the legacy form */
  prompt?: string;
  multiple?: boolean;
  invalid?: boolean;
  /** Which module these files belong to; decides bucket and key prefix. */
  module?: StorageModule;
};

/**
 * Uploads as soon as files are picked, so the form value is always a list of
 * stored references — Supabase keys under the new driver, Firebase URLs under
 * the old one. Either way the shape the form submits is unchanged.
 */
export function FileField({ id, value, onValueChange, prompt = "Click To Upload or Drag Your Files Here", multiple = true, invalid, module = "tasks" }: FileFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  // already-stored files need resolving before they can be linked
  const { urls } = useResolvedFileUrls(value);

  const add = async (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    if (picked.length === 0) return;

    /*
     * Refuse a file this module will not take rather than sending it first.
     * The server re-checks size, extension AND media type
     * (src/server/storage/service.ts) and is still the authority; this only
     * saves the upload and gives a message that names the file and the reason.
     *
     * Type was not checked here before, only size, so picking a .zip or an
     * .mp4 uploaded the whole thing and came back with the API's 415 — after
     * the wait, with no indication of which file was wrong.
     */
    const chosen = multiple ? picked : picked.slice(0, 1);
    const refused = chosen.map((file) => [file, uploadRejection(file, module)] as const).filter(([, reason]) => reason);
    if (refused.length > 0) {
      notify.error(new Error(refused.map(([, reason]) => reason).join("; ")));
      if (refused.length === chosen.length) return;
    }
    const rejected = new Set(refused.map(([file]) => file));
    const allowed = chosen.filter((file) => !rejected.has(file));

    setUploading(true);
    try {
      // demo mode: a job image is opened on the public page, where a blob: URL from this tab would be dead
      const urls = await uploadFiles(allowed, { module, durable: module === "job-posts" });
      onValueChange(multiple ? [...value, ...urls] : urls);
    } catch (error) {
      notify.error(error);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void add(event.dataTransfer.files);
        }}
        aria-invalid={invalid || undefined}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-subtle bg-canvas px-4 py-6 text-center text-[13px] text-ink-2 transition-colors hover:border-brand aria-invalid:border-brand",
          dragging && "border-brand bg-brand-50"
        )}
      >
        {uploading ? <Loader2 size={18} className="animate-spin text-brand" /> : <UploadCloud size={18} className="text-muted" />}
        <span>{uploading ? "Uploading…" : prompt}</span>
        <input
          id={id}
          type="file"
          multiple={multiple}
          accept={acceptForModule(module)}
          className="sr-only"
          onChange={(event) => {
            void add(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((url, index) => (
            <li key={url} className="flex items-center gap-1.5 rounded-full bg-well py-1 pl-3 pr-1 text-xs">
              <Paperclip size={12} className="text-muted" />
              {urls[url] ? (
                <a href={urls[url] as string} target="_blank" rel="noopener noreferrer" className="max-w-40 truncate text-ink hover:text-brand">
                  {fileLabel(url, index)}
                </a>
              ) : (
                // not resolved yet, or not permitted: show the name without a dead link
                <span className="max-w-40 truncate text-ink-2">{fileLabel(url, index)}</span>
              )}
              <button
                type="button"
                aria-label="Remove file"
                onClick={() => onValueChange(value.filter((item) => item !== url))}
                className="flex size-5 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-brand"
              >
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Table cell for stored file URLs (legacy "Files" column: one icon per file).
 * An icon opens the file in a preview dialog, which carries the Download
 * button; rows holding a legacy placeholder instead of a URL show "-", since
 * there is no file there to open.
 */
export function FileLinks({ files }: { files?: string[] | null }) {
  const preview = useFilePreview();
  const real = (files ?? []).filter(isRealFile);
  if (real.length === 0) return <span className="text-subtle">-</span>;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {real.map((url, index) => (
        <button
          key={`${url}-${index}`}
          type="button"
          title={fileLabel(url, index)}
          aria-label={`Open ${fileLabel(url, index)}`}
          onClick={(event) => {
            event.stopPropagation();
            preview.open(url);
          }}
          className="flex size-7 items-center justify-center rounded-full bg-well text-ink-2 hover:bg-brand-50 hover:text-brand"
        >
          <FileText size={13} />
        </button>
      ))}
      {preview.dialog}
    </span>
  );
}
