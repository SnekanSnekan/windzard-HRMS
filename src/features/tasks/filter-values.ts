/*
 * A task filter that holds more than one value.
 *
 * Each filter is one query parameter and one nuqs string, which is what the
 * legacy API reads and what keeps a filtered list shareable as a URL. Several
 * values therefore have to travel inside that one string, and the obvious
 * `values.join(",")` is wrong here: a client is called "Acme, Inc.", a status
 * reads "Interview, round 2". Splitting those back apart would invent filters
 * nobody asked for and quietly drop the rows they wanted.
 *
 * So a comma inside a value is escaped, and only unescaped commas separate.
 * One value containing no comma encodes to itself, which is the whole of the
 * existing URL format — every link already out there still means what it did.
 */

const SEPARATOR = ",";
const ESCAPE = "\\";

/** Several values as one query-parameter string. */
export function encodeFilterValues(values: string[]) {
  return values
    .filter((value) => value !== "")
    .map((value) => value.split(ESCAPE).join(ESCAPE + ESCAPE).split(SEPARATOR).join(ESCAPE + SEPARATOR))
    .join(SEPARATOR);
}

/**
 * That string back into values. A plain `"Chennai"` gives `["Chennai"]`, so a
 * caller never has to care whether a filter holds one value or four.
 */
export function decodeFilterValues(raw: string): string[] {
  if (!raw) return [];
  const values: string[] = [];
  let current = "";
  let escaped = false;

  for (const character of raw) {
    if (escaped) {
      current += character;
      escaped = false;
    } else if (character === ESCAPE) {
      escaped = true;
    } else if (character === SEPARATOR) {
      values.push(current);
      current = "";
    } else {
      current += character;
    }
  }
  // a trailing lone backslash is a value's own character, not a dangling escape
  if (escaped) current += ESCAPE;
  values.push(current);

  return values.filter((value) => value !== "");
}

/** Toggle one value in a filter, for a multi-select that adds and removes. */
export function toggleFilterValue(raw: string, value: string) {
  const current = decodeFilterValues(raw);
  return encodeFilterValues(
    current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value]
  );
}
