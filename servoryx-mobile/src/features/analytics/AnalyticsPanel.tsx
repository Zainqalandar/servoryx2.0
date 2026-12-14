import React, { useRef } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { Screen } from '../../components/Screen';
import { XIcon } from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';

export function AnalyticsPanel({
  visible,
  title,
  onClose,
  children,
}: React.PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
}>) {
  const { space } = useAppTheme();
  const reduced = useReducedMotion();
  const heading = useRef<React.ComponentRef<typeof AppText>>(null);
  return (
    <Modal
      visible={visible}
      animationType={reduced ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      onShow={() => {
        if (heading.current)
          AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
      }}
    >
      <Screen>
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={{ gap: space[24] }}
        >
          <View style={[styles.header, { gap: space[12] }]}>
            <AppText
              ref={heading}
              accessibilityRole="header"
              variant="title"
              style={styles.heading}
            >
              {title}
            </AppText>
            <IconButton icon={XIcon} label="Close" onPress={onClose} />
          </View>
          {children}
        </View>
      </Screen>
    </Modal>
  );
}

export function AnalyticsSelect<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: ReadonlyArray<{ value: Value; label: string }>;
  onChange: (option: Value) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const { colors, radius, sizes, space, motion } = useAppTheme();
  const current = options.find(option => option.value === value)?.label;
  return (
    <>
      <Button
        label={`${label}: ${current ?? value}`}
        accessibilityState={{ expanded: open }}
        variant="secondary"
        onPress={() => setOpen(true)}
      />
      <AnalyticsPanel
        visible={open}
        title={label}
        onClose={() => setOpen(false)}
      >
        {options.map(option => (
          <Choice
            key={option.value}
            label={option.label}
            checked={option.value === value}
            onPress={() => {
              onChange(option.value);
              setOpen(false);
            }}
            style={{
              minHeight: sizes.touch,
              padding: space[12],
              borderRadius: radius.control,
              backgroundColor:
                option.value === value ? colors.primarySoft : colors.surface,
            }}
            pressedOpacity={motion.pressedOpacity}
          />
        ))}
      </AnalyticsPanel>
    </>
  );
}

function Choice({
  label,
  checked,
  onPress,
  style,
  pressedOpacity,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  style: ViewStyle;
  pressedOpacity: number;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        style,
        pressed && { opacity: pressedOpacity },
      ]}
    >
      <AppText variant="subtitle">{label}</AppText>
      {checked ? (
        <AppText variant="label" color="primary">
          Selected
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  heading: { flex: 1 },
  choice: { justifyContent: 'center' },
});
