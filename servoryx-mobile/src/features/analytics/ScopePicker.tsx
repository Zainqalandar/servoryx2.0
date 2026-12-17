import React, { useState } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
} from '../../components/States';
import { useAppTheme } from '../../theme/ThemeProvider';
import { PageFooter } from '../discovery/parts';
import {
  AnalyticsOption,
  levelLabel,
  ScopeBanner,
  scopeIcon,
} from './AnalyticsControls';
import { usePanelGutters } from './AnalyticsPanel';
import { analyticsApi, type AnalyticsLevel, type AnalyticsTarget } from './api';

const companyLevels: readonly AnalyticsLevel[] = [
  'COMPANY',
  'BUSINESS',
  'BRANCH',
];

export function ScopePicker({
  account,
  owner,
  online,
  target,
  onChoose,
}: {
  account: string;
  owner: boolean;
  online: boolean;
  target: AnalyticsTarget | undefined;
  onChoose: (value: AnalyticsTarget) => void;
}) {
  const [level, setLevel] = useState<AnalyticsLevel>(
    target?.scope && (owner || target.scope !== 'COMPANY')
      ? target.scope
      : owner
      ? 'COMPANY'
      : 'BUSINESS',
  );
  const { colors, space, radius } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const gutters = usePanelGutters();
  const stacked = width < 340 || fontScale > 1.3;
  const query = useInfiniteQuery({
    queryKey: ['analytics', account, 'scopes', level],
    enabled: online,
    queryFn: ({ pageParam, signal }) =>
      analyticsApi.scopes(level, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    refetchOnMount: 'always',
    refetchInterval: online ? 12000 : false,
  });
  const levels = owner ? companyLevels : companyLevels.slice(1);
  const failed = query.isError && !query.isFetchNextPageError;
  const checking =
    query.isPending || (query.isFetching && !query.isFetchedAfterMount);
  const items =
    !online || failed || checking
      ? []
      : Array.from(
          new Map(
            query.data?.pages.flatMap(page =>
              page.items.map(item => [item.id, item] as const),
            ),
          ).values(),
        );
  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const parent = JSON.stringify([item.companyName, item.businessName]);
    const key = item.scope === 'COMPANY' ? '' : parent;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  const rows = Array.from(groups.values()).flatMap(group =>
    group.map((item, index) => ({
      item,
      showParent: index === 0 && item.scope !== 'COMPANY',
    })),
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={({ item }) => item.id}
      contentContainerStyle={[gutters, { paddingBottom: space[24] }]}
      ListHeaderComponent={
        <View style={{ gap: space[12], marginBottom: space[16] }}>
          <View
            style={[
              styles.levels,
              stacked && styles.stacked,
              {
                padding: space[4],
                borderColor: colors.border,
                borderRadius: radius.card,
                backgroundColor: colors.surface,
              },
            ]}
          >
            {levels.map(value => (
              <Button
                key={value}
                label={levelLabel[value]}
                variant={level === value ? 'primary' : 'ghost'}
                accessibilityState={{ selected: level === value }}
                style={stacked ? undefined : styles.segment}
                onPress={() => setLevel(value)}
              />
            ))}
          </View>
          {!owner ? (
            <AppText color="muted">
              Business grants include branch analytics. A branch grant gives
              access to that branch’s analytics.
            </AppText>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        !online ? (
          <OfflineBanner />
        ) : failed ? (
          <ErrorState
            title="Could not load scopes"
            message="Try checking your current access again."
            onRetry={() => {
              query.refetch();
            }}
          />
        ) : checking ? (
          <LoadingState label="Checking analytics scopes…" />
        ) : (
          <EmptyState
            title="No scopes available"
            message={
              owner
                ? 'This level has no available profiles.'
                : 'Ask your Owner for analytics access to a business or branch.'
            }
          />
        )
      }
      renderItem={({ item: { item, showParent } }) => (
        <View style={{ gap: space[8], paddingBottom: space[8] }}>
          {showParent ? (
            <ScopeBanner
              icon={scopeIcon.COMPANY}
              title={item.companyName}
              subtitle={item.businessName ?? undefined}
            />
          ) : null}
          <AnalyticsOption
            kind="scope"
            icon={scopeIcon[item.scope]}
            title={item.name}
            label={
              item.scope === 'COMPANY'
                ? item.name
                : [item.name, item.companyName, item.businessName]
                    .filter(Boolean)
                    .join(', ')
            }
            checked={target?.id === item.id && target.scope === item.scope}
            onPress={() => onChoose({ scope: item.scope, id: item.id })}
          />
        </View>
      )}
      ListFooterComponent={
        rows.length ? (
          <PageFooter
            more={query.hasNextPage}
            pending={query.isFetchingNextPage}
            failed={query.isFetchNextPageError}
            load={() => {
              query.fetchNextPage();
            }}
          />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  levels: { flexDirection: 'row', borderWidth: 1 },
  stacked: { flexDirection: 'column' },
  segment: { flex: 1, paddingHorizontal: 0 },
});
