"use client";

import { useState } from "react";
import { Download, ExternalLink, FileQuestion } from "lucide-react";

import { notify } from "@/lib/toast";
import { fileLabel, isRealFile as isRealFileRef } from "@/lib/file-ref";
import { useResolvedFileUrl } from "@/lib/file-url";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";

/*
 * One stored file, looked at before it is saved.
 *
 * The tables used to link each file with `<a href download target="_blank">`.
 * Two things were wrong with that: `download` is ignored on a cross-origin URL,
 * and every file here is cross-origin (they live in Firebase Storage), so the
 * link only ever dumped the file into a new tab — and a row carrying a legacy
 * placeholder instead of a URL ("required", "Nil") navigated to a 404.
 *
 * The cells now open this dialog, which shows the file and offers Download.
 */

const IMAGE_TYPES = ["jpg", "jpeg", "png", "gif", "webp", "avif", "bmp", "svg"];

/**
 * True for something that can actually be opened. Legacy rows store the strings
 * "required", "Nil", "true" and friends where a URL belongs, and those are not
 * files — demo `blob:` URLs, legacy Firebase `https:` URLs and Supabase
 * storage keys are.
 *
 * Re-exported from src/lib/file-ref so the many call sites that import it from
 * here keep working; that module is the single definition.
 */
export const isRealFile = isRealFileRef;

/** File extension, read off the decoded name so an encoded path still resolves. */
function extensionOf(url: string) {
  const name = fileLabel(url, 0);
  const fromName = name.includes(".") ? name.split(".").pop() : "";
  const fromUrl = url.split(/[?#]/)[0].split(".").pop() ?? "";
  return String(fromName || fromUrl).toLowerCase();
}

type Props = {
  /** the file to show; `null` keeps the dialog closed */
  url: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function FilePreviewDialog({ url, open, onOpenChange }: Props) {
  const [saving, setSaving] = useState(false);
  // an image that 404s or is blocked falls back to the "no preview" panel
  const [broken, setBroken] = useState(false);

  /*
   * `url` is the STORED value, which may be a Supabase key, a legacy Firebase
   * URL, or a demo blob:/data: URL. The resolver turns all three into
   * something openable — the hook runs unconditionally, before the early
   * return, because hooks must.
   */
  const { url: resolved, loading } = useResolvedFileUrl(url);

  if (!url) return null;

  const name = fileLabel(url, 0);
  const extension = extensionOf(url);
  const isImage = IMAGE_TYPES.includes(extension);
  const isPdf = extension === "pdf";

  /*
   * Saves the bytes rather than relying on the `download` attribute, which the
   * browser drops for a cross-origin URL. When the fetch is refused — storage
   * served without a CORS header — the file is handed to the browser in a tab,
   * which is the best that can be done from here.
   */
  const download = async () => {
    if (!resolved) return;
    setSaving(true);
    try {
      const response = await fetch(resolved);
      if (!response.ok) throw new Error(`The file could not be fetched (${response.status})`);
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = objectUrl;
      link.setAttribute("download", name);
      link.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      window.open(resolved, "_blank", "noopener,noreferrer");
      notify.info("Opened the file in a new tab — your browser will save it from there.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setBroken(false);
        onOpenChange(next);
      }}
      title={name}
      description={extension ? extension.toUpperCase() : undefined}
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button
            variant="outline"
            disabled={!resolved}
            onClick={() => resolved && window.open(resolved, "_blank", "noopener,noreferrer")}
          >
            <ExternalLink size={15} />
            Open in new tab
          </Button>
          <Button variant="primary" loading={saving} disabled={!resolved} onClick={download}>
            {!saving && <Download size={15} />}
            Download
          </Button>
        </>
      }
    >
      {loading && !resolved ? (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-well px-6 py-12 text-center">
          <p className="text-[13px] text-ink-2">Preparing the file…</p>
        </div>
      ) : isImage && resolved && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- a storage URL, not a known-size asset
        <img
          src={resolved}
          alt={name}
          onError={() => setBroken(true)}
          className="mx-auto max-h-[65vh] w-auto rounded-xl object-contain ring-1 ring-line"
        />
      ) : isPdf && resolved && !broken ? (
        <iframe src={resolved} title={name} className="h-[65vh] w-full rounded-xl bg-well ring-1 ring-line" />
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-well px-6 py-12 text-center">
          <FileQuestion size={28} className="text-muted" />
          <p className="text-[13px] text-ink-2">
            {!resolved
              ? "This file is not available, or you do not have permission to open it."
              : broken
                ? "This file could not be shown here."
                : "There is no preview for this kind of file."}
          </p>
          {resolved && <p className="text-xs text-muted">Download it, or open it in a new tab, to see it.</p>}
        </div>
      )}
    </Dialog>
  );
}

/**
 * Dialog plus the state a table cell needs to drive it: `open(url)` from a
 * cell's click handler, and render `dialog` once alongside the cells.
 */
export function useFilePreview() {
  const [url, setUrl] = useState<string | null>(null);
  return {
    open: (next: string) => setUrl(next),
    dialog: <FilePreviewDialog url={url} open={url !== null} onOpenChange={(next) => !next && setUrl(null)} />,
  };
}
