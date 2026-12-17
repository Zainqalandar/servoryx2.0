import React, { useRef } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { XIcon } from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import type { LucideIcon } from '../../components/icons';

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
  const { colors, mode, space } = useAppTheme();
  const reduced = useReducedMotion();
  const heading = useRef<React.ComponentRef<typeof AppText>>(null);
  const barStyle = mode === 'dark' ? 'light-content' : 'dark-content';
  return (
    <Modal
      visible={visible}
      animationType={reduced ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={() => {
        // Apply the theme after Android has created the modal's window.
        if (Platform.OS === 'android') StatusBar.setBarStyle(barStyle);
        if (heading.current)
          AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
      }}
    >
      <SafeAreaProvider>
        <StatusBar barStyle={barStyle} />
        <SafeAreaView
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[styles.flex, { backgroundColor: colors.canvas }]}
        >
          <View style={{ paddingTop: space[12], paddingBottom: space[16] }}>
            <AnalyticsHeaderButton label="Close" icon={XIcon} onPress={onClose}>
              <AppText
                ref={heading}
                accessibilityRole="header"
                variant="display"
                style={styles.flex}
              >
                {title}
              </AppText>
            </AnalyticsHeaderButton>
          </View>
          {children}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

export function AnalyticsHeaderButton({
  label,
  icon: Icon,
  onPress,
  leading = false,
  children,
}: React.PropsWithChildren<{
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  leading?: boolean;
}>) {
  const { colors, motion, radius, sizes, space } = useAppTheme();
  const button = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.center,
        {
          minWidth: sizes.touch,
          minHeight: sizes.touch,
          borderRadius: radius.control,
          backgroundColor: pressed ? colors.primarySoft : colors.transparent,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <Icon color={colors.ink} size={sizes.icon} accessible={false} />
    </Pressable>
  );
  return (
    <View style={[styles.row, usePanelGutters(), { gap: space[4] }]}>
      {leading ? button : null}
      {children}
      {leading ? null : button}
    </View>
  );
}

export function usePanelGutters(): StyleProp<ViewStyle> {
  const { sizes, space } = useAppTheme();
  return {
    width: '100%',
    maxWidth: sizes.content + space[40],
    alignSelf: 'center',
    paddingHorizontal: space[20],
  };
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { justifyContent: 'center', alignItems: 'center' },
});
