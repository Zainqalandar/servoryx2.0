import { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { denied } from '../inquiries/queries';
import { showcaseApi, showcaseKey, type ShowcaseTarget } from './api';

export function usePublicProducts(
  target: ShowcaseTarget,
  focused: boolean,
  online: boolean,
) {
  const [selectedId, setSelectedId] = useState<string>();
  const key = showcaseKey(target, null);
  const page = useInfiniteQuery({
    queryKey: key,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      showcaseApi.publicList(target, pageParam, signal),
    getNextPageParam: data => data.page.nextCursor ?? undefined,
    enabled: focused && online,
  });
  const products = useMemo(
    () =>
      Array.from(
        new Map(
          page.data?.pages.flatMap(part =>
            part.items.map(item => [item.id, item] as const),
          ),
        ).values(),
      ),
    [page.data],
  );
  const position = Math.max(
    0,
    products.findIndex(item => item.id === selectedId),
  );
  const selected = products[position];
  const listUnavailable = denied(page.error);
  const listFailed = page.isError && !page.isFetchNextPageError;
  const canBrowse = !listUnavailable && !listFailed && !!selected;
  const detail = useQuery({
    queryKey: [...key, selected?.id],
    queryFn: ({ signal }) =>
      showcaseApi.publicDetail({ ...target, id: selected.id }, signal),
    enabled: canBrowse && online && focused,
  });
  const active = detail.data?.item ?? selected;
  const itemUnavailable = denied(detail.error);
  const {
    refetch: refreshList,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isError,
  } = page;
  useEffect(() => {
    if (focused && online && canBrowse && itemUnavailable) refreshList();
  }, [focused, online, canBrowse, itemUnavailable, selected?.id, refreshList]);
  useEffect(() => {
    if (
      focused &&
      online &&
      canBrowse &&
      hasNextPage &&
      !isFetching &&
      !isError &&
      position >= products.length - 2
    ) {
      fetchNextPage();
    }
  }, [
    focused,
    online,
    canBrowse,
    hasNextPage,
    isFetching,
    isError,
    position,
    products.length,
    fetchNextPage,
  ]);
  useEffect(() => {
    if (selected?.id) setSelectedId(selected.id);
  }, [selected?.id]);
  return {
    page,
    detail,
    products,
    position,
    selected,
    active,
    listFailed,
    listUnavailable,
    canBrowse,
    itemUnavailable,
    setSelectedId,
  };
}
