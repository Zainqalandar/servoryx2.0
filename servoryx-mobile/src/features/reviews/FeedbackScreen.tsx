import { ReportLink } from '../admin/ReportLinks';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { StarIcon } from '../../components/icons';
import { Card } from '../../components/Surfaces';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { PageFooter, PublicList } from '../discovery/parts';
import { ChatHeader } from '../inquiries/parts';
import { denied, useInquiryAccount } from '../inquiries/queries';
import { reviewApi, type ReviewListPage, type ReviewTarget } from './reviewApi';

const reviewDate = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

function RatingStars({ value, size }: { value: number; size: number }) {
  const { colors, space } = useAppTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${value} out of 5`}
      style={[styles.ratingLine, { gap: space[4] }]}
    >
      {[0, 1, 2, 3, 4].map(index => {
        const fill = Math.min(1, Math.max(0, value - index));
        return (
          <View key={index}>
            <StarIcon size={size} color={colors.primary} accessible={false} />
            {fill > 0 ? (
              <View style={[styles.starFill, { width: size * fill }]}>
                <StarIcon
                  size={size}
                  color={colors.primary}
                  fill={colors.primary}
                  accessible={false}
                />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function PublicReviewsScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'PublicReviews'>) {
  const target = route.params;
  return (
    <FeedbackScreen
      key={target.scope + target.id}
      target={target}
      back={navigation.goBack}
    />
  );
}
export function CompanyFeedbackScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'CompanyFeedback'>) {
  const target = route.params;
  return (
    <FeedbackScreen
      key={target.scope + target.id}
      target={target}
      privateList
      back={navigation.goBack}
    />
  );
}

function FeedbackScreen({
  target,
  privateList = false,
  back,
}: {
  target: ReviewTarget;
  privateList?: boolean;
  back: () => void;
}) {
  const focused = useIsFocused();
  const online = useSession(state => state.online);
  const account = useInquiryAccount();
  const client = useQueryClient();
  const { colors, space } = useAppTheme();
  const [accessLost, setAccessLost] = useState(false);
  const queryKey = privateList
    ? ['company-feedback', account, target.scope, target.id]
    : ['discovery', 'reviews', target.scope, target.id];
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }): Promise<ReviewListPage> =>
      (privateList ? reviewApi.feedback : reviewApi.published)(
        target,
        pageParam,
        signal,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    enabled: focused && online && !accessLost && (!privateList || !!account),
    refetchInterval:
      privateList && focused && online && !accessLost ? 12000 : false,
  });
  const unavailable = accessLost || denied(query.error);
  useEffect(() => {
    if (privateList && denied(query.error)) setAccessLost(true);
  }, [privateList, query.error]);
  useEffect(() => {
    if (accessLost)
      client.removeQueries({
        queryKey: ['company-feedback', account, target.scope, target.id],
        exact: true,
      });
  }, [accessLost, client, account, target.scope, target.id]);
  const failed = query.isError && !query.isFetchNextPageError;
  const firstPage =
    !unavailable && (!privateList || focused)
      ? query.data?.pages[0]
      : undefined;
  const items =
    firstPage && !failed
      ? Array.from(
          new Map(
            query.data?.pages.flatMap(page =>
              page.items.map(review => [review.id, review] as const),
            ),
          ).values(),
        )
      : [];
  const average = firstPage?.rating.average ?? null;
  const count = firstPage?.rating.count ?? 0;
  return (
    <PublicList
      bottomInset
      header={
        <View style={{ gap: space[16] }}>
          <ChatHeader
            title={privateList ? 'Feedback' : 'Reviews'}
            onBack={back}
          />
          {!online ? <OfflineBanner /> : null}
          {firstPage && !failed ? (
            <>
              <AppText variant="subtitle">{firstPage.scopeName}</AppText>
              <Card
                style={[
                  !privateList && styles.score,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <AppText variant="display" color="primary">
                  {average === null
                    ? 'Not yet rated'
                    : privateList
                    ? `${average.toFixed(1)} out of 5`
                    : average.toFixed(1)}
                </AppText>
                {!privateList && average !== null ? (
                  <RatingStars value={average} size={24} />
                ) : null}
                <AppText variant="meta" color="muted">
                  {count} {count === 1 ? 'review' : 'reviews'}
                </AppText>
              </Card>
            </>
          ) : null}
        </View>
      }
      items={items}
      identify={review => review.id}
      render={({ item }) => (
        <Card>
          <View style={[styles.reviewTop, { gap: space[8] }]}>
            {privateList ? (
              <AppText variant="label" color="primary">
                ★ {item.stars} out of 5
              </AppText>
            ) : (
              <RatingStars value={item.stars} size={16} />
            )}
            <AppText variant="meta" color="muted">
              {reviewDate.format(new Date(item.createdAt))}
            </AppText>
          </View>
          <AppText>{item.text}</AppText>
          {item.offering ? (
            <AppText variant="meta" color="muted">
              {item.offering.branchName} · {item.offering.serviceName}
            </AppText>
          ) : null}
          <ReportLink
            target={{
              targetType: 'REVIEW',
              targetId: item.id,
              title: 'Report this review',
            }}
          />
        </Card>
      )}
      empty={
        unavailable ? (
          <UnavailableState
            title={privateList ? 'Feedback unavailable' : 'Reviews unavailable'}
            message={
              privateList
                ? 'Your access may have changed. Return to your workspace to choose another scope.'
                : 'Return to Explore to find an available listing.'
            }
          />
        ) : failed ? (
          <ErrorState
            title="Could not load reviews"
            message="Check your connection and try again."
            onRetry={() => {
              query.refetch();
            }}
          />
        ) : query.isPending && online ? (
          <LoadingState label="Loading reviews…" />
        ) : query.isSuccess ? (
          <EmptyState
            title="No reviews yet"
            message="Reviews for this selection will appear here."
          />
        ) : undefined
      }
      footer={
        firstPage && !failed && online ? (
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
      refreshing={query.isRefetching && !query.isFetchingNextPage}
      onRefresh={
        online && !unavailable
          ? () => {
              query.refetch();
            }
          : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  score: { alignItems: 'center' },
  ratingLine: { flexDirection: 'row' },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  starFill: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' },
});
