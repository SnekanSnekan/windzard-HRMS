"use client";

import { useResolvedFileUrl } from "@/lib/file-url";

/*
 * An uploaded letterhead, laid over the whole first A4 of a sheet.
 *
 * Stretched to exactly 794 x 1123 rather than `object-fit`, because the PDF
 * export (html2canvas) draws an <img> at its box size and does not honour
 * object-fit reliably; the editor asks for an A4-shaped image instead.
 *
 * `crossOrigin` matters for the download: the signed URL is on the storage
 * host, and without CORS the captured canvas would be tainted and the PDF
 * export would fail.
 */
export function UploadedLetterhead({ file }: { file: string }) {
  const { url } = useResolvedFileUrl(file);
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a signed, short-lived storage URL; next/image would proxy and cache it
    <img
      src={url}
      alt=""
      aria-hidden="true"
      crossOrigin={url.startsWith("data:") || url.startsWith("blob:") ? undefined : "anonymous"}
      draggable={false}
      className="pointer-events-none absolute left-0 top-0 h-[1123px] w-[794px] max-w-none select-none"
    />
  );
}
