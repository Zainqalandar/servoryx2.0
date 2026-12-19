import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';
import { useSession } from '../../services/session';
import { ApiError } from '../../services/http';

type Page<T> = {
  items: T[];
  page: { nextCursor: string | null };
  syncCursor?: string | null;
  unreadChats?: number;
};

export const inquiryKeys = (
  account: string,
  role: string,
  ...scope: string[]
) => ['inquiries', account, role, ...scope] as const;

export function useInquiryAccount() {
  return useSession(state =>
    state.session.state === 'active' ? state.session.accountId : '',
  );
}

export const denied = (error: unknown) =>
  error instanceof ApiError && [401, 403, 404].includes(error.status ?? 0);

export function mergeSaved<T extends { id: string; createdAt: string }>(
  saved: T[],
) {
  return Array.from(
    new Map(saved.map(entry => [entry.id, entry])).values(),
  ).sort(
    (a, b) =>
      b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
}
export function useInquiryPages<T>(
  key: readonly unknown[],
  fetch: (cursor: string | null, signal: AbortSignal) => Promise<Page<T>>,
  enabled = true,
) {
  return useInfiniteQuery<
    Page<T>,
    Error,
    InfiniteData<Page<T>>,
    readonly unknown[],
    string | null
  >({
    queryKey: key,
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    queryFn: ({ pageParam, signal }) => fetch(pageParam, signal),
    enabled,
  });
}
