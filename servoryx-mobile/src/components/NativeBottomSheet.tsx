import React, { useMemo, useRef } from 'react';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '../content/copy';
import { useAppTheme } from '../theme/ThemeProvider';
import { useReducedMotion } from '../theme/useReducedMotion';
import { AppText } from './AppText';
import { IconButton } from './Button';
import { XIcon } from './icons';

export function NativeBottomSheet({
  visible,
  title,
  onClose,
  list = false,
  children,
}: React.PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  list?: boolean;
}>) {
  const { colors, sizes, space, radius } = useAppTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const heading = useRef<React.ComponentRef<typeof AppText>>(null);
  const handle = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderRelease: (_, { dx, dy }) => {
          if (dy >= sizes.touch && dy > Math.abs(dx)) onClose();
        },
      }),
    [onClose, sizes.touch],
  );
  return (
    <Modal
      transparent
      visible={visible}
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={onClose}
      onShow={() => {
        if (heading.current)
          AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
      }}
    >
      <KeyboardAvoidingView
        style={styles.layer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={list || Platform.OS === 'ios'}
      >
        <Pressable
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.feature + '88' },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Dismiss sheet"
          onPress={onClose}
        />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[
            styles.sheet,
            list && styles.listSheet,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.feature,
              borderTopRightRadius: radius.feature,
              paddingBottom: Math.max(insets.bottom, space[12]),
              paddingLeft: Math.max(insets.left, space[16]),
              paddingRight: Math.max(insets.right, space[16]),
            },
          ]}
        >
          <View
            {...handle.panHandlers}
            collapsable={false}
            style={[styles.handleArea, { height: space[24] }]}
          >
            <View
              style={{
                width: sizes.touch,
                height: space[4],
                borderRadius: radius.pill,
                backgroundColor: colors.controlBorder,
              }}
            />
          </View>
          <View
            style={[
              styles.heading,
              { gap: space[12], paddingBottom: space[12] },
            ]}
          >
            <AppText
              ref={heading}
              variant="section"
              accessibilityRole="header"
              style={styles.fill}
            >
              {title}
            </AppText>
            <IconButton
              label={copy.common.close}
              icon={XIcon}
              onPress={onClose}
            />
          </View>
          {list ? (
            children
          ) : (
            <ScrollView
              style={styles.content}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                gap: space[12],
                paddingBottom: space[12],
              }}
            >
              {children}
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  layer: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%' },
  listSheet: { height: '86%' },
  handleArea: { alignItems: 'center', justifyContent: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
  content: { flexGrow: 0 },
});
