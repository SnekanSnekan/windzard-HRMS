/** pdf.js ships its worker without types; it is only loaded, never called directly. */
declare module "pdfjs-dist/build/pdf.worker.min.mjs" {
  export const WorkerMessageHandler: unknown;
}
