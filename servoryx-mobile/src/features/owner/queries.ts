import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSession } from '../../services/session';
import { ownerApi } from './ownerApi';

export function useOwnerScope() {
  return useSession(state =>
    state.session.state === 'active' && state.session.role === 'OWNER'
      ? state.session.accountId
      : null,
  );
}

export const ownerKey = (accountId: string | null) =>
  ['owner', accountId] as const;

function useOwnerQuery<T>(
  path: readonly string[],
  fetch: (signal: AbortSignal) => Promise<T>,
  enabled = true,
) {
  const accountId = useOwnerScope();
  return useQuery({
    queryKey: [...ownerKey(accountId), ...path],
    queryFn: ({ signal }) => fetch(signal),
    enabled: !!accountId && enabled,
  });
}

export function useCompany() {
  const query = useOwnerQuery(['company'], ownerApi.company);
  const { refetch, isStale } = query;
  const account = useOwnerScope();
  useFocusEffect(
    useCallback(() => {
      if (account && isStale) refetch({ cancelRefetch: false });
    }, [account, isStale, refetch]),
  );
  return query;
}

export function useOwnerPage<T>(
  path: readonly string[],
  fetch: (
    cursor: string | null,
    signal: AbortSignal,
  ) => Promise<{ items: T[]; page: { nextCursor: string | null } }>,
  enabled = true,
  scopedKey?: readonly unknown[],
) {
  const accountId = useOwnerScope();
  const query = useInfiniteQuery({
    queryKey: [...(scopedKey ?? ownerKey(accountId)), ...path],
    enabled: (!!scopedKey || !!accountId) && enabled,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetch(pageParam, signal),
    getNextPageParam: last => last.page.nextCursor ?? undefined,
  });
  return {
    ...query,
    items: query.data?.pages.flatMap(page => page.items) ?? [],
  };
}

export const useBusinesses = (enabled = true) =>
  useOwnerPage(['businesses'], ownerApi.businesses, enabled);
export const useBusiness = (id?: string) =>
  useOwnerQuery(
    ['business', id ?? ''],
    signal => ownerApi.business(id!, signal),
    !!id,
  );
export const useBranch = (id: string, branchId?: string) =>
  useOwnerQuery(
    ['business', id, 'branch', branchId ?? ''],
    signal => ownerApi.branch(id, branchId!, signal),
    !!branchId,
  );
export const useService = (id: string, serviceId?: string) =>
  useOwnerQuery(
    ['business', id, 'service', serviceId ?? ''],
    signal => ownerApi.service(id, serviceId!, signal),
    !!serviceId,
  );
export const useRevision = (id?: string) =>
  useOwnerQuery(
    ['revision', id ?? ''],
    signal => ownerApi.revision(id!, signal),
    !!id,
  );
export const useOffering = (
  id: string,
  branchId: string,
  serviceId: string,
  enabled: boolean,
) =>
  useOwnerQuery(
    ['business', id, 'branch', branchId, 'offering', serviceId],
    signal => ownerApi.offering(id, branchId, serviceId, signal),
    enabled,
  );
