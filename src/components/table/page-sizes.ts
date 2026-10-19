/*
 * Page-size constants, kept free of React so API routes and server services can
 * import them too (page-size-select.tsx is a client component).
 */
export const PAGE_SIZES = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = PAGE_SIZES[0];

export const isPageSize = (value: unknown): value is (typeof PAGE_SIZES)[number] =>
  (PAGE_SIZES as readonly unknown[]).includes(value);
