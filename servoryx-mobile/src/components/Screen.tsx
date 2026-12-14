import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/ThemeProvider';

type ScreenProps = React.PropsWithChildren<{
  topInset?: boolean;
  bottomInset?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>;

export function Screen({
  children,
  topInset = true,
  bottomInset = true,
  style,
  testID,
}: ScreenProps) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const gutter =
    width >= theme.sizes.widePhone ? theme.space[24] : theme.space[20];
  return (
    <ScrollView
      testID={testID}
      style={{ backgroundColor: theme.colors.canvas }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingTop: (topInset ? insets.top : 0) + theme.space[20],
          paddingBottom: (bottomInset ? insets.bottom : 0) + theme.space[24],
          paddingLeft: Math.max(gutter, insets.left),
          paddingRight: Math.max(gutter, insets.right),
        },
      ]}
    >
      <View
        style={[
          styles.content,
          { maxWidth: theme.sizes.content, gap: theme.space[24] },
          style,
        ]}
      >
        {children}
      </View>
    </ScrollView>
  );
}

export function KeyboardForm({
  children,
  avoidAndroidKeyboard = false,
  ...props
}: ScreenProps & { avoidAndroidKeyboard?: boolean }) {
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={
        Platform.OS === 'ios'
          ? 'padding'
          : avoidAndroidKeyboard
          ? 'height'
          : undefined
      }
    >
      <Screen {...props}>{children}</Screen>
    </KeyboardAvoidingView>
  );
}

export function BottomActionBar({ children }: React.PropsWithChildren) {
  const { colors, space } = useAppTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.actionBar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          gap: space[12],
          padding: space[20],
          paddingBottom: Math.max(insets.bottom, space[20]),
        },
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  actionBar: { borderTopWidth: 1 },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { width: '100%', alignSelf: 'center' },
});
