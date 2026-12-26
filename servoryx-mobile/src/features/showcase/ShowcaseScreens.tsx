import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card, StatusBadge } from '../../components/Surfaces';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { formattedPrice, PageFooter, PublicList } from '../discovery/parts';
import { ChatHeader } from '../inquiries/parts';
import { denied, useInquiryAccount } from '../inquiries/queries';
import {
  showcaseApi,
  showcaseKey,
  type ShowcaseItem,
  type ShowcaseTarget,
} from './api';

function scopeLabel(target: ShowcaseTarget, name: string) {
  return name + ' · ' + target.scope.toLowerCase();
}
export function ShowcaseScopeHeading({
  target,
  name,
}: {
  target: ShowcaseTarget;
  name: string;
}) {
  const { colors } = useAppTheme();
  return (
    <Card style={{ backgroundColor: colors.primarySoft }}>
      <AppText variant="label">{scopeLabel(target, name)}</AppText>
    </Card>
  );
}

export function ManageShowcaseScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'ManageShowcase'>) {
  const target = route.params;
  const online = useSession(state => state.online);
  const focused = useIsFocused();
  const { space } = useAppTheme();
  const account = useInquiryAccount();
  const client = useQueryClient();
  const [lost, setLost] = useState(false);
  const queryKey = showcaseKey(target, account);
  const query = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam, signal }) => {
      const result = await showcaseApi.managedList(target, pageParam, signal);
      return {
        ...result,
        items: result.items.map(item => ({
          item,
          status:
            item.status !== 'ACTIVE'
              ? 'Hidden by moderation'
              : item.active
              ? 'Published'
              : 'Unpublished',
        })),
      };
    },
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    enabled: online && focused && !lost && !!account,
    refetchInterval: online && focused && !lost ? 12000 : false,
  });
  const forbidden = lost || denied(query.error);
  useEffect(() => {
    if (forbidden) {
      setLost(true);
      client.removeQueries({ queryKey: showcaseKey(target, account) });
    }
  }, [forbidden, client, target, account]);
  const first = !forbidden && focused ? query.data?.pages[0] : undefined;
  const failed = query.isError && !query.isFetchNextPageError;
  const rows =
    first && !failed
      ? Array.from(
          new Map(
            query.data?.pages.flatMap(page =>
              page.items.map(row => [row.item.id, row] as const),
            ),
          ).values(),
        )
      : [];
  return (
    <PublicList
      bottomInset
      items={rows}
      identify={row => row.item.id}
      header={
        <View style={{ gap: space[16] }}>
          <ChatHeader title="Products" onBack={navigation.goBack} />
          {!online ? <OfflineBanner /> : null}
          {first && !failed ? (
            <ShowcaseScopeHeading target={target} name={first.scopeName} />
          ) : null}
          {first && !failed ? (
            <Button
              label="Add product"
              disabled={!online}
              onPress={() => navigation.navigate('EditShowcase', target)}
            />
          ) : null}
        </View>
      }
      render={({ item: { item, status } }) => (
        <Card>
          <ItemSummary item={item} />
          {status ? (
            <StatusBadge
              label={status}
              tone={status === 'Published' ? 'success' : 'neutral'}
            />
          ) : null}
          <Button
            variant="secondary"
            label="Edit product"
            accessibilityLabel={`Edit ${item.name}`}
            onPress={() =>
              navigation.navigate('EditShowcase', {
                ...target,
                id: item.id,
              })
            }
          />
        </Card>
      )}
      empty={
        forbidden ? (
          <UnavailableState
            title="Workspace unavailable"
            message="Return to your workspace to choose a scope you can manage."
          />
        ) : failed ? (
          <ErrorState
            title="Could not load content"
            message="Check your connection and try again."
            onRetry={() => {
              query.refetch();
            }}
          />
        ) : !first && online ? (
          <LoadingState label="Loading listings…" />
        ) : query.isSuccess ? (
          <EmptyState
            title="No products yet"
            message="Add the first item to this scope."
          />
        ) : undefined
      }
      footer={
        first && online && !failed ? (
          <PageFooter
            more={query.hasNextPage}
            failed={query.isFetchNextPageError}
            pending={query.isFetchingNextPage}
            load={() => {
              query.fetchNextPage();
            }}
          />
        ) : undefined
      }
      refreshing={query.isRefetching && !query.isFetchingNextPage}
      onRefresh={
        online && !forbidden
          ? () => {
              query.refetch();
            }
          : undefined
      }
    />
  );
}

function ItemSummary({ item }: { item: ShowcaseItem }) {
  return (
    <>
      <AppText variant="subtitle">{item.name}</AppText>
      <AppText color={item.price ? 'primary' : 'muted'}>
        {item.price ? formattedPrice(item.price) : 'Price not listed'}
      </AppText>
    </>
  );
}
