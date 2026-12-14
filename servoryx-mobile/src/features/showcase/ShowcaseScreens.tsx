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

const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const kindLabel = (target: ShowcaseTarget) =>
  target.kind === 'products' ? 'Products' : 'Portfolio';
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
  const product = target.kind === 'products';
  return (
    <PublicList
      bottomInset
      items={rows}
      identify={row => row.item.id}
      header={
        <View style={{ gap: space[16] }}>
          <ChatHeader title={kindLabel(target)} onBack={navigation.goBack} />
          {!online ? <OfflineBanner /> : null}
          {first && !failed ? (
            <ShowcaseScopeHeading target={target} name={first.scopeName} />
          ) : null}
          {manage && first && !failed ? (
            <Button
              label={product ? 'Add product' : 'Add portfolio post'}
              disabled={!online}
              onPress={() => navigation.navigate('EditShowcase', target)}
            />
          ) : null}
        </View>
      }
      render={({ item: { item, status } }) => (
        <Card>
          {!manage ? (
            <PublicPhoto
              media={'image' in item ? item.image : item.media[0] ?? null}
              title={'name' in item ? item.name : 'Portfolio photo'}
            />
          ) : null}
          <ItemSummary item={item} />
          {status ? (
            <StatusBadge
              label={status}
              tone={status === 'Published' ? 'success' : 'neutral'}
            />
          ) : null}
          <Button
            variant="secondary"
            label={
              manage
                ? product
                  ? 'Edit product'
                  : 'Edit post'
                : product
                ? 'View product'
                : 'View post'
            }
            accessibilityLabel={`${manage ? 'Edit' : 'View'} ${
              'name' in item ? item.name : item.caption.slice(0, 96)
            }`}
            onPress={() =>
              navigation.navigate(manage ? 'EditShowcase' : 'ShowcaseDetail', {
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
            title={product ? 'No products yet' : 'No portfolio posts yet'}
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

function ItemSummary({ item }: { item: ShowcaseItem }) {
  return 'name' in item ? (
    <>
      <AppText variant="subtitle">{item.name}</AppText>
      <AppText color={item.price ? 'primary' : 'muted'}>
        {item.price ? formattedPrice(item.price) : 'Price not listed'}
      </AppText>
    </>
  ) : (
    <>
      <AppText variant="subtitle">{item.caption}</AppText>
      <AppText color="muted" variant="meta">
        {date.format(new Date(item.createdAt))}
      </AppText>
    </>
  );
}

export function ShowcaseDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'ShowcaseDetail'>) {
  const target = route.params;
  const online = useSession(state => state.online);
  const query = useQuery({
    queryKey: [...showcaseKey(target, null), target.id],
    queryFn: ({ signal }) => showcaseApi.publicDetail(target, signal),
    enabled: online,
  });
  const item = !query.isError ? query.data?.item : undefined;
  return (
    <Screen>
      <ChatHeader
        title={
          target.kind === 'products' ? 'Product details' : 'Portfolio post'
        }
        onBack={navigation.goBack}
      />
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
          <ShowcaseScopeHeading target={target} name={query.data.scopeName} />
          <Card>
            <ItemSummary item={item} />
            {'description' in item ? (
              <AppText>{item.description}</AppText>
            ) : null}
          </Card>
          {('image' in item ? [item.image] : item.media).map(photo => (
            <Card key={photo.assetId}>
              <PublicPhoto
                media={photo}
                title={'name' in item ? item.name : 'Portfolio photo'}
                showFailure
              />
            </Card>
          ))}
          <ReportLink target={{
            targetType: target.kind === 'products' ? 'PRODUCT' : 'PORTFOLIO',
            targetId: item.id,
            title: 'name' in item ? item.name : 'Report this portfolio post',
          }} />
        </>
      ) : online ? (
        <LoadingState label="Loading listing…" />
      ) : null}
    </Screen>
  );
}
