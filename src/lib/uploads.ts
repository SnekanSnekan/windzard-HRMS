import { isDemoActive } from "@/lib/demo";

/**
 * Upload files and return their URLs, the contract every legacy form used
 * (helpers/fileUploadHandling.js → Firebase Storage). The URLs are what the API
 * stores in `files: string[]`.
 *
 * Demo mode never touches Firebase: files become in-memory object URLs that live
 * for the browser session.
 */
export async function uploadFiles(files: File[], options?: { durable?: boolean }): Promise<string[]> {
  if (files.length === 0) return [];
  if (isDemoActive()) {
    /*
     * A blob: URL belongs to the document that created it. That is fine for a
     * form whose attachment is read back on the same screen, but a candidate
     * uploads a resume on the public page and an admin opens it on another —
     * often in another tab — where that URL points at nothing. `durable` keeps
     * the bytes in the URL instead, so the file survives the trip (and the
     * demo store, which is JSON).
     */
    if (options?.durable) return Promise.all(files.map(readAsDataUrl));
    return files.map((file) => URL.createObjectURL(file));
  }
  const { uploadImagesAndReturnUrls } = await import("@/helpers/fileUploadHandling");
  return uploadImagesAndReturnUrls(files);
}

/** Demo only: the file itself as a data: URL. */
const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read that file"));
    reader.readAsDataURL(file);
  });

/** Last path segment of a stored file URL, for display. */
export function fileLabel(url: string, index: number) {
  if (url.startsWith("blob:")) return `File ${index + 1}`;
  try {
    const name = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
    return name.replace(/^.*%2F/, "").split("/").pop() || `File ${index + 1}`;
  } catch {
    return `File ${index + 1}`;
  }
}
