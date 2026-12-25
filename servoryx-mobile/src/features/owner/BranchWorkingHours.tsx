import React from 'react';
import { View } from 'react-native';
import {
  Controller,
  useFieldArray,
  useWatch,
  type Control,
  type FieldErrors,
} from 'react-hook-form';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import {
  CircleAlertIcon,
  ClockIcon,
  PlusIcon,
  XIcon,
} from '../../components/icons';
import { Card, SectionHeader } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { weekdayNames, type BranchFields } from './forms';
import { OwnerNotice, OwnerPair } from './OwnerVisuals';
import { OwnerField, OwnerToggle, Stack } from './shared';

const weekOrder = [1, 2, 3, 4, 5, 6, 0];

export function BranchWorkingHours({
  control,
  day,
  onDay,
  disabled,
  error,
}: {
  control: Control<BranchFields>;
  day: number | undefined;
  onDay: (day: number | undefined) => void;
  disabled: boolean;
  error: FieldErrors<BranchFields>['workingHours'];
}) {
  const { space } = useAppTheme();
  const hours = useWatch({ control, name: 'workingHours' });
  return (
    <Stack>
      <SectionHeader
        title="Working hours"
        description="Choose a day to set its opening hours."
      />
      <CompanyGroup>
        {weekOrder.map(weekday => {
          const intervals = hours[weekday]?.intervals ?? [];
          const summary = intervals.length
            ? intervals
                .map(({ open, close, overnight }) =>
                  open && close
                    ? open + '–' + close + (overnight ? ' next day' : '')
                    : 'Incomplete hours',
                )
                .join(', ')
            : 'Closed';
          return (
            <View key={weekday}>
              <CompanyRow
                title={weekdayNames[weekday]!}
                icon={ClockIcon}
                detail={summary}
                expanded={day === weekday}
                onPress={
                  disabled
                    ? undefined
                    : () => onDay(day === weekday ? undefined : weekday)
                }
              />
              {day === weekday ? (
                <View
                  style={{
                    paddingHorizontal: space[12],
                    paddingBottom: space[12],
                  }}
                >
                  <DayIntervals
                    day={weekday}
                    control={control}
                    disabled={disabled}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </CompanyGroup>
      {error?.message ? (
        <AppText color="danger" accessibilityRole="alert">
          {error.message}
        </AppText>
      ) : null}
      <OwnerField
        name="timezone"
        label="Timezone"
        control={control}
        hint="Hours are shown in this local timezone."
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={100}
        editable={!disabled}
      />
    </Stack>
  );
}

function DayIntervals({
  day,
  control,
  disabled,
}: {
  day: number;
  control: Control<BranchFields>;
  disabled: boolean;
}) {
  const { space } = useAppTheme();
  const name = `workingHours.${day}.intervals` as const;
  const intervals = useFieldArray({ control, name });
  const open = intervals.fields.length > 0;
  return (
    <Stack>
      <OwnerToggle
        label={'Open on ' + weekdayNames[day]}
        checked={open}
        disabled={disabled}
        change={enabled =>
          intervals.replace(
            enabled
              ? [{ open: '09:00', close: '17:00', overnight: false }]
              : [],
          )
        }
      />
      {intervals.fields.map((field, index) => (
        <Card key={field.id} style={{ padding: space[12] }}>
          <OwnerPair>
            <OwnerField
              control={control}
              name={`${name}.${index}.open` as const}
              label={'Opening time ' + (index + 1)}
              placeholder="09:00"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              editable={!disabled}
            />
            <OwnerField
              control={control}
              name={`${name}.${index}.close` as const}
              label={'Closing time ' + (index + 1)}
              placeholder="17:00"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              editable={!disabled}
            />
          </OwnerPair>
          <Controller
            control={control}
            name={`${name}.${index}.overnight` as const}
            render={({ field: value, formState }) => {
              const overlap =
                formState.errors.workingHours?.[day]?.intervals?.[index]?.open
                  ?.message;
              return (
                <Stack>
                  <OwnerToggle
                    label="Closes the next day"
                    checked={value.value}
                    change={value.onChange}
                    disabled={disabled}
                  />
                  {overlap?.startsWith('Overlaps') ? (
                    <OwnerNotice
                      title="Intervals overlap"
                      message={overlap}
                      tone="danger"
                      icon={CircleAlertIcon}
                    />
                  ) : null}
                </Stack>
              );
            }}
          />
          <IconButton
            label={'Remove interval ' + (index + 1)}
            icon={XIcon}
            onPress={() => intervals.remove(index)}
            disabled={disabled}
          />
        </Card>
      ))}
      {open && intervals.fields.length < 3 ? (
        <Button
          label="Add interval"
          icon={PlusIcon}
          variant="secondary"
          disabled={disabled}
          onPress={() =>
            intervals.append(
              { open: '', close: '', overnight: false },
              { shouldFocus: false },
            )
          }
        />
      ) : null}
    </Stack>
  );
}
