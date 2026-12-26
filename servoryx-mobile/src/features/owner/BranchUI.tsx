import React, { useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MapPinIcon,
  PencilIcon,
  XIcon,
  type LucideIcon,
} from '../../components/icons';
import { BottomActionBar, KeyboardForm, Screen } from '../../components/Screen';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';

export function BranchHeader({
  title,
  back,
  edit,
  editLabel = 'Edit branch',
}: {
  title: string;
  back: () => void;
  edit?: () => void;
  editLabel?: string;
}) {
  const { colors, space, sizes, typography } = useAppTheme();
  const safe = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 340;
  const side = edit && !compact ? space[40] * 2 : sizes.touch;
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        paddingTop: safe.top,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
      }}
    >
      <View
        style={[
          ui.line,
          ui.content,
          {
            maxWidth: sizes.content,
            paddingHorizontal: Math.max(safe.left, safe.right, space[8]),
            paddingVertical: space[4],
          },
        ]}
      >
        <View style={[ui.start, { width: side }]}>
          <IconButton label="Go back" icon={ChevronLeftIcon} onPress={back} />
        </View>
        <AppText
          accessibilityRole="header"
          variant="subtitle"
          style={[
            ui.flex,
            ui.center,
            { fontWeight: typography.title.fontWeight },
          ]}
        >
          {title}
        </AppText>
        <View style={[ui.end, { width: side }]}>
          {edit ? (
            compact ? (
              <IconButton label={editLabel} icon={PencilIcon} onPress={edit} />
            ) : (
              <Button
                label="Edit"
                accessibilityLabel={editLabel}
                compact
                icon={PencilIcon}
                variant="ghost"
                onPress={edit}
              />
            )
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function BranchTabs<T extends string>({
  values,
  selected,
  change,
  errors = [],
  disabled,
}: {
  values: readonly T[];
  selected: T;
  change: (value: T) => void;
  errors?: T[];
  disabled?: boolean;
}) {
  const { colors, space, sizes } = useAppTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        paddingHorizontal: Math.max(insets.left, insets.right, space[12]),
      }}
    >
      <View style={[ui.line, ui.content, { maxWidth: sizes.content }]}>
        {values.map(value => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityLabel={value}
            accessibilityHint={
              errors.includes(value) ? 'Contains errors' : undefined
            }
            accessibilityState={{ selected: value === selected, disabled }}
            disabled={disabled}
            onPress={() => {
              Keyboard.dismiss();
              change(value);
            }}
            style={[
              ui.flex,
              ui.middle,
              {
                padding: space[8],
                minHeight: sizes.touch,
                borderBottomWidth: space[4],
                borderColor:
                  selected === value ? colors.primary : colors.transparent,
              },
            ]}
          >
            <AppText
              variant="meta"
              style={[ui.center, ui.bold]}
              color={value === selected ? 'primary' : 'muted'}
            >
              {value}
              {errors.includes(value) ? (
                <AppText color="danger"> •</AppText>
              ) : null}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function BranchPage({
  children,
  header,
  actions,
  section,
  full = false,
}: React.PropsWithChildren<{
  header: React.ReactNode;
  actions?: React.ReactNode;
  section?: string;
  full?: boolean;
}>) {
  const { colors, space } = useAppTheme();
  const { height, fontScale } = useWindowDimensions();
  const dock = !!actions && height >= 560 && fontScale <= 1.5;
  const content = {
    topInset: false,
    bottomInset: !dock && (full || !!actions),
    style: { gap: space[16] },
  };
  return (
    <View style={[ui.flex, { backgroundColor: colors.canvas }]}>
      {header}
      {actions ? (
        <KeyboardForm
          key={section}
          {...content}
          avoidAndroidKeyboard
          footer={
            dock ? <BottomActionBar>{actions}</BottomActionBar> : undefined
          }
        >
          {children}
          {!dock ? actions : null}
        </KeyboardForm>
      ) : (
        <Screen {...content}>{children}</Screen>
      )}
    </View>
  );
}

export function BranchScopeLine({ scope }: { scope: string[] }) {
  const { colors, sizes, space } = useAppTheme();
  return (
    <View style={[ui.line, ui.wrap, { gap: space[4] }]}>
      <MapPinIcon size={space[16]} color={colors.primary} accessible={false} />
      {scope.slice(-2).map((name, n) => (
        <React.Fragment key={n}>
          {n ? (
            <ChevronRightIcon
              size={space[16]}
              color={colors.muted}
              accessible={false}
            />
          ) : null}
          <AppText
            variant="meta"
            color={n ? 'primary' : 'muted'}
            style={[{ minHeight: sizes.smallIcon }, n === 1 && ui.bold]}
          >
            {name}
          </AppText>
        </React.Fragment>
      ))}
    </View>
  );
}

export function IconTile({
  icon: Icon,
  tone = 'primary',
}: {
  icon: LucideIcon;
  tone?: 'primary' | 'warning' | 'plumbing' | 'danger';
}) {
  const { colors, radius, space, sizes } = useAppTheme();
  return (
    <View
      style={[
        ui.middle,
        {
          width: space[40],
          height: space[40],
          backgroundColor: colors[`${tone}Soft`],
          borderRadius: radius.control,
        },
      ]}
    >
      <Icon
        accessible={false}
        size={sizes.icon}
        color={tone === 'warning' ? colors.warningInk : colors[tone]}
      />
    </View>
  );
}

export function BranchSheet({
  title,
  close,
  children,
  actions,
  locked = false,
}: React.PropsWithChildren<{
  title: string;
  close: () => void;
  actions?: React.ReactNode;
  locked?: boolean;
}>) {
  const { colors, space, radius, sizes } = useAppTheme();
  const safe = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const dismiss = () => {
    if (!locked) close();
  };
  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={dismiss}
    >
      <SafeAreaProvider>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[
            ui.flex,
            ui.bottom,
            {
              paddingTop: safe.top + space[12],
              backgroundColor: colors.photoScrim + '80',
            },
          ]}
        >
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={dismiss}
          />
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={dismiss}
            style={[
              ui.content,
              ui.shrink,
              {
                backgroundColor: colors.surface,
                maxWidth: sizes.content,
                borderTopLeftRadius: radius.feature,
                borderTopRightRadius: radius.feature,
                paddingHorizontal: Math.max(space[20], safe.left, safe.right),
                paddingBottom: Math.max(safe.bottom, space[12]),
              },
            ]}
          >
            <View
              style={[
                ui.handle,
                {
                  width: space[40],
                  height: space[4],
                  backgroundColor: colors.border,
                  borderRadius: radius.pill,
                  marginVertical: space[8],
                },
              ]}
            />
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                gap: space[16],
                paddingBottom: space[8],
              }}
            >
              <View style={[ui.line, { gap: space[8] }]}>
                <AppText
                  variant="section"
                  accessibilityRole="header"
                  style={ui.flex}
                >
                  {title}
                </AppText>
                <IconButton
                  label="Close"
                  icon={XIcon}
                  onPress={dismiss}
                  disabled={locked}
                />
              </View>
              {children}
              {actions}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaProvider>
    </Modal>
  );
}

// React Navigation replays the original removal action, including an iOS back gesture.
export function useDraftGuard(dirty: boolean, busy: boolean) {
  const navigation = useNavigation();
  const [leave, setLeave] = useState<(() => void) | undefined>();
  const committed = useRef(false);
  usePreventRemove(dirty || busy, ({ data }) => {
    const proceed = () => navigation.dispatch(data.action);
    if (committed.current) proceed();
    else if (!busy) setLeave(() => proceed);
  });
  const close = () => setLeave(undefined);
  return {
    release: () => {
      committed.current = true;
    },
    prompt: leave ? (
      <BranchSheet
        title="Discard changes?"
        close={close}
        actions={
          <>
            <Button label="Keep editing" onPress={close} />
            <Button
              label="Discard changes"
              variant="dangerGhost"
              onPress={() => {
                close();
                leave();
              }}
            />
          </>
        }
      >
        <AppText color="muted">
          Leaving now will discard your unsaved changes.
        </AppText>
      </BranchSheet>
    ) : null,
  };
}

export function ListRow({
  children,
  first,
  last,
  onPress,
  label,
  hint,
}: React.PropsWithChildren<{
  first: boolean;
  last: boolean;
  onPress?: () => void;
  label: string;
  hint?: string;
}>) {
  const { colors, space, radius, sizes } = useAppTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        ui.line,
        {
          gap: space[12],
          padding: space[12],
          minHeight: sizes.control,
          backgroundColor: pressed ? colors.primarySoft : colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderTopWidth: first ? 1 : 0,
          borderTopLeftRadius: first ? radius.card : 0,
          borderTopRightRadius: first ? radius.card : 0,
          borderBottomLeftRadius: last ? radius.card : 0,
          borderBottomRightRadius: last ? radius.card : 0,
        },
      ]}
    >
      {children}
      {onPress ? (
        <ChevronRightIcon
          color={colors.muted}
          size={sizes.smallIcon}
          accessible={false}
        />
      ) : null}
    </Pressable>
  );
}

export const ui = StyleSheet.create({
  start: { alignItems: 'flex-start' },
  end: { alignItems: 'flex-end' },
  bottom: { justifyContent: 'flex-end' },
  shrink: { flexShrink: 1 },
  handle: { alignSelf: 'center' },
  outline: { borderWidth: 1 },
  ring: { borderWidth: 2 },
  trailing: { marginLeft: 'auto' },

  flex: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  wrap: { flexWrap: 'wrap' },
  center: { textAlign: 'center' },
  content: { width: '100%', alignSelf: 'center' },
  bold: { fontWeight: '600' },
  clip: { overflow: 'hidden' },
});
