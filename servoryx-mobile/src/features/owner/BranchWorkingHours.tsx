import React, { useCallback, useState } from 'react';
import { StyleSheet, AppState, Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Controller,
  useForm,
  useFieldArray,
  useWatch,
  type Control,
  type FieldPath,
} from 'react-hook-form';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { CompanyGroup } from '../../components/CompanySurfaces';
import {
  CircleAlertIcon,
  ChevronRightIcon,
  GlobeIcon,
  PlusIcon,
  TrashIcon,
} from '../../components/icons';
import { Card } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { weekdayNames, workingHours, type BranchFields } from './forms';
import { OwnerNotice, OwnerPair } from './OwnerVisuals';
import { OwnerField, OwnerToggle, Stack } from './shared';
import { BranchSheet, ui } from './BranchUI';

const weekOrder = [1, 2, 3, 4, 5, 6, 0];
type Hours = BranchFields['workingHours'];
export function localWeekday(zone: string, now: Date) {
  try {
    const label = Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      timeZone: zone,
    }).format(now);
    const index = weekdayNames.findIndex(day => day === label);
    return index < 0 ? undefined : index;
  } catch {
    return undefined;
  }
}
export function useLocalDay(zone: string) {
  const [day, setDay] = useState(() => localWeekday(zone, new Date()));
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout>;
      function update() {
        clearTimeout(timer);
        const now = new Date();
        setDay(localWeekday(zone, now));
        timer = setTimeout(update, 60000 - (now.getTime() % 60000));
      }
      update();
      const subscription = AppState.addEventListener('change', state => {
        if (state === 'active') update();
      });
      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, [zone]),
  );
  return day;
}

const intervalsFor = (hours: Hours, day: number) =>
  hours.find(entry => entry.weekday === day)?.intervals ?? [];
const describe = (interval: Hours[number]['intervals'][number]) =>
  interval.open +
  ' – ' +
  interval.close +
  (interval.overnight ? ' next day' : '');
export function hoursToday(hours: Hours, today?: number) {
  if (today === undefined || today < 0) return 'View schedule';
  const overnight = intervalsFor(hours, (today + 6) % 7)
    .filter(period => period.overnight && period.close !== '00:00')
    .map(period => '00:00 – ' + period.close);
  return (
    [...overnight, ...intervalsFor(hours, today).map(describe)].join(', ') ||
    'Closed'
  );
}

export function WeeklySchedule({
  hours,
  today,
  edit,
}: {
  hours: Hours;
  today?: number;
  edit?: (day: number) => void;
}) {
  const { colors, sizes, space } = useAppTheme();
  return (
    <CompanyGroup>
      {weekOrder.map(day => {
        const value =
          intervalsFor(hours, day).map(describe).join('\n') || 'Closed';
        const current = day === today;
        const name = weekdayNames[day]!;
        const row = (
          <>
            <View style={[ui.line, ui.wrap, ui.flex, { gap: space[4] }]}>
              <AppText
                style={ui.bold}
                variant="meta"
                color={current ? 'primary' : 'ink'}
              >
                {name}
              </AppText>
              {current ? (
                <AppText variant="label" color="primary">
                  Today
                </AppText>
              ) : null}
            </View>
            <AppText
              variant="meta"
              style={styles.time}
              color={current ? 'primary' : value === 'Closed' ? 'muted' : 'ink'}
            >
              {value}
            </AppText>
            {edit ? (
              <ChevronRightIcon
                accessible={false}
                size={sizes.smallIcon}
                color={colors.muted}
              />
            ) : null}
          </>
        );
        const style = [
          ui.line,
          {
            minHeight: sizes.control,
            gap: space[8],
            paddingHorizontal: space[12],
            paddingVertical: space[12],
            backgroundColor: current ? colors.primarySoft : colors.surface,
          },
        ];
        return edit ? (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityHint={value}
            style={style}
            onPress={() => edit(day)}
          >
            {row}
          </Pressable>
        ) : (
          <View key={day} style={style}>
            {row}
          </View>
        );
      })}
    </CompanyGroup>
  );
}

export function BranchWorkingHours({
  control,
  disabled,
  apply,
  error,
}: {
  control: Control<BranchFields>;
  disabled: boolean;
  apply: (values: Hours) => void;
  error?: string;
}) {
  const [day, setDay] = useState<number>();
  const hours = useWatch({ control, name: 'workingHours' });
  const zone = useWatch({ control, name: 'timezone' });
  const today = useLocalDay(zone);
  const { colors, sizes } = useAppTheme();
  return (
    <Stack>
      <OwnerField
        name="timezone"
        label="Time zone"
        leading={
          <GlobeIcon
            accessible={false}
            size={sizes.smallIcon}
            color={colors.muted}
          />
        }
        control={control}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={100}
        editable={!disabled}
      />
      <AppText variant="section" accessibilityRole="header">
        Weekly hours
      </AppText>
      {error ? (
        <AppText color="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <WeeklySchedule
        hours={hours}
        today={today}
        edit={!disabled ? setDay : undefined}
      />
      {day !== undefined ? (
        <DayEditor
          day={day}
          hours={hours}
          close={() => setDay(undefined)}
          apply={apply}
        />
      ) : null}
    </Stack>
  );
}

// Isolate the sheet from the parent draft until the complete week validates.
function DayEditor({
  day,
  hours,
  apply,
  close,
}: {
  day: number;
  hours: Hours;
  apply: (hours: Hours) => void;
  close: () => void;
}) {
  const form = useForm<BranchFields>({
    defaultValues: { workingHours: hours },
  });
  const [issue, setIssue] = useState('');
  const save = () => {
    const result = workingHours.safeParse(form.getValues('workingHours'));
    form.clearErrors();
    if (result.success) {
      apply(result.data);
      close();
      return;
    }
    const first = result.error.issues[0]!;
    if (first.path[0] === day)
      form.setError(
        ('workingHours.' + first.path.join('.')) as FieldPath<BranchFields>,
        { message: first.message },
      );
    setIssue(
      first.path[0] !== day ? 'Check the next day. ' + first.message : '',
    );
  };
  return (
    <BranchSheet
      title={weekdayNames[day] + ' hours'}
      close={close}
      actions={<Button label="Apply hours" onPress={save} />}
    >
      <DayIntervals day={day} control={form.control} disabled={false} />
      {issue ? (
        <AppText accessibilityRole="alert" color="danger">
          {issue}
        </AppText>
      ) : null}
      <AppText variant="meta" color="muted">
        Use 24-hour time. You can add up to three intervals per day.
      </AppText>
    </BranchSheet>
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
            icon={TrashIcon}
            onPress={() => intervals.remove(index)}
            disabled={disabled}
          />
        </Card>
      ))}
      {open && intervals.fields.length < 3 ? (
        <Button
          label="Add interval"
          icon={PlusIcon}
          variant="ghost"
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

const styles = StyleSheet.create({
  time: { textAlign: 'right', maxWidth: '52%' },
});
