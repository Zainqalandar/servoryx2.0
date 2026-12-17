import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CheckIcon, ChevronDownIcon } from './icons';
import { useAppTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Sheet } from './Sheet';

export function SelectField<Value extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  onFeature = false,
  triggerText,
}: {
  label: string;
  value: Value;
  options: ReadonlyArray<{ value: Value; label: string }>;
  onChange: (value: Value) => void;
  disabled?: boolean;
  onFeature?: boolean;
  triggerText?: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<React.ComponentRef<typeof View>>(null);
  const { colors, sizes, space, radius } = useAppTheme();
  const selectedLabel =
    options.find(option => option.value === value)?.label ?? value;
  const outline = onFeature && !!triggerText;
  return (
    <View style={{ gap: space[8] }}>
      {!triggerText ? (
        <AppText variant="label" color={onFeature ? 'onFeature' : 'ink'}>
          {label}
        </AppText>
      ) : null}
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={triggerText ?? `${label}: ${selectedLabel}`}
        accessibilityValue={triggerText ? { text: selectedLabel } : undefined}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.row,
          {
            minHeight: sizes.control,
            gap: space[12],
            borderColor: outline ? colors.featureMuted : colors.controlBorder,
            borderRadius: radius.control,
            padding: space[12],
            backgroundColor: disabled
              ? colors.disabledSurface
              : outline
              ? colors.transparent
              : colors.surface,
          },
        ]}
      >
        <AppText
          style={styles.flex}
          color={outline && !disabled ? 'onFeature' : 'ink'}
        >
          {triggerText ?? selectedLabel}
        </AppText>
        <ChevronDownIcon
          size={sizes.smallIcon}
          color={outline && !disabled ? colors.onFeature : colors.muted}
          accessible={false}
        />
      </Pressable>
      <Sheet
        visible={open}
        title={label}
        onClose={() => setOpen(false)}
        returnFocusTo={trigger}
      >
        {options.map(option => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: option.value === value }}
            onPress={() => {
              onChange(option.value);
              setOpen(false);
            }}
            style={[
              styles.row,
              {
                minHeight: sizes.touch,
                padding: space[12],
                gap: space[12],
                borderRadius: radius.control,
                backgroundColor:
                  option.value === value ? colors.primarySoft : colors.surface,
              },
            ]}
          >
            <AppText style={styles.flex}>{option.label}</AppText>
            {option.value === value ? (
              <CheckIcon
                size={sizes.smallIcon}
                color={colors.primary}
                accessible={false}
              />
            ) : null}
          </Pressable>
        ))}
      </Sheet>
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  flex: { flex: 1 },
});
