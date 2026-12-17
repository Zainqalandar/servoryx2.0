import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import CalendarDaysIcon from 'lucide-react-native/icons/calendar-days';
import ChevronLeftIcon from 'lucide-react-native/icons/chevron-left';
import ListChecksIcon from 'lucide-react-native/icons/list-checks';
import MessagesIcon from 'lucide-react-native/icons/messages-square';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ChartColumnIcon, EyeIcon, StarIcon } from '../../components/icons';
import { BottomActionBar, Screen } from '../../components/Screen';
import {
  EmptyState,
  LoadingState,
  OfflineBanner,
} from '../../components/States';
import { Card, Divider, SectionHeader } from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { denied } from '../inquiries/queries';
import { ActivityChart } from './ActivityChart';
import {
  AnalyticsOption,
  levelLabel,
  ScopeBanner,
  scopeIcon,
} from './AnalyticsControls';
import { AnalyticsHeaderButton, AnalyticsPanel } from './AnalyticsPanel';
import { AnalyticsRecovery } from './AnalyticsRecovery';
import { PeriodPicker } from './PeriodPicker';
import { ScopePicker } from './ScopePicker';
import { analyticsApi, type AnalyticsData, type AnalyticsTarget } from './api';
import { datesFor, dayMs, periods, rangeLabel, type Period } from './periods';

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
  const { colors, space } = useAppTheme();
  const focused = useIsFocused();
  const account = session.state === 'active' ? session.accountId : '';
  const owner = session.state === 'active' && session.role === 'OWNER';
  const [target, setTarget] = useState<AnalyticsTarget | undefined>(
    route.params,
  );
  const [panel, setPanel] = useState<'scope' | 'period' | null>(null);
  const [accessLost, setAccessLost] = useState(false);
  const [period, setPeriod] = useState<Period>(30);
  const client = useQueryClient();

  const today = Math.floor(Date.now() / dayMs) * dayMs;
  const dates = datesFor(period, today);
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
  const failed = !blocked && online && query.isError;
  const canShowScope = !blocked && !failed;
  const periodLabel = periods.find(option => option.value === period)!.label;
  const shownDates = data?.period ?? dates;
  const dateText = `${rangeLabel(shownDates)} · UTC`;
  const recovery = blocked || failed;

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <SafeAreaView edges={['top', 'left', 'right']}>
        <View style={{ paddingVertical: space[4] }}>
          <AnalyticsHeaderButton
            label="Go back"
            icon={ChevronLeftIcon}
            leading
            onPress={navigation.goBack}
          >
            <AppText variant="title" accessibilityRole="header">
              Analytics
            </AppText>
          </AnalyticsHeaderButton>
        </View>
        <Divider />
      </SafeAreaView>
      <Screen
        topInset={false}
        bottomInset={!recovery}
        style={{ gap: space[12] }}
        footer={
          recovery ? (
            <BottomActionBar>
              {blocked ? (
                <Button
                  label="Choose scope"
                  onPress={() => setPanel('scope')}
                />
              ) : (
                <>
                  <Button
                    label="Try again"
                    loading={query.isFetching}
                    onPress={() => {
                      query.refetch();
                    }}
                  />
                  <Button
                    label="Change scope"
                    variant="ghost"
                    onPress={() => setPanel('scope')}
                  />
                </>
              )}
            </BottomActionBar>
          ) : undefined
        }
      >
        {canShowScope ? (
          <ScopeBanner
            icon={scopeIcon[data?.scope.scope ?? target?.scope ?? 'COMPANY']}
            title={data?.scope.name ?? 'Choose scope'}
            subtitle={
              data
                ? [
                    data.scope.scope === 'COMPANY'
                      ? null
                      : data.scope.companyName,
                    data.scope.businessName,
                    `${levelLabel[data.scope.scope]} scope`,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : undefined
            }
            expanded={panel === 'scope'}
            onPress={() => setPanel('scope')}
          />
        ) : null}
        {!blocked ? (
          <AnalyticsOption
            kind="period"
            icon={CalendarDaysIcon}
            title={periodLabel}
            subtitle={dateText}
            label={`Period: ${periodLabel}, ${dateText}`}
            expanded={panel === 'period'}
            onPress={() => setPanel('period')}
          />
        ) : null}
        {!online && !blocked ? <OfflineBanner /> : null}
        {recovery ? (
          <AnalyticsRecovery blocked={blocked} />
        ) : !target ? (
          <EmptyState
            title="Choose an analytics scope"
            message="Select an available scope to see its activity."
          />
        ) : online && query.isPending ? (
          <LoadingState label="Loading analytics…" />
        ) : null}
        {data ? <Dashboard data={data} /> : null}
      </Screen>
      {panel && focused && (panel === 'scope' || !blocked) ? (
        <AnalyticsPanel
          visible
          title={panel === 'scope' ? 'Choose scope' : 'Choose period'}
          onClose={() => setPanel(null)}
        >
          {panel === 'scope' ? (
            <ScopePicker
              key={blocked ? 'access-changed' : 'choose-scope'}
              account={account}
              owner={owner}
              online={online}
              target={target}
              onChoose={value => {
                if (value.id !== target?.id || value.scope !== target?.scope) {
                  client.removeQueries({ queryKey: selectionKey });
                } else if (failed) {
                  query.refetch();
                }
                setAccessLost(false);
                setTarget(value);
                setPanel(null);
              }}
            />
          ) : (
            <PeriodPicker
              value={period}
              today={today}
              onChoose={value => {
                setPeriod(value);
                setPanel(null);
              }}
            />
          )}
        </AnalyticsPanel>
      ) : null}
    </View>
  );
}

function Dashboard({ data }: { data: AnalyticsData }) {
  const { colors, radius, sizes, space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const columns = width >= 360 && fontScale <= 1.3;
  const { views, inquiries, rating, enabledServices } = data;
  const metrics = [
    {
      label: 'Detail views',
      icon: EyeIcon,
      value: views.total.toLocaleString(),
      caption: 'Public detail requests',
    },
    {
      label: 'Inquiries',
      icon: MessagesIcon,
      value: inquiries.toLocaleString(),
      caption: 'New in this period',
    },
    {
      label: 'Enabled services',
      icon: ListChecksIcon,
      value: enabledServices.toLocaleString(),
      caption: 'Branch offerings now',
    },
    {
      label: 'Rating',
      icon: StarIcon,
      value:
        rating.average === null
          ? 'Unrated'
          : rating.average.toFixed(1) + ' / 5',
      caption: `${rating.count.toLocaleString()} visible ${
        rating.count === 1 ? 'review' : 'reviews'
      }`,
    },
  ];

  return (
    <>
      <View style={[columns && styles.columns, { gap: space[8] }]}>
        {metrics.map(({ label, icon: Icon, value, caption }) => (
          <Card
            key={label}
            style={[
              styles.metricCard,
              columns && styles.metric,
              { padding: space[12], gap: space[4] },
            ]}
          >
            <View style={[styles.label, { gap: space[4] }]}>
              <View
                style={[
                  styles.icon,
                  {
                    padding: space[4],
                    borderRadius: radius.control,
                    backgroundColor: colors.primarySoft,
                  },
                ]}
              >
                <Icon
                  size={sizes.smallIcon}
                  color={colors.primary}
                  accessible={false}
                />
              </View>
              <AppText variant="label" color="muted" style={styles.screen}>
                {label}
              </AppText>
            </View>
            <AppText variant="title">{value}</AppText>
            <AppText variant="meta" color="muted">
              {caption}
            </AppText>
          </Card>
        ))}
      </View>
      {!views.total && !inquiries && !rating.count ? (
        <Card
          style={{
            backgroundColor: colors.primarySoft,
            borderColor: colors.primarySoft,
            padding: space[16],
            gap: space[8],
          }}
        >
          <View
            style={[
              styles.icon,
              {
                padding: space[8],
                borderRadius: radius.control,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <ChartColumnIcon
              size={sizes.icon}
              color={colors.primary}
              accessible={false}
            />
          </View>
          <AppText variant="section" accessibilityRole="header">
            No activity in this period
          </AppText>
          <AppText color="muted">
            No views, inquiries or visible reviews were recorded. Try a longer
            period.
          </AppText>
        </Card>
      ) : (
        <ActivityChart data={data} />
      )}
      {views.total > 0 ? (
        <Card>
          <SectionHeader title="Views by page" />
          <AppText color="muted">
            Repeat detail requests count as views, not unique visitors.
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
  screen: { flex: 1 },
  columns: { flexDirection: 'row', flexWrap: 'wrap' },
  metric: { flexGrow: 1, flexBasis: '46%' },
  metricCard: { minHeight: 100 },
  label: { flexDirection: 'row', alignItems: 'center' },
  icon: { alignSelf: 'flex-start' },
});
