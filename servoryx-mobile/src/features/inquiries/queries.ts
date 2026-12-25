import {
  useInfiniteQuery,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useSession } from '../../services/session';
import { ApiError } from '../../services/http';
import { rememberChatPage } from '../../services/chatPageCache';
import { inquiryApi, type ChatEntry } from './inquiryApi';

type Page<T> = {
  items: T[];
  page: { nextCursor: string | null };
  syncCursor?: string | null;
  anchorId?: string;
  unreadChats?: number;
};

export const chatCacheTime = 15 * 60 * 1000;

// Retry only transient reads. Keep the previous page visible during backoff.
export const chatRetry = {
  retry: (failures: number, error: Error) =>
    failures < 1 &&
    error instanceof ApiError &&
    (error.code === 'NETWORK' ||
      error.status === 429 ||
      (error.status ?? 0) >= 500),
  retryDelay: (_failures: number, error: Error) =>
    error instanceof ApiError && error.status === 429
      ? error.retryAfterMs ?? 3000
      : 500,
};

// Inbox, room and reconnect can all receive the same saved message.
// A shared query owns the request until completion or session cancellation.
export function acknowledgeDelivery(
  client: QueryClient,
  account: string,
  inquiryId: string,
  messageId: string,
) {
  return client.fetchQuery({
    queryKey: ['inquiries', account, 'delivery', inquiryId, messageId],
    queryFn: ({ signal }) =>
      inquiryApi.read(inquiryId, messageId, signal, 'DELIVERED'),
    staleTime: Infinity,
    gcTime: chatCacheTime,
    retry: false,
  });
}

export const inquiryKeys = (
  account: string,
  role: string,
  ...scope: string[]
) => ['inquiries', account, role, ...scope] as const;

export const defaultInboxKey = (
  scope: readonly string[],
  businessId?: string,
) => [...scope, 'list', businessId, undefined, '', 'all'];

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

export async function syncConversationHead(
  client: QueryClient,
  key: readonly string[],
  anchorId: string,
  signal: AbortSignal,
) {
  type History = InfiniteData<Page<ChatEntry>, string | null>;
  const cached = client.getQueryData<History>(key);
  const latest = cached?.pages[0]?.items[0]?.message.id;
  if (!cached) return null;
  const head = await inquiryApi.timeline(anchorId, null, signal);
  const entries = [...head.items];
  let page = head;
  // An inactive chat can receive several pages of messages across its discussions.
  // Stop at the cached head and leave the user's older pages intact.
  while (
    latest &&
    page.page.nextCursor &&
    !signal.aborted &&
    !page.items.some(entry => entry.message.id === latest)
  ) {
    const next = page.page.nextCursor;
    page = await inquiryApi.timeline(anchorId, next, signal);
    entries.push(...page.items);
    if (page.page.nextCursor === next) break;
  }
  if (signal.aborted) return null;
  rememberChatPage(key, { ...head, anchorId });
  const updates = new Map(entries.map(entry => [entry.message.id, entry]));
  client.setQueryData<History>(key, previous => {
    if (!previous) return previous;
    const pages = previous.pages.map(cachedPage => ({
      ...cachedPage,
      items: cachedPage.items.map(entry => {
        const id = entry.message.id;
        const updated = updates.get(id) ?? entry;
        updates.delete(id);
        return updated;
      }),
    }));
    const first = pages[0];
    if (!first) return previous;
    first.items = [...updates.values(), ...first.items].sort(
      (a, b) =>
        b.message.createdAt.localeCompare(a.message.createdAt) ||
        b.message.id.localeCompare(a.message.id),
    );
    if (head.syncCursor) {
      first.syncCursor = head.syncCursor;
      first.anchorId = anchorId;
    }
    return { ...previous, pages };
  });
  return null;
}

export function useInquiryPages<T>(
  key: readonly unknown[],
  fetch: (cursor: string | null, signal: AbortSignal) => Promise<Page<T>>,
  enabled = true,
  keepHistory = false,
  cachedPage?: () => Page<T> | undefined,
) {
  return useInfiniteQuery<
    Page<T>,
    Error,
    InfiniteData<Page<T>>,
    readonly unknown[],
    string | null
  >({
    ...chatRetry,
    queryKey: key,
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    queryFn: ({ pageParam, signal }) => fetch(pageParam, signal),
    enabled,
    initialData: cachedPage
      ? () => {
          const page = cachedPage();
          return page ? { pages: [page], pageParams: [null] } : undefined;
        }
      : undefined,
    initialDataUpdatedAt: cachedPage ? 0 : undefined,
    ...(keepHistory
      ? { gcTime: chatCacheTime, staleTime: 'static' as const }
      : {}),
  });
}
