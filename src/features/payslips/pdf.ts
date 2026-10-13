/**
 * Legacy "Download" (PayslipViewForm.js:66-83): html2canvas → PNG → jsPDF
 * portrait A4 in mm, one full-width image from the top-left corner.
 *
 * The capture runs on an off-screen copy at A4 width (794px), so the PDF no
 * longer depends on the viewport or the dialog's scroll position. Both
 * libraries are already dependencies (html2canvas 1.4, jspdf 2.5) and are
 * loaded only on click. The template uses hex colours only, which html2canvas
 * 1.4 can parse (it cannot parse oklch).
 */
export async function downloadPdf(element: HTMLElement, filename: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);

  const stage = document.createElement("div");
  stage.className = "wz-app";
  stage.setAttribute("aria-hidden", "true");
  stage.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#ffffff";
  stage.appendChild(element.cloneNode(true));
  document.body.appendChild(stage);

  try {
    await Promise.all(
      [...stage.querySelectorAll("img")].map((img) =>
        img.complete ? Promise.resolve() : new Promise<void>((done) => img.addEventListener("load", () => done(), { once: true }))
      )
    );
    const canvas = await html2canvas(stage.firstElementChild as HTMLElement, { backgroundColor: "#ffffff", scale: 2, useCORS: true });
    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);

    pdf.save(filename);
  } finally {
    stage.remove();
  }
}
