import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

// The backend allows 100 requests a minute per address, so the cache is deliberately calm:
// no refetch on window focus, and a short "fresh" window for lists.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failures, error) => {
        // Only a network hiccup or a server fault is worth another try; 4xx answers are final.
        const status = error instanceof ApiError ? error.status : 0;
        return (status === 0 || status >= 500) && failures < 1;
      },
    },
    mutations: { retry: false },
  },
});

/** After any change, everything on screen is refetched. Simple, and never shows stale numbers. */
export const refreshAll = () => queryClient.invalidateQueries();
