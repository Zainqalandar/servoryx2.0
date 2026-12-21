import { ReportLink } from '../admin/ReportLinks';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { PackageIcon } from '../../components/icons';
import { Screen } from '../../components/Screen';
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
import {
  DiscoveryRow,
  formattedPrice,
  PageFooter,
  PublicList,
  PublicPhoto,
} from '../discovery/parts';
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

export function PublicShowcaseScreen(
  props: NativeStackScreenProps<AppStack, 'PublicShowcase'>,
) {
  return (
    <ShowcaseList navigation={props.navigation} target={props.route.params} />
  );
}
export function ManageShowcaseScreen(
  props: NativeStackScreenProps<AppStack, 'ManageShowcase'>,
) {
  return (
    <ShowcaseList
      navigation={props.navigation}
      target={props.route.params}
      manage
    />
  );
}
function ShowcaseList({
  target,
  manage = false,
  navigation,
}: {
  target: ShowcaseTarget;
  manage?: boolean;
  navigation: Pick<
    NativeStackScreenProps<AppStack, 'PublicShowcase'>['navigation'],
    'navigate' | 'goBack'
  >;
}) {
  const online = useSession(state => state.online);
  const focused = useIsFocused();
  const { space } = useAppTheme();
  const account = useInquiryAccount();
  const client = useQueryClient();
  const [lost, setLost] = useState(false);
  const queryKey = showcaseKey(target, manage ? account : null);
  const query = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam, signal }) => {
      if (!manage) {
        const result = await showcaseApi.publicList(target, pageParam, signal);
        return {
          ...result,
          items: result.items.map(item => ({ item, status: undefined })),
        };
      }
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
    enabled: online && focused && !lost && (!manage || !!account),
    refetchInterval: manage && online && focused && !lost ? 12000 : false,
  });
  const forbidden = lost || denied(query.error);
  useEffect(() => {
    if (manage && forbidden) {
      setLost(true);
      client.removeQueries({ queryKey: showcaseKey(target, account) });
    }
  }, [manage, forbidden, client, target, account]);
  const first =
    !forbidden && (!manage || focused) ? query.data?.pages[0] : undefined;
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
            manage ? (
              <ShowcaseScopeHeading target={target} name={first.scopeName} />
            ) : (
              <AppText variant="subtitle" color="muted">
                {first.scopeName}
              </AppText>
            )
          ) : null}
          {manage && first && !failed ? (
            <Button
              label="Add product"
              disabled={!online}
              onPress={() => navigation.navigate('EditShowcase', target)}
            />
          ) : null}
        </View>
      }
      render={({ item: { item, status } }) =>
        !manage ? (
          <PublicShowcaseCard
            item={item}
            onPress={() =>
              navigation.navigate('ShowcaseDetail', { ...target, id: item.id })
            }
          />
        ) : (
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
        )
      }
      empty={
        forbidden ? (
          <UnavailableState
            title={manage ? 'Workspace unavailable' : 'Listing unavailable'}
            message={
              manage
                ? 'Return to your workspace to choose a scope you can manage.'
                : 'Return to Explore to find an available listing.'
            }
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
            message={
              manage
                ? 'Add the first item to this scope.'
                : 'Published items will appear here.'
            }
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

function PublicShowcaseCard({
  item,
  onPress,
}: {
  item: ShowcaseItem;
  onPress: () => void;
}) {
  return (
    <DiscoveryRow
      title={item.name}
      label={`View ${item.name}`}
      hint={item.price ? formattedPrice(item.price) : undefined}
      onPress={onPress}
      leading={
        <PublicPhoto
          media={item.image}
          title={item.name}
          thumbnail
          placeholder={PackageIcon}
        />
      }
    >
      {item.price ? (
        <AppText variant="label" color="primary">
          {formattedPrice(item.price)}
        </AppText>
      ) : null}
      <AppText variant="label" color="primary">
        View details
      </AppText>
    </DiscoveryRow>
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

export function ShowcaseDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'ShowcaseDetail'>) {
  const target = route.params;
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
  const query = useQuery({
    queryKey: [...showcaseKey(target, null), target.id],
    queryFn: ({ signal }) => showcaseApi.publicDetail(target, signal),
    enabled: online,
  });
  const item = !query.isError ? query.data?.item : undefined;
  return (
    <Screen style={{ gap: space[16] }}>
      <ChatHeader title="Product details" onBack={navigation.goBack} />
      {!online ? <OfflineBanner /> : null}
      {denied(query.error) ? (
        <UnavailableState
          title="Listing unavailable"
          message="Return to the gallery to see published items."
        />
      ) : query.isError ? (
        <ErrorState
          title="Could not open the listing"
          message="Check your connection and try again."
          onRetry={() => {
            query.refetch();
          }}
        />
      ) : item && query.data ? (
        <>
          <PublicPhoto
            media={item.image}
            title={item.name}
            aspectRatio={1}
            fit="contain"
            showFailure
          />
          <AppText variant="display" accessibilityRole="header">
            {item.name}
          </AppText>
          <AppText color="muted">{query.data.scopeName}</AppText>
          <AppText variant="section" color={item.price ? 'primary' : 'muted'}>
            {item.price ? formattedPrice(item.price) : 'Price not listed'}
          </AppText>
          <AppText>{item.description}</AppText>
          <ReportLink
            target={{
              targetType: 'PRODUCT',
              targetId: item.id,
              title: item.name,
            }}
          />
        </>
      ) : online ? (
        <LoadingState label="Loading listing…" />
      ) : null}
    </Screen>
  );
}
