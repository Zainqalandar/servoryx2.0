import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  discoveryApi,
  type BusinessType,
  type Page,
  type SearchFilters,
} from './discoveryApi';

export function usePublicPage<Result extends Page<unknown>>(
  key: readonly unknown[],
  fetchPage: (cursor: string | null, signal: AbortSignal) => Promise<Result>,
  enabled = true,
) {
  const query = useInfiniteQuery({
    queryKey: ['discovery', ...key],
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    enabled,
  });
  return {
    ...query,
    items: (query.data?.pages.flatMap(page => page.items) ??
      []) as Result['items'],
  };
}

export const useSearch = (filters: SearchFilters) =>
  usePublicPage(['search', filters], (cursor, signal) =>
    discoveryApi.search(filters, cursor, signal),
  );
export const useHighlights = (filters: SearchFilters) =>
  useQuery({
    queryKey: ['discovery', 'highlights', filters],
    queryFn: ({ signal }) => discoveryApi.search(filters, null, signal, 2),
  });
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
  );
