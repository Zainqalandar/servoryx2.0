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
}: {
  label: string;
  value: Value;
  options: ReadonlyArray<{ value: Value; label: string }>;
  onChange: (value: Value) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<React.ComponentRef<typeof View>>(null);
  const { colors, sizes, space, radius } = useAppTheme();
  const selectedLabel =
    options.find(option => option.value === value)?.label ?? value;
  return (
    <View style={{ gap: space[8] }}>
      <AppText variant="label">{label}</AppText>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selectedLabel}`}
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.row,
          {
            minHeight: sizes.control,
            gap: space[12],
            borderColor: colors.controlBorder,
            borderRadius: radius.control,
            padding: space[12],
            backgroundColor: disabled ? colors.disabledSurface : colors.surface,
          },
        ]}
      >
        <AppText style={styles.flex}>{selectedLabel}</AppText>
        <ChevronDownIcon
          size={sizes.smallIcon}
          color={colors.muted}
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
