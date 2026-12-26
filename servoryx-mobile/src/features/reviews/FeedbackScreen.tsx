import { ReportLink } from '../admin/ReportLinks';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { CompanyHero } from '../../components/CompanySurfaces';
import { BranchHeader, ui } from '../owner/BranchUI';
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

import { RatingStars, reviewDate } from './reviewPresentation';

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
  const branchFeedback = privateList && target.scope === 'BRANCH';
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
    <View style={ui.flex}>
      {branchFeedback ? (
        <BranchHeader title="Branch feedback" back={back} />
      ) : null}
      <PublicList
        insetHandled={branchFeedback}
        bottomInset
        header={
          <View style={{ gap: space[16] }}>
            {!branchFeedback ? (
              <ChatHeader
                title={privateList ? 'Feedback' : 'Reviews'}
                onBack={back}
              />
            ) : null}
            {!online ? <OfflineBanner /> : null}
            {firstPage && !failed && branchFeedback ? (
              <>
                <AppText color="primary" style={ui.bold}>
                  {firstPage.scopeName}
                </AppText>
                <CompanyHero>
                  <View style={[ui.line, ui.wrap, { gap: space[16] }]}>
                    <AppText variant="display" color="onFeature">
                      {average === null ? 'Unrated' : average.toFixed(1)}
                    </AppText>
                    <View style={{ gap: space[8] }}>
                      {average !== null ? (
                        <RatingStars value={average} size={space[20]} accent />
                      ) : null}
                      <AppText color="featureMuted" variant="meta">
                        {count} {count === 1 ? 'review' : 'reviews'}
                      </AppText>
                    </View>
                  </View>
                </CompanyHero>
                {count ? <AppText variant="section">Reviews</AppText> : null}
              </>
            ) : firstPage && !failed ? (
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
        render={({ item }) =>
          branchFeedback ? (
            <Card style={{ gap: space[4], padding: space[16] }}>
              <View style={[styles.reviewTop, { gap: space[8] }]}>
                <RatingStars accent value={item.stars} size={space[16]} />
                <AppText variant="meta" color="muted">
                  {reviewDate.format(new Date(item.createdAt))}
                </AppText>
              </View>
              <AppText>{item.text}</AppText>
              <View style={[styles.reviewTop, { gap: space[8] }]}>
                <AppText variant="label" color="primary" style={ui.flex}>
                  {item.offering?.serviceName ?? 'Branch review'}
                </AppText>
                <ReportLink
                  label="Report"
                  target={{
                    targetType: 'REVIEW',
                    targetId: item.id,
                    title: 'Report this review',
                    feedbackBranchId: target.id,
                  }}
                />
              </View>
            </Card>
          ) : (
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
          )
        }
        empty={
          unavailable ? (
            <UnavailableState
              title={
                privateList ? 'Feedback unavailable' : 'Reviews unavailable'
              }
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
    </View>
  );
}

const styles = StyleSheet.create({
  score: { alignItems: 'center' },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
});
