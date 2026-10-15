export type FilterOption = { value: string; label: string };

export const DEFAULT_LIMIT = 5;

/**
 * Case-insensitive ranking: options whose label STARTS WITH the query come
 * first, then options that merely contain it; order is stable inside each
 * group. An empty query matches everything in the original order.
 */
export function rankAll(options: FilterOption[], query: string): FilterOption[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return options;
  const starts: FilterOption[] = [];
  const contains: FilterOption[] = [];
  for (const option of options) {
    const label = option.label.toLowerCase();
    if (label.startsWith(needle)) starts.push(option);
    else if (label.includes(needle)) contains.push(option);
  }
  return [...starts, ...contains];
}

/** Top `limit` (default 5) matches for the query. */
export function rankOptions(options: FilterOption[], query: string, limit = DEFAULT_LIMIT): FilterOption[] {
  return rankAll(options, query).slice(0, limit);
}
