import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import TableIcon from 'lucide-react-native/icons/table-2';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ChartColumnIcon, ChevronDownIcon } from '../../components/icons';
import { Card } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { AnalyticsOption } from './AnalyticsControls';
import { AnalyticsPanel, usePanelGutters } from './AnalyticsPanel';
import { DailyValues } from './DailyValues';
import type { AnalyticsData, DailyActivity } from './api';

const series = [
  { value: 'views', label: 'Views' },
  { value: 'inquiries', label: 'Inquiries' },
  { value: 'reviews', label: 'Visible reviews' },
] as const;
type Metric = (typeof series)[number]['value'];

const chartHeight = 96;
const chartWidth = 320;
const shortDate = new Intl.DateTimeFormat(undefined, {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
});
const dayOfMonth = new Intl.DateTimeFormat(undefined, {
  timeZone: 'UTC',
  day: 'numeric',
});
const compact = new Intl.NumberFormat(undefined, { notation: 'compact' });

export function ActivityChart({ data }: { data: AnalyticsData }) {
  const { colors, space, radius } = useAppTheme();
  const gutters = usePanelGutters();
  const [metric, setMetric] = useState<Metric>('views');
  const [panel, setPanel] = useState<'metric' | 'daily' | null>(null);
  const label =
    series.find(item => item.value === metric)?.label ?? series[0].label;
  return (
    <Card
      style={{ padding: space[12], gap: space[12], borderRadius: radius.card }}
    >
      <View style={[styles.heading, { gap: space[8] }]}>
        <AppText
          variant="section"
          accessibilityRole="header"
          style={styles.chartTitle}
        >
          Daily activity
        </AppText>
        <Button
          label={label}
          icon={ChevronDownIcon}
          variant="ghost"
          accessibilityLabel={`Chart metric: ${label}`}
          accessibilityState={{ expanded: panel === 'metric' }}
          style={[styles.metric, { backgroundColor: colors.primarySoft }]}
          onPress={() => setPanel('metric')}
        />
      </View>
      <Plot trend={data.trend} metric={metric} label={label} />
      <AnalyticsOption
        kind="details"
        icon={TableIcon}
        title="View daily values"
        expanded={panel === 'daily'}
        onPress={() => setPanel('daily')}
      />
      {panel ? (
        <AnalyticsPanel
          visible
          title={panel === 'daily' ? 'Daily values' : 'Chart metric'}
          onClose={() => setPanel(null)}
        >
          {panel === 'daily' ? (
            <DailyValues data={data} metric={metric} />
          ) : (
            <ScrollView
              contentContainerStyle={[
                gutters,
                { gap: space[12], paddingBottom: space[24] },
              ]}
            >
              {series.map(option => (
                <AnalyticsOption
                  key={option.value}
                  kind="choice"
                  icon={ChartColumnIcon}
                  title={option.label}
                  checked={option.value === metric}
                  onPress={() => {
                    setMetric(option.value);
                    setPanel(null);
                  }}
                />
              ))}
            </ScrollView>
          )}
        </AnalyticsPanel>
      ) : null}
    </Card>
  );
}

function Plot({
  trend,
  metric,
  label,
}: {
  trend: DailyActivity[];
  metric: Metric;
  label: string;
}) {
  const { colors, space, typography } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const peak = Math.max(...trend.map(row => row[metric]));
  const step = 10 ** Math.floor(Math.log10(Math.max(1, peak / 2)));
  const midpoint = Math.max(1, Math.ceil(peak / (2 * step)) * step);
  const top = midpoint * 2;
  const column = chartWidth / trend.length;
  const tickHeight = typography.meta.lineHeight * fontScale;
  const dates = trend.map(row => new Date(row.date));
  const showEachDay = trend.length <= 7 && width >= 340 && fontScale <= 1.3;
  const datePositions = showEachDay
    ? dates.map((_, index) => index)
    : [...new Set([0, Math.floor((dates.length - 1) / 2), dates.length - 1])];
  return (
    <View
      accessible
      accessibilityLabel={`${label} by UTC day. Daily maximum ${peak.toLocaleString()}. Use View daily values for the full breakdown.`}
      style={[styles.plot, { gap: space[8] }]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.yAxis, { height: chartHeight + tickHeight }]}
      >
        {[top, midpoint, 0].map(value => (
          <AppText key={value} variant="meta" color="muted">
            {compact.format(value)}
          </AppText>
        ))}
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.plotArea, { marginTop: tickHeight / 2 }]}
      >
        <Svg
          width="100%"
          height={chartHeight}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="none"
        >
          {[0.5, chartHeight / 2, chartHeight - 0.5].map(y => (
            <Line
              key={y}
              x1={0}
              x2={chartWidth}
              y1={y}
              y2={y}
              stroke={
                y > chartHeight / 2 ? colors.controlBorder : colors.border
              }
            />
          ))}
          {trend.map((row, index) => {
            const height = (row[metric] / top) * (chartHeight - 1);
            return height > 0 ? (
              <Rect
                key={row.date}
                x={column * (index + 0.2)}
                y={chartHeight - 1 - height}
                width={column * 0.6}
                height={height}
                rx={showEachDay ? space[4] : 0}
                fill={colors.primary}
                opacity={row[metric] === peak ? 1 : 0.72}
              />
            ) : null;
          })}
        </Svg>
        <View style={styles.dates}>
          {datePositions.map(index => (
            <AppText
              key={trend[index].date}
              variant="meta"
              color="muted"
              style={showEachDay ? styles.day : styles.sampledDay}
            >
              {(showEachDay ? dayOfMonth : shortDate).format(dates[index])}
            </AppText>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chartTitle: { flexGrow: 1, minWidth: 128 },
  plotArea: { flex: 1 },
  metric: { flexDirection: 'row-reverse', maxWidth: '100%' },
  plot: { flexDirection: 'row' },
  yAxis: { alignItems: 'flex-end', justifyContent: 'space-between' },
  dates: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, textAlign: 'center' },
  sampledDay: { flexShrink: 1 },
});
