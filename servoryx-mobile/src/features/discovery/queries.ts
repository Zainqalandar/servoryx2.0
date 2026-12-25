import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  discoveryApi,
  type BusinessType,
  type DirectoryMatch,
  type ExploreFeedFilters,
  type ServiceFilters,
  type Page,
} from './discoveryApi';

export const useExploreBranches = (filters: ExploreFeedFilters, limit = 20, enabled = true) =>
  usePublicPage(
    ['explore-branches', filters, limit],
    (cursor, signal) => discoveryApi.exploreBranches(filters, limit, cursor, signal),
    enabled,
  );

export const useExploreServices = (filters: ServiceFilters, enabled = true) =>
  usePublicPage(
    ['explore-services', filters],
    (cursor, signal) => discoveryApi.exploreServices(filters, cursor, signal),
    enabled,
  );

export const useDirectorySearch = (q: string) =>
  useInfiniteQuery({
    queryKey: ['discovery', 'directory-search', q],
    enabled: Boolean(q),
    queryFn: ({ pageParam, signal }) =>
      discoveryApi.directorySearch(q, pageParam, signal),
    initialPageParam: null as { cursor: string; match: DirectoryMatch } | null,
    getNextPageParam: last => {
      const cursor = last.page.nextCursor;
      return cursor ? { cursor, match: last.match } : undefined;
    },
  });

export const useDirectoryMarkers = (q: string, match?: DirectoryMatch) =>
  usePublicPage(
    ['directory-markers', q, match],
    (cursor, signal) =>
      discoveryApi.directoryMarkers(q, match!, cursor, signal),
    Boolean(q && match),
  );

export function usePublicPage<Result extends Page<unknown>>(
  key: readonly unknown[],
  fetchPage: (cursor: string | null, signal: AbortSignal) => Promise<Result>,
  enabled = true,
  cache?: { staleTime: number; gcTime: number },
) {
  const query = useInfiniteQuery({
    queryKey: ['discovery', ...key],
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    enabled,
    ...cache,
  });
  return {
    ...query,
    items: (query.data?.pages.flatMap(page => page.items) ??
      []) as Result['items'],
  };
}

export function distinctBranches<T extends { id: string }>(
  items: readonly T[],
) {
  return [...new Map(items.map(branch => [branch.id, branch])).values()];
}

export const usePublicBranch = (branchId: string) =>
  useQuery({
    queryKey: ['discovery', 'branch', branchId],
    queryFn: ({ signal }) => discoveryApi.branch(branchId, signal),
  });

export const useCompanyBranches = (
  companyId: string,
  businessType?: BusinessType,
  selectedBranchId?: string,
  enabled = true,
) =>
  usePublicPage(
    ['company-branches', companyId, businessType, selectedBranchId],
    (cursor, signal) =>
      discoveryApi.companyBranches(
        companyId,
        { businessType, selectedBranchId },
        cursor,
        signal,
      ),
    enabled,
    { staleTime: 30_000, gcTime: 2 * 60_000 },
  );
