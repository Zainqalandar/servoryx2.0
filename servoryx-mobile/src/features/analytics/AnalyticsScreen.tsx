import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  PermissionChangedState,
} from '../../components/States';
import { Card, SectionHeader } from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ChatHeader } from '../inquiries/parts';
import { denied } from '../inquiries/queries';
import { AnalyticsPanel, AnalyticsSelect } from './AnalyticsPanel';
import { ActivityChart, dateLabel } from './ActivityChart';
import { ScopePicker, levelLabel } from './ScopePicker';
import { analyticsApi, type AnalyticsData, type AnalyticsTarget } from './api';

const dayMs = 86_400_000;
const periods = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
] as const;
type Period = (typeof periods)[number]['value'];
const utcDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const viewLabels = {
  company: 'Company profile',
  business: 'Business profile',
  branch: 'Branch profile',
  service: 'Service detail',
  product: 'Product detail',
  portfolio: 'Portfolio detail',
} as const;

export function AnalyticsScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'Analytics'>) {
  const session = useSession(state => state.session);
  const online = useSession(state => state.online);
  const { space } = useAppTheme();
  const focused = useIsFocused();
  const account = session.state === 'active' ? session.accountId : '';
  const owner = session.state === 'active' && session.role === 'OWNER';
  const [target, setTarget] = useState<AnalyticsTarget | undefined>(
    route.params,
  );
  const [picker, setPicker] = useState(false);
  const [accessLost, setAccessLost] = useState(false);
  const [period, setPeriod] = useState<Period>('30');
  const client = useQueryClient();

  const today = Math.floor(Date.now() / dayMs) * dayMs;
  const dates = {
    from: utcDate(today - (Number(period) - 1) * dayMs),
    to: utcDate(today + dayMs),
  };
  const selectionKey = useMemo(
    () =>
      ['analytics', account, 'dashboard', target?.scope, target?.id] as const,
    [account, target?.scope, target?.id],
  );
  const enabled = !!account && !!target && online && focused && !accessLost;
  const query = useQuery({
    queryKey: [...selectionKey, dates.from, dates.to],
    enabled,
    queryFn: ({ signal }) => analyticsApi.dashboard(target!, dates, signal),
    refetchInterval: enabled ? 12000 : false,
  });
  const blocked = accessLost || denied(query.error);
  useEffect(() => {
    if (denied(query.error)) setAccessLost(true);
  }, [query.error]);
  useEffect(() => {
    if (accessLost) {
      client.removeQueries({ queryKey: selectionKey });
      client.removeQueries({ queryKey: ['analytics', account, 'scopes'] });
    }
  }, [accessLost, account, client, selectionKey]);

  const data = enabled && !query.isError && !blocked ? query.data : undefined;
  return (
    <Screen>
      <ChatHeader title="Analytics" onBack={navigation.goBack} />
      <Card feature>
        <AppText variant="display" color="onFeature">
          {data?.scope.name ?? 'Activity overview'}
        </AppText>
        <AppText color="featureMuted">
          {data
            ? data.scope.scope === 'COMPANY'
              ? 'Company-wide activity'
              : [
                  data.scope.companyName,
                  data.scope.businessName,
                  `${levelLabel[data.scope.scope]} activity`,
                ]
                  .filter(Boolean)
                  .join(' · ')
            : 'See engagement, inquiries and feedback for a scope you can access.'}
        </AppText>
      </Card>
      <Card>
        <Button
          label={
            data ? `Scope: ${levelLabel[data.scope.scope]}` : 'Choose scope'
          }
          accessibilityState={{ expanded: picker }}
          variant="secondary"
          onPress={() => setPicker(true)}
        />
        <AnalyticsSelect
          label="Period"
          value={period}
          options={periods}
          onChange={setPeriod}
        />
        <AppText variant="meta" color="muted">
          {dateLabel(dates.from)} – {dateLabel(utcDate(today), true)} UTC
        </AppText>
      </Card>
      {!online ? <OfflineBanner /> : null}
      {blocked ? (
        <PermissionChangedState
          title="Analytics access changed"
          message="Choose a scope you currently have permission to view."
          onRefresh={() => setPicker(true)}
        />
      ) : !target ? (
        <EmptyState
          title="Choose an analytics scope"
          message="Select an available scope to see its activity."
        />
      ) : online && query.isError ? (
        <ErrorState
          title="Could not load analytics"
          message="Try reloading activity for this scope and period."
          onRetry={() => {
            query.refetch();
          }}
        />
      ) : online && query.isPending ? (
        <LoadingState label="Loading analytics…" />
      ) : null}
      {data ? <Dashboard data={data} /> : null}
      <AnalyticsPanel
        visible={picker && focused}
        title="Choose scope"
        onClose={() => setPicker(false)}
      >
        {picker && focused ? (
          <View style={{ gap: space[12] }}>
            <ScopePicker
              account={account}
              owner={owner}
              online={online}
              target={target}
              onChoose={value => {
                setAccessLost(false);
                setTarget(value);
                setPicker(false);
              }}
            />
          </View>
        ) : null}
      </AnalyticsPanel>
    </Screen>
  );
}

function Dashboard({ data }: { data: AnalyticsData }) {
  const { space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const columns = width >= 360 && fontScale <= 1.3;
  const { views, inquiries, rating, enabledServices, trend } = data;
  const metrics = [
    {
      label: 'Views',
      value: views.total.toLocaleString(),
      caption: 'Public detail requests',
    },
    {
      label: 'Inquiries',
      value: inquiries.toLocaleString(),
      caption: 'New in this period',
    },
    {
      label: 'Enabled services',
      value: enabledServices.toLocaleString(),
      caption: 'Currently available by branch',
    },
    {
      label: 'Rating',
      value:
        rating.average === null
          ? 'Unrated'
          : rating.average.toFixed(1) + ' / 5',
      caption: `${rating.count.toLocaleString()} visible ${
        rating.count === 1 ? 'review' : 'reviews'
      } in this period`,
    },
  ];
  return (
    <>
      <View style={[columns && styles.columns, { gap: space[12] }]}>
        {metrics.map(metric => (
          <Card key={metric.label} style={columns && styles.metric}>
            <AppText variant="label" color="muted">
              {metric.label}
            </AppText>
            <AppText variant="section" color="primary">
              {metric.value}
            </AppText>
            <AppText variant="meta">{metric.caption}</AppText>
          </Card>
        ))}
      </View>
      {!views.total && !inquiries && !rating.count ? (
        <EmptyState
          title="No activity in this period"
          message="Views, inquiries and visible reviews will appear here when activity is recorded. Try a longer period."
        />
      ) : (
        <ActivityChart trend={trend} />
      )}
      {views.total > 0 ? (
        <Card>
          <SectionHeader title="Views by page" />
          <AppText color="muted">
            Repeat opens count as views. Visitor totals are unavailable.
          </AppText>
          {Object.entries(viewLabels).map(([key, label]) => (
            <AppText key={key}>
              {label} · {views[key as keyof typeof viewLabels].toLocaleString()}
            </AppText>
          ))}
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', flexWrap: 'wrap' },
  metric: { flexGrow: 1, flexBasis: '46%' },
});
