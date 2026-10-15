import { isDemoActive } from "@/lib/demo";

/**
 * Upload files and return their URLs, the contract every legacy form used
 * (helpers/fileUploadHandling.js → Firebase Storage). The URLs are what the API
 * stores in `files: string[]`.
 *
 * Demo mode never touches Firebase: files become in-memory object URLs that live
 * for the browser session.
 */
export async function uploadFiles(files: File[]): Promise<string[]> {
  if (files.length === 0) return [];
  if (isDemoActive()) return files.map((file) => URL.createObjectURL(file));
  const { uploadImagesAndReturnUrls } = await import("@/helpers/fileUploadHandling");
  return uploadImagesAndReturnUrls(files);
}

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
