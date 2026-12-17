import React from 'react';
import { ScrollView, View } from 'react-native';
import CalendarDaysIcon from 'lucide-react-native/icons/calendar-days';
import { useAppTheme } from '../../theme/ThemeProvider';
import { AnalyticsNote, AnalyticsOption } from './AnalyticsControls';
import { usePanelGutters } from './AnalyticsPanel';
import { datesFor, periods, rangeLabel, type Period } from './periods';

export function PeriodPicker({
  value,
  today,
  onChoose,
}: {
  value: Period;
  today: number;
  onChoose: (value: Period) => void;
}) {
  const { space } = useAppTheme();
  const gutters = usePanelGutters();
  return (
    <ScrollView
      contentContainerStyle={[
        gutters,
        { gap: space[12], paddingBottom: space[24] },
      ]}
    >
      {periods.map(option => {
        const dates = rangeLabel(datesFor(option.value, today));
        return (
          <AnalyticsOption
            key={option.value}
            kind="choice"
            icon={CalendarDaysIcon}
            title={option.label}
            subtitle={dates}
            checked={value === option.value}
            onPress={() => onChoose(option.value)}
          />
        );
      })}
      <View style={{ marginTop: space[4] }}>
        <AnalyticsNote tinted>
          Periods include today and use UTC calendar days.
        </AnalyticsNote>
      </View>
    </ScrollView>
  );
}
