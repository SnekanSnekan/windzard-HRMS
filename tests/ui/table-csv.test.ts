/*
 * The CSV a DataTable writes, checked against the attendance columns it was
 * added for.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/ui/table-csv.test.ts
 *
 * Offline: the real column definitions and the writer. No server, no network,
 * no DOM (downloadCsv needs one and is not exercised here).
 *
 * `tableToCsv` reads `TableColumn.value`, the same accessor the table sorts
 * and searches on, so the file and the screen cannot describe different
 * columns. What is worth holding down is everything around that: the headings
 * and their order, cells that cannot break out of their column, and the
 * difference between "nothing here" and the dash the table prints to say so.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { exportableColumns, tableToCsv } from "@/ui/table-csv";
import { allAttendanceColumns, userAttendanceColumns } from "@/features/attendance/columns";
import type { TableColumn } from "@/ui/data-table";
import type { Attendance } from "@/features/attendance/types";

const record = (fields: Record<string, unknown> = {}) => ({ _id: "a1", ...fields }) as unknown as Attendance;

const lines = (csv: string) => csv.split("\r\n");
const cells = (line: string) => {
  const out: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { out.push(field); field = ""; }
    else field += char;
  }
  out.push(field);
  return out;
};

describe("the attendance columns come out as the attendance columns", () => {
  test("the heading row is the table's headings, in the table's order", () => {
    const header = cells(lines(tableToCsv([], allAttendanceColumns))[0]);
    assert.deepEqual(header, allAttendanceColumns.map((column) => column.header));
    // the ones the legacy screen showed, so a drift here is visible
    assert.ok(header.includes("User Code"));
    assert.ok(header.includes("OfficeIn"));
    assert.ok(header.includes("Work Hours"));
  });

  test("a record becomes a row under those headings", () => {
    const csv = tableToCsv(
      [record({ date: "2026-11-02", user: { userCode: "WZ-7", email: "ravi@x.com" }, totalWorkingHours: "08:15" })],
      allAttendanceColumns
    );
    const header = cells(lines(csv)[0]);
    const row = cells(lines(csv)[1]);
    assert.equal(lines(csv).length, 2);
    assert.equal(row.length, header.length, "every heading has a cell under it");
    assert.equal(row[header.indexOf("User Code")], "WZ-7");
    assert.equal(row[header.indexOf("User")], "ravi@x.com");
    assert.equal(row[header.indexOf("Work Hours")], "08:15");
  });

  test("both attendance views export, and they differ as the screens do", () => {
    const all = exportableColumns(allAttendanceColumns).map((column) => column.header);
    const perUser = exportableColumns(userAttendanceColumns).map((column) => column.header);
    assert.ok(all.includes("User Code"), "the admin list carries the user code");
    assert.ok(!perUser.includes("User Code"), "the per-user list does not");
    for (const columns of [allAttendanceColumns, userAttendanceColumns]) {
      assert.equal(exportableColumns(columns).length, columns.length, "every attendance column has a value");
    }
  });
});

describe("a column with nothing to give is left out", () => {
  const columns: TableColumn<{ name: string }>[] = [
    { id: "name", header: "Name", value: (row) => row.name },
    { id: "actions", header: "Action", cell: () => null },
  ];

  test("a rendered-only column is not exported", () => {
    assert.deepEqual(exportableColumns(columns).map((column) => column.id), ["name"]);
    assert.equal(lines(tableToCsv([{ name: "Ravi" }], columns))[0], "Name");
  });
});

describe("values cannot break out of their column", () => {
  const columns: TableColumn<{ note: string }>[] = [
    { id: "note", header: "Note", value: (row) => row.note },
    { id: "after", header: "After", value: () => "next" },
  ];
  const row = (note: string) => cells(lines(tableToCsv([{ note }], columns))[1]);

  test("a comma does not shift the column after it", () => {
    assert.deepEqual(row("Chennai, Tamil Nadu"), ["Chennai, Tamil Nadu", "next"]);
  });

  test("a quote survives, doubled", () => {
    assert.deepEqual(row('said "yes"'), ['said "yes"', "next"]);
  });

  test("a line break stays inside the cell", () => {
    const csv = tableToCsv([{ note: "line one\nline two" }], columns);
    assert.equal(csv.split("\r\n").length, 2, "one record, even though it spans two lines");
    assert.ok(csv.includes('"line one\nline two"'));
  });

  /*
   * The sensitivity check: without it the three above would also pass against
   * a writer that quoted everything, which would be a different bug.
   */
  test("a plain value is not quoted", () => {
    assert.ok(tableToCsv([{ note: "plain" }], columns).includes("\r\nplain,next"));
  });
});

describe("empty cells are empty, not dashes", () => {
  const header = allAttendanceColumns.map((column) => column.header);
  const valueOf = (fields: Record<string, unknown>, column: string) =>
    cells(lines(tableToCsv([record(fields)], allAttendanceColumns))[1])[header.indexOf(column)];

  test("an absent value is blank", () => {
    assert.equal(valueOf({}, "IP Address"), "");
    assert.equal(valueOf({}, "Status"), "");
  });

  test("the table's own dash does not reach the spreadsheet", () => {
    const perUserHeader = userAttendanceColumns.map((column) => column.header);
    const row = cells(lines(tableToCsv([record({})], userAttendanceColumns))[1]);
    // userAttendanceColumns writes "-" itself for a missing user and work hours
    assert.equal(row[perUserHeader.indexOf("User")], "");
    assert.equal(row[perUserHeader.indexOf("Work Hours")], "");
  });

  test("the legacy Nil placeholders are blanked too", () => {
    for (const placeholder of ["Nil", "nil", "null", "N/A"]) {
      assert.equal(valueOf({ ipAddress: placeholder }, "IP Address"), "", placeholder);
    }
  });

  test("but a real value is kept, including one that is falsy", () => {
    assert.equal(valueOf({ ipAddress: "10.0.0.1" }, "IP Address"), "10.0.0.1");
    assert.equal(valueOf({ status: "Present" }, "Status"), "Present");
    assert.equal(
      cells(lines(tableToCsv([{ n: 0 }], [{ id: "n", header: "N", value: (row) => row.n }]))[1])[0],
      "0",
      "zero is data"
    );
  });
});
