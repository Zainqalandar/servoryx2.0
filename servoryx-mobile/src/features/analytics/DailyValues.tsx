import React from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';
import TableIcon from 'lucide-react-native/icons/table-2';
import { AppText } from '../../components/AppText';
import { useAppTheme } from '../../theme/ThemeProvider';
import { AnalyticsNote, ScopeBanner } from './AnalyticsControls';
import { usePanelGutters } from './AnalyticsPanel';
import { rangeLabel } from './periods';
import type { AnalyticsData, DailyActivity } from './api';

const weekdayDate = new Intl.DateTimeFormat(undefined, {
  timeZone: 'UTC',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});
const columns = [
  { key: 'views', heading: 'Views', singular: 'view', plural: 'views' },
  {
    key: 'inquiries',
    heading: 'Inquiries',
    singular: 'inquiry',
    plural: 'inquiries',
  },
  {
    key: 'reviews',
    heading: 'Visible reviews',
    singular: 'visible review',
    plural: 'visible reviews',
  },
] as const;

type Counts = Omit<DailyActivity, 'date'>;

export function DailyValues({
  data,
  metric,
}: {
  data: AnalyticsData;
  metric: keyof Counts;
}) {
  const { colors, radius, sizes, space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const gutters = usePanelGutters();
  const stacked = width < 360 || fontScale > 1.25;
  const { trend } = data;
  const peak = Math.max(...trend.map(item => item[metric]));
  const outline = { borderColor: colors.border };

  const renderValues = (date: string, values: Counts, total = false) => (
    <View
      accessible
      accessibilityLabel={`${date}${total ? '' : ' UTC'}: ${columns
        .map(
          ({ key, singular, plural }) =>
            `${values[key].toLocaleString()} ${
              values[key] === 1 ? singular : plural
            }`,
        )
        .join(', ')}`}
      style={[
        styles.outline,
        stacked ? styles.stacked : styles.row,
        outline,
        {
          minHeight: sizes.touch,
          backgroundColor: total ? colors.primarySoft : colors.surface,
          paddingHorizontal: space[12],
          paddingVertical: space[12],
          gap: space[4],
        },
        total && [
          styles.lastRow,
          {
            borderBottomLeftRadius: radius.card,
            borderBottomRightRadius: radius.card,
          },
        ],
      ]}
    >
      <AppText
        variant={total || stacked ? 'subtitle' : 'meta'}
        style={stacked ? undefined : styles.dateCell}
      >
        {date}
      </AppText>
      {columns.map(({ key, heading }) => {
        const emphasized =
          !total && peak > 0 && key === metric && values[key] === peak;
        return (
          <AppText
            key={key}
            variant={total ? 'label' : 'meta'}
            color={emphasized ? 'primary' : 'ink'}
            style={[!stacked && styles.cell, emphasized && styles.emphasized]}
          >
            {stacked ? `${heading}: ` : ''}
            {values[key].toLocaleString()}
          </AppText>
        );
      })}
    </View>
  );

  const totals = trend.reduce(
    (sum, row) => ({
      views: sum.views + row.views,
      inquiries: sum.inquiries + row.inquiries,
      reviews: sum.reviews + row.reviews,
    }),
    { views: 0, inquiries: 0, reviews: 0 },
  );

  return (
    <FlatList
      data={trend}
      keyExtractor={row => row.date}
      contentContainerStyle={[gutters, { paddingBottom: space[24] }]}
      ListHeaderComponent={
        <>
          <View style={{ marginBottom: space[16] }}>
            <ScopeBanner
              icon={TableIcon}
              title={data.scope.name}
              subtitle={`${rangeLabel(data.period)} · UTC`}
            />
          </View>
          <View
            style={[
              styles.outline,
              styles.row,
              outline,
              {
                borderTopLeftRadius: radius.card,
                borderTopRightRadius: radius.card,
                backgroundColor: colors.canvas,
                padding: space[12],
                gap: space[4],
              },
            ]}
          >
            <AppText variant="label" color="muted" style={styles.dateCell}>
              Date · UTC
            </AppText>
            {stacked
              ? null
              : columns.map(({ key, heading }) => (
                  <AppText
                    key={key}
                    variant="label"
                    color="muted"
                    style={styles.cell}
                  >
                    {heading}
                  </AppText>
                ))}
          </View>
        </>
      }
      renderItem={({ item }) =>
        renderValues(weekdayDate.format(new Date(item.date)), item)
      }
      ListFooterComponent={
        <>
          {renderValues('Total', totals, true)}
          <View style={{ marginTop: space[16] }}>
            <AnalyticsNote>
              Repeat detail requests count as views, not unique visitors.
            </AnalyticsNote>
          </View>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  outline: { borderLeftWidth: 1, borderRightWidth: 1, borderTopWidth: 1 },
  lastRow: { borderBottomWidth: 1 },
  emphasized: { fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center' },
  stacked: { alignItems: 'flex-start' },
  dateCell: { flex: 1.7 },
  cell: { flex: 1, textAlign: 'center' },
});
