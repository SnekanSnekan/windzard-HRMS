import { rowsToCsv } from "@/lib/csv";
import { EMPTY_DISPLAY, withoutPlaceholder } from "@/lib/display";
import type { TableColumn } from "./data-table";

/*
 * A DataTable's rows as a .csv.
 *
 * Nothing has to be described twice: a `TableColumn` already carries `value`,
 * the plain text the table sorts and searches on, so the export is the same
 * columns with the same headings in the same order. A column without `value`
 * is a rendered one — an icon, a set of buttons — and has no text to give.
 */

/*
 * On screen an absent value is a dash, which reads correctly there and is
 * wrong in a spreadsheet: "-" sorts, filters and charts as a value. A CSV says
 * "nothing here" with an empty cell. The legacy "Nil" / "null" placeholders go
 * the same way, so a column of them does not arrive looking like data.
 *
 * A cell whose real content is a lone "-" is blanked too. That is the table's
 * own empty marker, so it cannot be told apart from an absent one here.
 */
const cell = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return "";
  const real = withoutPlaceholder(value);
  const text = typeof real === "number" ? String(real) : real;
  return text === EMPTY_DISPLAY ? "" : text;
};

/** Columns that carry text; the rendered-only ones cannot be exported. */
export const exportableColumns = <T,>(columns: TableColumn<T>[]) => columns.filter((column) => column.value);

/** The whole file: the heading row, then one row per record. */
export function tableToCsv<T>(rows: T[], columns: TableColumn<T>[]) {
  const exported = exportableColumns(columns);
  return rowsToCsv([
    exported.map((column) => column.header),
    ...rows.map((row) => exported.map((column) => cell(column.value?.(row)))),
  ]);
}
