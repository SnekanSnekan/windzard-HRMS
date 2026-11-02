/*
 * Ledger #48 — "Export as CSV" on /tasks produces a file with the tasks in it.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/tasks/task-csv.test.ts
 *
 * Offline: the CSV builder and the table's source text. No server, no network,
 * no browser (downloadCsv needs a DOM and is not exercised here).
 *
 * The bug: the export wrote `[header, ...csvData]` where `csvData` was a local
 * `[]` that nothing ever filled, so every download was the two words
 * "Name,Email" and no rows. It had been carried over from the legacy app
 * deliberately, as parity, and recorded as ledger #48.
 *
 * Three things are worth holding down here. That rows come out at all — the
 * original failure. That a value containing a comma cannot shift the columns
 * after it, because these cells are remarks, job titles and addresses and one
 * unescaped comma silently misaligns a whole row. And that the exported
 * columns still match the table's, since the two lists live in different files
 * and nothing but this test notices when they drift.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { TASK_CSV_COLUMNS, tasksToCsv } from "@/features/tasks/csv";
import type { Task } from "@/features/tasks/types";

const task = (fields: Partial<Task> = {}) => ({ _id: "1", ...fields }) as Task;

const lines = (csv: string) => csv.split("\r\n");
const headerOf = (csv: string) => lines(csv)[0];
const cells = (line: string) => {
  /* a small reader, so the assertions below parse the file the way a
     spreadsheet would rather than trusting the writer's own idea of it */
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

describe("the file has the tasks in it", () => {
  test("a heading row and one row per task", () => {
    const csv = tasksToCsv([task({ candidateName: "Ravi" }), task({ candidateName: "Priya" })]);
    assert.equal(lines(csv).length, 3, "header + 2 tasks");
    assert.equal(cells(lines(csv)[1])[0], "Ravi");
    assert.equal(cells(lines(csv)[2])[0], "Priya");
  });

  /* the exact shape of the bug: this is what every download used to be */
  test("no longer the header row and nothing else", () => {
    const csv = tasksToCsv([task({ candidateName: "Ravi" })]);
    assert.notEqual(headerOf(csv), csv, "the file must not be only its heading row");
    assert.notEqual(headerOf(csv), "Name,Email", "and not the two legacy columns");
  });

  test("no tasks is still a valid file, just the heading", () => {
    const csv = tasksToCsv([]);
    assert.equal(lines(csv).length, 1);
    assert.equal(headerOf(csv), TASK_CSV_COLUMNS.map((column) => column.header).join(","));
  });
});

describe("values cannot break the columns", () => {
  const valueOf = (fields: Partial<Task>) => cells(lines(tasksToCsv([task(fields)]))[1]);

  test("a comma stays inside its own cell", () => {
    const row = valueOf({ candidateName: "Kumar, Ravi", candidateEmail: "r@x.com" });
    assert.equal(row[0], "Kumar, Ravi");
    assert.equal(row[1], "r@x.com", "the next column must not have been shifted");
    assert.equal(row.length, TASK_CSV_COLUMNS.length);
  });

  test("a quote is doubled, not dropped", () => {
    const row = valueOf({ candidateName: 'Ravi "Rav" Kumar' });
    assert.equal(row[0], 'Ravi "Rav" Kumar');
  });

  test("a newline inside a remark does not become a new row", () => {
    const csv = tasksToCsv([task({ taskStatus: "Shortlisted\nawaiting client" })]);
    const statusColumn = TASK_CSV_COLUMNS.findIndex((column) => column.header === "Status");
    // the record spans two physical lines, which is what quoting is for
    assert.equal(csv.split("\r\n").length, 2);
    assert.ok(csv.includes('"Shortlisted\nawaiting client"'));
    assert.ok(statusColumn > 0);
  });

  /*
   * The sensitivity check. If escaping were removed the three tests above
   * would have to fail, so this asserts the writer really does quote — a
   * reader lenient enough to pass either way would hide the regression.
   */
  test("a plain value is left unquoted, so quoting means something", () => {
    const csv = tasksToCsv([task({ candidateName: "Ravi" })]);
    assert.ok(csv.includes("\r\nRavi,"), "no quotes where none are needed");
  });
});

describe("empty is empty, not a dash", () => {
  const valueOf = (fields: Partial<Task>, header: string) =>
    cells(lines(tasksToCsv([task(fields)]))[1])[TASK_CSV_COLUMNS.findIndex((c) => c.header === header)];

  test("a missing date is a blank cell, not the table's '-'", () => {
    assert.equal(valueOf({}, "Created At"), "");
    assert.equal(valueOf({ statusInterviewDate: "" }, "Interview Date"), "");
  });

  test("a real date is written out", () => {
    const value = valueOf({ createdAt: "2026-02-01T10:30:00.000Z" }, "Created At");
    assert.match(value, /2026/);
    assert.notEqual(value, "-");
  });

  test("the legacy 'Nil' placeholders do not reach the spreadsheet", () => {
    for (const placeholder of ["Nil", "nil", "NIL", "null", "N/A", " nil "]) {
      assert.equal(valueOf({ candidateLocation: placeholder }, "Location"), "", `${placeholder} should be blank`);
    }
  });

  test("but a real value that merely looks short is kept", () => {
    assert.equal(valueOf({ candidateLocation: "Nilgiris" }, "Location"), "Nilgiris");
    assert.equal(valueOf({ currentCtc: "0" }, "Current Ctc"), "0", "zero is data");
  });
});

describe("the exported columns are the table's columns", () => {
  /*
   * TASK_CSV_COLUMNS and the table's COLUMNS are two lists in two files. This
   * reads the headings straight out of the table so adding a column there and
   * forgetting it here is a failing test rather than a silently thinner file.
   * The table is .tsx, which the test runner cannot import — it strips types
   * but does not compile JSX — hence reading the source.
   */
  const source = readFileSync(resolve(process.cwd(), "src/features/tasks/components/tasks-table.tsx"), "utf8");
  const block = source.slice(source.indexOf("const COLUMNS: Column[] = ["), source.indexOf("type TasksTableProps"));
  const tableHeaders = [...block.matchAll(/header:\s*"([^"]+)"/g)].map((match) => match[1]);

  test("the scan found the table's columns", () => {
    assert.ok(tableHeaders.length > 10, `expected the table's columns, read ${tableHeaders.length}`);
    assert.equal(tableHeaders[0], "File", "the first column is the file icon");
  });

  test("every column but File is exported, in the table's order", () => {
    assert.deepEqual(
      TASK_CSV_COLUMNS.map((column) => column.header),
      tableHeaders.filter((header) => header !== "File")
    );
  });
});
