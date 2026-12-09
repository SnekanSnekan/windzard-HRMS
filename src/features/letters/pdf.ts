/**
 * The legacy "Download" pipeline: a raster screenshot of each page node → PNG →
 * jsPDF portrait A4 in mm, exactly as ViewInternshipLetter/page.js:16-33 and
 * EmployeeOfferLetterView.js:87-120 did it.
 *
 * Two deliberate departures from the legacy code, both recorded in the task
 * report:
 *  - html2canvas-pro instead of html2canvas 1.4.1 (blueprint §4b/§9.5): the old
 *    library cannot parse the `oklch()` colours Tailwind v4 emits.
 *  - the legacy call placed the image at its natural height and let anything
 *    past 297 mm fall off the sheet, which cut the contact bar and the note off
 *    every internship PDF. A page taller than A4 is now scaled down to fit, so
 *    the letter keeps its proportions and nothing is lost.
 */
import { LETTER_PDF_NAME } from "./lib";

type Placement = "inset" | "full-bleed";

/** Device-pixel ratio of the capture; 2 keeps the text crisp at A4. */
const SCALE = 2;

/**
 * inset: each node on its own page at (10, 10), 190 mm wide (offer + relieving letters).
 * full-bleed: one node at (0, 0), full page width (internship letters).
 */
export async function downloadLetterPdf(pages: HTMLElement[], placement: Placement) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const margin = placement === "inset" ? 10 : 0;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const boxWidth = pageWidth - margin * 2;
  const boxHeight = pageHeight - margin * 2;

  for (const [index, page] of pages.entries()) {
    const canvas = await html2canvas(page, { scale: SCALE, backgroundColor: "#ffffff", logging: false, useCORS: true });
    const image = canvas.toDataURL("image/png");
    const { width: imageWidth, height: imageHeight } = pdf.getImageProperties(image);

    // fit inside the printable box, keeping the aspect ratio, then centre it
    const ratio = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
    const width = imageWidth * ratio;
    const height = imageHeight * ratio;
    const x = (pageWidth - width) / 2;
    const y = placement === "full-bleed" ? (pageHeight - height) / 2 : margin;

    if (index > 0) pdf.addPage();
    pdf.addImage(image, "PNG", x, y, width, height);
  }

  pdf.save(LETTER_PDF_NAME);
}
