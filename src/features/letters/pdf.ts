/**
 * The legacy "Download" pipeline, unchanged: html2canvas screenshot of each
 * page node → PNG → jsPDF portrait A4 in mm. Uses the installed jspdf 2.5.1 and
 * html2canvas 1.4.1 (no new packages). html2canvas 1.4.1 cannot parse oklch(),
 * so the letter templates use hex colours only (blueprint §9.5).
 */
import { LETTER_PDF_NAME } from "./lib";

type Placement = "inset" | "full-bleed";

/**
 * inset: each node on its own page at (10, 10), 190 mm wide (offer + relieving letters).
 * full-bleed: one node at (0, 0), full page width (internship letters).
 */
export async function downloadLetterPdf(pages: HTMLElement[], placement: Placement) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const margin = placement === "inset" ? 10 : 0;
  const width = pdf.internal.pageSize.getWidth() - margin * 2;

  for (const [index, page] of pages.entries()) {
    const canvas = await html2canvas(page);
    const image = canvas.toDataURL("image/png");
    const { width: imageWidth, height: imageHeight } = pdf.getImageProperties(image);
    if (index > 0) pdf.addPage();
    pdf.addImage(image, "PNG", margin, margin, width, (imageHeight * width) / imageWidth);
  }

  pdf.save(LETTER_PDF_NAME);
}
