/*
 * Writing a .csv the way a spreadsheet reads one.
 *
 * The first export in this app (ledger #48, /tasks) joined its cells with a
 * bare `row.join(",")`. That holds until a value contains a comma — and these
 * are remarks, job titles and addresses, so it does not hold. An unescaped
 * comma does not spoil one cell, it shifts every column after it on that row,
 * which nobody notices until the numbers have already been read. Hence one
 * implementation, here, for every table that offers an export.
 */

/** RFC 4180: a field containing a comma, quote or line break is quoted, and its quotes doubled. */
export const escapeCsvField = (field: string) =>
  /[",\r\n]/.test(field) ? `"${field.replaceAll('"', '""')}"` : field;

/** Rows of already-stringified cells into one file. CRLF, as RFC 4180 specifies. */
export const rowsToCsv = (rows: string[][]) => rows.map((row) => row.map(escapeCsvField).join(",")).join("\r\n");

/** Hand the file to the browser. */
export function downloadCsv(content: string, filename: string) {
  /*
   * The BOM is for Excel, which otherwise reads a UTF-8 .csv as the system
   * codepage and turns every accented name into mojibake. Everything else
   * ignores it.
   */
  const url = URL.createObjectURL(new Blob([`﻿${content}`], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  // in the document, because a detached <a> does not always trigger a download
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** `attendance-2026-11-02.csv` — the day it was taken, so two exports do not collide. */
export const datedFilename = (stem: string, on = new Date()) =>
  `${stem}-${on.getFullYear()}-${String(on.getMonth() + 1).padStart(2, "0")}-${String(on.getDate()).padStart(2, "0")}.csv`;
