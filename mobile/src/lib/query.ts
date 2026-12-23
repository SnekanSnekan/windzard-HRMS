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
