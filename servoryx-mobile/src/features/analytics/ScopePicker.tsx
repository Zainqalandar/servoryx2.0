import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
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
import { analyticsApi, type AnalyticsLevel, type AnalyticsTarget } from './api';

export const levelLabel = {
  COMPANY: 'Company',
  BUSINESS: 'Business',
  BRANCH: 'Branch',
} as const;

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
  target?: AnalyticsTarget;
  onChoose: (value: AnalyticsTarget) => void;
}) {
  const [level, setLevel] = useState<AnalyticsLevel>(
    target?.scope ?? (owner ? 'COMPANY' : 'BUSINESS'),
  );
  const { colors, space, sizes, radius } = useAppTheme();
  const query = useInfiniteQuery({
    queryKey: ['analytics', account, 'scopes', level],
    enabled: online,
    queryFn: ({ pageParam, signal }) =>
      analyticsApi.scopes(level, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    refetchInterval: online ? 12000 : false,
  });
  const items = Array.from(
    new Map(
      query.data?.pages.flatMap(page =>
        page.items.map(item => [item.id, item] as const),
      ),
    ).values(),
  );
  const levels: AnalyticsLevel[] = owner
    ? ['COMPANY', 'BUSINESS', 'BRANCH']
    : ['BUSINESS', 'BRANCH'];
  const failed = query.isError && !query.isFetchNextPageError;
  return (
    <>
      {!owner ? (
        <AppText color="muted">
          Business grants include branch analytics. A branch grant gives access
          to that branch’s analytics.
        </AppText>
      ) : null}
      <View style={[styles.levels, { gap: space[8] }]}>
        {levels.map(value => (
          <Button
            key={value}
            label={levelLabel[value]}
            variant={level === value ? 'primary' : 'secondary'}
            accessibilityState={{ selected: level === value }}
            onPress={() => setLevel(value)}
          />
        ))}
      </View>
      {!online ? (
        <OfflineBanner />
      ) : failed ? (
        <ErrorState
          title="Could not load scopes"
          message="Try checking your current access again."
          onRetry={() => {
            query.refetch();
          }}
        />
      ) : query.isPending ||
        (query.isFetching && !query.isFetchedAfterMount) ? (
        <LoadingState label="Checking analytics scopes…" />
      ) : items.length ? (
        <>
          {items.map(item => {
            const checked =
              target?.id === item.id && target.scope === item.scope;
            const parents = [item.companyName, item.businessName].filter(
              Boolean,
            );
            return (
              <Pressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityLabel={
                  item.scope === 'COMPANY'
                    ? item.name
                    : [item.name, ...parents].join(', ')
                }
                accessibilityState={{ checked }}
                onPress={() => onChoose({ scope: item.scope, id: item.id })}
                style={{
                  minHeight: sizes.touch,
                  padding: space[12],
                  gap: space[4],
                  borderRadius: radius.control,
                  backgroundColor: checked ? colors.primarySoft : colors.canvas,
                }}
              >
                <AppText variant="subtitle">{item.name}</AppText>
                {item.scope !== 'COMPANY' ? (
                  <AppText color="muted">{parents.join(' · ')}</AppText>
                ) : null}
              </Pressable>
            );
          })}
          <PageFooter
            more={query.hasNextPage}
            pending={query.isFetchingNextPage}
            failed={query.isFetchNextPageError}
            load={() => {
              query.fetchNextPage();
            }}
          />
        </>
      ) : (
        <EmptyState
          title="No scopes available"
          message={
            owner
              ? 'This level has no available profiles.'
              : 'Ask your Owner for analytics access to a business or branch.'
          }
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  levels: { flexDirection: 'row', flexWrap: 'wrap' },
});
