"use client";

/*
 * Turn whatever the admin picked — a PDF, a PNG or a JPG — into one A4 PNG
 * before it is uploaded, so every letter prints on the same kind of file.
 *
 * Why the browser does this: the letter is HTML, and both the screen and the
 * PDF export (html2canvas) can only draw a raster <img> under it. A PDF cannot
 * sit behind the words, and the server has no PDF renderer, so the first page
 * is drawn here with pdf.js, which is loaded only when a PDF is actually picked.
 *
 * Word files are not converted here. A browser-side Word renderer
 * (docx-preview) was tried against the real company letterhead and misplaced
 * its floating shapes and text boxes, so a .docx is refused with the one step
 * that gives an exact result: Save As PDF in Word, then upload the PDF.
 *
 * "Fit": the picture is scaled to fill an A4 page. An A4-shaped picture fills
 * it exactly; any other shape keeps its proportions, sits at the top (where a
 * masthead belongs) and centred across, on white.
 */

/** A4 at 200 dpi: sharper than the 2x capture the PDF export takes of the sheet. */
const PAGE = { width: 1654, height: 2339 } as const;
const A4_RATIO = PAGE.width / PAGE.height;

/** What the admin may pick. Anything larger is refused before it is read. */
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
/** The stored image stays under the letterheads module's 5 MB limit. */
const MAX_OUTPUT_BYTES = 4.8 * 1024 * 1024;

const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/* .docx/.doc are offered so the admin who picks one is told what to do, not silently filtered out */
export const LETTERHEAD_PICK_ACCEPT = `.pdf,.png,.jpg,.jpeg,.docx,.doc,application/pdf,image/png,image/jpeg,${DOCX_TYPE},application/msword`;

export class LetterheadImageError extends Error {}

type Source = { image: CanvasImageSource; width: number; height: number; notes: string[] };

const extensionOf = (name: string) => (name.includes(".") ? (name.split(".").pop() ?? "") : "").toLowerCase();

const isPdf = (file: File) => file.type === "application/pdf" || extensionOf(file.name) === "pdf";
const isDocx = (file: File) => file.type === DOCX_TYPE || extensionOf(file.name) === "docx";
const isLegacyWord = (file: File) => file.type === "application/msword" || extensionOf(file.name) === "doc";
const isImage = (file: File) =>
  ["image/png", "image/jpeg"].includes(file.type) || ["png", "jpg", "jpeg"].includes(extensionOf(file.name));

/** The first page of a PDF, drawn at the size the A4 page needs. */
async function fromPdf(file: File): Promise<Source> {
  /*
   * pdf.js normally runs in a Web Worker loaded from a URL, which depends on
   * how the bundler copies the worker file. One page, once, at upload time
   * does not need a thread of its own, so the worker module is imported like
   * any other chunk and pdf.js runs it on the main thread instead.
   */
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs")]);
  const scope = globalThis as typeof globalThis & { pdfjsWorker?: unknown };
  scope.pdfjsWorker ??= worker;

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let document;
  try {
    document = await task.promise;
  } catch (failure) {
    const locked = failure instanceof Error && failure.name === "PasswordException";
    throw new LetterheadImageError(
      locked ? `${file.name} is password-protected; save it without a password and try again` : `${file.name} could not be read as a PDF`
    );
  }

  try {
    const page = await document.getPage(1);
    const unit = page.getViewport({ scale: 1 });
    // enough pixels to cover the A4 page in either direction
    const scale = Math.max(PAGE.width / unit.width, PAGE.height / unit.height);
    const viewport = page.getViewport({ scale });

    const canvas = window.document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport, background: "#ffffff" }).promise;

    const notes = document.numPages > 1 ? [`The PDF has ${document.numPages} pages; only the first is used.`] : [];
    return { image: canvas, width: canvas.width, height: canvas.height, notes };
  } finally {
    // frees the document and its main-thread worker
    void task.destroy();
  }
}

async function fromImage(file: File): Promise<Source> {
  try {
    const bitmap = await createImageBitmap(file);
    return { image: bitmap, width: bitmap.width, height: bitmap.height, notes: [] };
  } catch {
    throw new LetterheadImageError(`${file.name} could not be read as an image`);
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * The picked file as an A4 image ready for the letterheads upload, plus
 * anything the admin should know about how it was fitted.
 */
export async function toLetterheadImage(file: File): Promise<{ file: File; notes: string[] }> {
  if (isDocx(file) || isLegacyWord(file)) {
    throw new LetterheadImageError(
      `${file.name} is a Word file. In Word, use File → Save As → PDF (or Export → Create PDF), then upload the PDF so the letterhead comes out exactly as designed.`
    );
  }
  if (!isPdf(file) && !isImage(file)) {
    throw new LetterheadImageError(`${file.name} — pick a PDF, PNG or JPG`);
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new LetterheadImageError(`${file.name} is larger than 20 MB`);
  }

  const source = isPdf(file) ? await fromPdf(file) : await fromImage(file);
  const notes = [...source.notes];

  const canvas = document.createElement("canvas");
  canvas.width = PAGE.width;
  canvas.height = PAGE.height;
  const context = canvas.getContext("2d");
  if (!context) throw new LetterheadImageError("This browser cannot prepare the image");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, PAGE.width, PAGE.height);
  context.imageSmoothingQuality = "high";

  const ratio = source.width / source.height;
  if (Math.abs(ratio - A4_RATIO) / A4_RATIO <= 0.03) {
    // A4 already, give or take rounding: fill the page
    context.drawImage(source.image, 0, 0, PAGE.width, PAGE.height);
  } else {
    // keep the proportions: as large as fits, at the top, centred across
    const scale = Math.min(PAGE.width / source.width, PAGE.height / source.height);
    const width = source.width * scale;
    const height = source.height * scale;
    context.drawImage(source.image, (PAGE.width - width) / 2, 0, width, height);
    notes.push(
      `It was ${source.width} × ${source.height}, not A4-shaped, so it was fitted inside the page with white space ${
        width < PAGE.width ? "at the sides" : "at the bottom"
      }.`
    );
  }
  if ("close" in source.image && typeof source.image.close === "function") source.image.close();

  const stem = file.name.replace(/\.[^.]+$/, "") || "letterhead";
  const png = await toBlob(canvas, "image/png");
  if (png && png.size <= MAX_OUTPUT_BYTES) {
    return { file: new File([png], `${stem}.png`, { type: "image/png" }), notes };
  }
  // a photographic letterhead can be too large as PNG; JPG keeps it under the limit
  for (const quality of [0.92, 0.85, 0.75]) {
    const jpg = await toBlob(canvas, "image/jpeg", quality);
    if (jpg && jpg.size <= MAX_OUTPUT_BYTES) return { file: new File([jpg], `${stem}.jpg`, { type: "image/jpeg" }), notes };
  }
  throw new LetterheadImageError("The letterhead is still larger than 5 MB after fitting; simplify it and try again");
}
