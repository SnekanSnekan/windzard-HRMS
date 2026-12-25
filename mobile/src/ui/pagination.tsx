import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icon';
import { useColors } from '../theme/theme';
import { FONT, radius, type } from '../theme/type';
import { Sheet } from './components';

// Page-by-page lists, as the web's tables: 10 rows (or the size picked), then the pager under them.
//   server paged:  const list = usePagedQuery({ queryKey, queryFn: (page, size) => listUsers(page, size) })
//   whole list:    const list = usePagedRows(rows, resetKey)
// then `list.rows` and `<Pager {...list.pager} />`.

/** The web's sizes, and the only ones the list routes accept. */
const PAGE_SIZES = [10, 20, 50, 100] as const;
const DEFAULT_PAGE_SIZE = 10;

/** Scrolls the page back to its top; ScreenFrame provides it. */
export const ScrollTopContext = createContext<() => void>(() => undefined);

type PagerProps = {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  /** The asked-for page is still loading. */
  busy: boolean;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
};

const pagesFor = (total: number, size: number) => Math.max(1, Math.ceil(total / size));

/** The page and its size; page 1 again whenever the size or `resetKey` (the search and filters) changes. */
function usePageState(resetKey: string) {
  const [at, setAt] = useState({ key: resetKey, page: 1 });
  const [size, setSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const setPage = (page: number) => setAt({ key: resetKey, page });
  return {
    page: at.key === resetKey ? at.page : 1,
    size,
    setPage,
    onPageSize: (next: number) => {
      setSize(next);
      setPage(1);
    },
  };
}

export function usePagedQuery<T>({
  queryKey,
  queryFn,
  enabled = true,
}: {
  /** Everything but the page: the pages are cached under it. */
  queryKey: QueryKey;
  queryFn: (page: number, size: number) => Promise<{ rows: T[]; total: number }>;
  enabled?: boolean;
}) {
  const resetKey = JSON.stringify(queryKey);
  const { page, size, setPage, onPageSize } = usePageState(resetKey);
  const q = useQuery({
    queryKey: [...queryKey, { page, size }],
    queryFn: () => queryFn(page, size),
    enabled,
    // the old rows stay while the next page of the SAME list loads; new filters start clean
    placeholderData: (previous, query) =>
      query && JSON.stringify(query.queryKey.slice(0, -1)) === resetKey ? keepPreviousData(previous) : undefined,
  });
  const total = q.data?.total ?? 0;
  const pageCount = pagesFor(total, size);

  // the last row of the last page was deleted: step back to the page that is now last
  const beyond = q.isSuccess && !q.isPlaceholderData && page > pageCount;
  useEffect(() => {
    if (beyond) setPage(pageCount);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    rows: q.data?.rows ?? [],
    total,
    isPending: q.isPending,
    isError: q.isError,
    error: q.error,
    refetch: q.refetch,
    /** A refresh of the page on screen (turning a page is not one). */
    isRefetching: q.isRefetching && !q.isPlaceholderData,
    pager: { page, pageCount, pageSize: size, total, busy: q.isPlaceholderData, onPage: setPage, onPageSize } satisfies PagerProps,
  };
}

/** The same for a list that is already loaded whole. */
export function usePagedRows<T>(all: readonly T[], resetKey = '') {
  const { page: asked, size, setPage, onPageSize } = usePageState(resetKey);
  const pageCount = pagesFor(all.length, size);
  const page = Math.min(asked, pageCount);
  return {
    rows: all.slice((page - 1) * size, page * size),
    pager: { page, pageCount, pageSize: size, total: all.length, busy: false, onPage: setPage, onPageSize } satisfies PagerProps,
  };
}

/** At most five numbers, so the row fits a small phone; 0 is a gap. */
function pageNumbers(page: number, count: number): number[] {
  if (count <= 5) return Array.from({ length: count }, (_, i) => i + 1);
  if (page <= 3) return [1, 2, 3, 0, count];
  if (page >= count - 2) return [1, 0, count - 2, count - 1, count];
  return [1, 0, page, 0, count];
}

/** The web table's "10 / page" and "Page 1 of 25", then ‹ 1 … 4 … 13 › to turn the page. Hidden up to 10 rows, unless `always`. */
export function Pager({ page, pageCount, pageSize, total, busy, onPage, onPageSize, always = false }: PagerProps & { always?: boolean }) {
  const c = useColors();
  const scrollTop = useContext(ScrollTopContext);
  const [choosing, setChoosing] = useState(false);
  const small = total <= DEFAULT_PAGE_SIZE;
  if (small && !(always && total > 0)) return null;
  const go = (next: number) => {
    onPage(next);
    scrollTop();
  };
  const arrow = (label: string, to: number, back: boolean) => {
    const off = to < 1 || to > pageCount;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => go(to)}
        style={[s.cell, { backgroundColor: c.surface, borderColor: c.line, opacity: off ? 0.4 : 1 }]}
      >
        <View style={back ? { transform: [{ scaleX: -1 }] } : undefined}>
          <Icon name="chevron" size={16} color={c.ink} />
        </View>
      </Pressable>
    );
  };
  return (
    <View style={s.wrap}>
      <View style={[s.row, { gap: 12 }]}>
        {small ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Rows per page: ${pageSize}`}
            onPress={() => setChoosing(true)}
            style={[s.select, { backgroundColor: c.surface, borderColor: c.input }]}
          >
            <Text style={[type.meta, type.tabular, { color: c.ink }]}>{pageSize} / page</Text>
            <View style={{ transform: [{ rotate: '90deg' }] }}>
              <Icon name="chevron" size={14} color={c['ink-muted']} />
            </View>
          </Pressable>
        )}
        <Text accessibilityLiveRegion="polite" style={[type.meta, type.tabular, { color: c['ink-muted'] }]}>
          {busy ? 'Loading…' : `Page ${page} of ${pageCount}`}
        </Text>
      </View>
      {pageCount > 1 || always ? (
        <View style={s.row}>
          {arrow('Previous page', page - 1, true)}
          {pageNumbers(page, pageCount).map((n, i) =>
            n === 0 ? (
              <Text key={`gap${i}`} style={[type.meta, { color: c['ink-muted'] }]}>
                …
              </Text>
            ) : (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={`Page ${n}`}
                accessibilityState={{ selected: n === page }}
                disabled={n === page}
                onPress={() => go(n)}
                style={[s.cell, n === page ? { backgroundColor: c.primary, borderColor: c.primary } : { backgroundColor: c.surface, borderColor: c.line }]}
              >
                <Text style={[type.meta, type.tabular, { color: n === page ? c['on-primary'] : c.ink, fontFamily: FONT.semibold }]}>{n}</Text>
              </Pressable>
            ),
          )}
          {arrow('Next page', page + 1, false)}
        </View>
      ) : null}

      <Sheet open={choosing} title="Rows per page" onClose={() => setChoosing(false)}>
        {PAGE_SIZES.map((size) => {
          const on = size === pageSize;
          return (
            <Pressable
              key={size}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                setChoosing(false);
                if (on) return;
                onPageSize(size);
                scrollTop();
              }}
              style={({ pressed }) => [s.option, (on || pressed) && { backgroundColor: c.muted }]}
            >
              <Text style={[on ? type.item : type.body, { flex: 1, color: on ? c.primary : c.ink }]}>{size} / page</Text>
              {on ? <Icon name="check" size={18} color={c.primary} /> : null}
            </Pressable>
          );
        })}
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 10, paddingTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  select: { height: 40, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  cell: { minWidth: 40, height: 40, borderRadius: 20, borderWidth: 1, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12, borderRadius: radius.md },
});
