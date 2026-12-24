import { QueryClient } from '@tanstack/react-query';

// One TanStack Query client, as the web uses. Screens read with
//   useQuery({ queryKey: ['leave-requests', 'mine'], queryFn: () => api.get<Leave[]>(path) })
// and invalidate the module's key after a write. Logout clears everything.

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
    mutations: { retry: 0 },
  },
});

/*
 * For a screen that fills an EDIT FORM from one record.
 *
 * A form copies the record into its own state once, when it mounts. Read
 * through the cache like any other screen, it could mount from a copy loaded
 * before the last save (the save's invalidation refetches in the background,
 * and the form never takes the newer copy): edit a user's Last Name, save,
 * open Edit again quickly, and the field was empty. So the record is always
 * refetched when the form opens, and the form waits for that answer.
 *
 *   const q = useQuery({ queryKey, queryFn, ...FORM_RECORD });
 *   if (formRecordLoading(q)) return <Skeleton />;
 */
export const FORM_RECORD = { refetchOnMount: 'always' } as const;

export const formRecordLoading = (q: { isPending: boolean; isFetching: boolean; isFetchedAfterMount: boolean }) =>
  q.isPending || (q.isFetching && !q.isFetchedAfterMount);
