import { rankOptions, type FilterOption } from "./rank-options";

const opts = (...labels: string[]): FilterOption[] => labels.map((label) => ({ value: label, label }));
const labels = (list: FilterOption[]) => list.map((o) => o.label);

function assertEqual(actual: unknown, expected: unknown, name: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${name}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

export function runChecks() {
  const o = opts("Banana", "apple", "Pineapple", "Apricot", "grape", "Application", "Maple", "Crab apple");
  assertEqual(labels(rankOptions(o, "AP")), ["apple", "Apricot", "Application", "Pineapple", "grape"], "prefix first, case-insensitive, stable");
  assertEqual(labels(rankOptions(o, "")), ["Banana", "apple", "Pineapple", "Apricot", "grape"], "empty query = first 5");
  assertEqual(rankOptions(o, "zzz"), [], "no match");
  assertEqual(labels(rankOptions(o, "apple")), ["apple", "Pineapple", "Crab apple"], "starts then contains");
  assertEqual(rankOptions(o, "a", 2).length, 2, "custom limit");
  assertEqual(labels(rankOptions(o, "  ap  ")).length, 5, "query is trimmed");
}

runChecks();
console.log("rank-options checks passed");
