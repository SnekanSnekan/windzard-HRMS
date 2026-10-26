"use client";

import { useState } from "react";
import { Loader2, Trash2, UploadCloud } from "lucide-react";

import { cn } from "@/lib/cn";
import { notify } from "@/lib/toast";
import { uploadFiles } from "@/lib/uploads";
import { useResolvedFileUrl } from "@/lib/file-url";
import { formatMb, maxBytesForModule } from "@/lib/upload-limits";

type PhotoFieldProps = {
  id: string;
  value: string[];
  onValueChange: (value: string[]) => void;
  /** The user being edited. Honoured only for admins; otherwise the session's own id. */
  ownerId?: string;
};

/**
 * Passport-photo picker (legacy Upload.Dragger): images only, one file. The
 * stored photo stays in the value until it is removed, so an edit without a new
 * pick keeps it (ledger #34).
 */
export function PhotoField({ id, value, onValueChange, ownerId }: PhotoFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const { url: preview } = useResolvedFileUrl(value[0]);

  const add = async (list: FileList | null) => {
    const file = list?.[0];
    if (!file) return;
    // legacy beforeUpload checks and messages
    if (!file.type.startsWith("image/")) {
      notify.error(new Error("You can only upload image files."));
      return;
    }
    if (value.length >= 1 || (list?.length ?? 0) > 1) {
      notify.error(new Error("You can only upload 1 file."));
      return;
    }
    const maxBytes = maxBytesForModule("user-photos");
    if (file.size > maxBytes) {
      notify.error(new Error(`${file.name} (${formatMb(file.size)}) — larger than the ${formatMb(maxBytes)} limit`));
      return;
    }
    setUploading(true);
    try {
      onValueChange(await uploadFiles([file], { module: "user-photos", ownerId }));
    } catch (error) {
      notify.error(error);
    } finally {
      setUploading(false);
    }
  };

  const current = value[0];

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
      {current && (
        <div className="relative w-32 shrink-0 self-start overflow-hidden rounded-2xl bg-well ring-1 ring-line">
          {/* eslint-disable-next-line @next/next/no-img-element -- a storage URL, not a known-size asset */}
          <img src={preview ?? undefined} alt="User" className="aspect-3/4 w-full object-cover" />
          <button
            type="button"
            aria-label="Remove photo"
            title="Remove photo"
            onClick={() => onValueChange([])}
            className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-surface text-brand shadow ring-1 ring-line hover:bg-brand hover:text-white"
          >
            <Trash2 size={13} />
          </button>
        </div>
      )}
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
        className={cn(
          "flex min-h-28 flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-subtle bg-canvas px-4 py-6 text-center text-[13px] text-ink-2 transition-colors hover:border-brand",
          dragging && "border-brand bg-brand-50"
        )}
      >
        {uploading ? <Loader2 size={18} className="animate-spin text-brand" /> : <UploadCloud size={18} className="text-muted" />}
        <span>{uploading ? "Uploading…" : "Click To Upload or Drag Your Files Here"}</span>
        <input
          id={id}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            void add(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
    </div>
  );
}
