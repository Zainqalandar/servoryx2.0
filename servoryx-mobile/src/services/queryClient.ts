import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, staleTime: 0, gcTime: 0 },
    mutations: { retry: false, gcTime: 0 },
  },
});

const scopedDisposers = new Set<() => void>();
/** Session-owned subscriptions and sockets register their disconnect/leave callback here. */
export function onSessionEnd(dispose: () => void) {
  scopedDisposers.add(dispose);
  return () => {
    scopedDisposers.delete(dispose);
  };
}

export function clearSessionScope() {
  for (const dispose of scopedDisposers) {
    try {
      dispose();
    } catch {
      /* Continue cancelling the remaining session resources. */
    }
  }
  scopedDisposers.clear();
  queryClient.cancelQueries();
  queryClient.clear();
}
