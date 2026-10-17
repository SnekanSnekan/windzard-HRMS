"use client";

import { SearchableSelect } from "@/components/filters/searchable-select";

export const PAGE_SIZES = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = PAGE_SIZES[0];

const OPTIONS = PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} / page` }));

type Props = {
  /** Filtered record count (not the current page's row count) */
  total: number;
  pageSize: number;
  onChange: (size: number) => void;
};

/** Rows-per-page dropdown shared by every paginated table; hidden until there is more than one default page of records. */
export function PageSizeSelect({ total, pageSize, onChange }: Props) {
  if (total <= DEFAULT_PAGE_SIZE) return null;

  return (
    <SearchableSelect
      aria-label="Rows per page"
      options={OPTIONS}
      value={String(pageSize)}
      onValueChange={(value) => value && onChange(Number(value))}
      placeholder={`${DEFAULT_PAGE_SIZE} / page`}
      searchable={false}
      className="w-28 shrink-0"
    />
  );
}
