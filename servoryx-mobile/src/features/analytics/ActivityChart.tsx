import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card, SectionHeader } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { AnalyticsPanel, AnalyticsSelect } from './AnalyticsPanel';
import type { DailyActivity } from './api';

const series = [
  { value: 'views', label: 'Views' },
  { value: 'inquiries', label: 'Inquiries' },
  { value: 'reviews', label: 'Visible reviews' },
] as const;
const chartHeight = 112;
const chartWidth = 320;
const shortDate = new Intl.DateTimeFormat(undefined, {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
});
const fullDate = new Intl.DateTimeFormat(undefined, {
  timeZone: 'UTC',
  dateStyle: 'medium',
});

function countLabel(value: number, one: string, many: string) {
  return `${value.toLocaleString()} ${value === 1 ? one : many}`;
}

export function dateLabel(date: string, full = false) {
  return (full ? fullDate : shortDate).format(new Date(date + 'T00:00:00Z'));
}

export function ActivityChart({ trend }: { trend: DailyActivity[] }) {
  const { colors, space } = useAppTheme();
  const [metric, setMetric] =
    useState<(typeof series)[number]['value']>('views');
  const [daily, setDaily] = useState(false);
  const peak = Math.max(0, ...trend.map(row => row[metric]));
  const column = chartWidth / trend.length;
  const first = dateLabel(trend[0].date);
  const last = dateLabel(trend[trend.length - 1].date);
  return (
    <Card>
      <SectionHeader title="Daily activity" />
      <AnalyticsSelect
        label="Chart metric"
        value={metric}
        options={series}
        onChange={setMetric}
      />
      <AppText variant="meta" color="muted">
        UTC days · Daily maximum {peak.toLocaleString()}
      </AppText>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Svg
          width="100%"
          height={chartHeight}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="none"
        >
          <Line
            x1={0}
            x2={chartWidth}
            y1={chartHeight - 1}
            y2={chartHeight - 1}
            stroke={colors.controlBorder}
          />
          {trend.map((row, i) => {
            const height = peak && (row[metric] / peak) * (chartHeight - 2);
            return (
              <Rect
                key={row.date}
                x={column * (i + 0.12)}
                y={chartHeight - 1 - height}
                width={column * 0.76}
                height={height}
                fill={colors.primary}
              />
            );
          })}
        </Svg>
      </View>
      <View style={[styles.axis, { gap: space[8] }]}>
        <AppText variant="meta">{first}</AppText>
        {first !== last ? <AppText variant="meta">{last}</AppText> : null}
      </View>
      <Button
        label="View daily values"
        variant="secondary"
        onPress={() => setDaily(true)}
      />
      <AnalyticsPanel
        visible={daily}
        title="Daily values"
        onClose={() => setDaily(false)}
      >
        {daily
          ? trend.map(row => (
              <View key={row.date}>
                <AppText variant="label">
                  {dateLabel(row.date, true)} UTC
                </AppText>
                <AppText>
                  {countLabel(row.views, 'view', 'views')} ·{' '}
                  {countLabel(row.inquiries, 'inquiry', 'inquiries')} ·{' '}
                  {countLabel(row.reviews, 'visible review', 'visible reviews')}
                </AppText>
              </View>
            ))
          : null}
      </AnalyticsPanel>
    </Card>
  );
}

const styles = StyleSheet.create({
  axis: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
});
