import React, { forwardRef, useId, useState } from 'react';
import {
  Platform,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { EyeIcon, EyeOffIcon, SearchIcon } from './icons';
import { useAppTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { IconButton } from './Button';

export type TextFieldProps = TextInputProps & {
  label: string;
  hideLabel?: boolean;
  hint?: string;
  error?: string;
  trailing?: React.ReactNode;
  leading?: React.ReactNode;
};

export const TextField = forwardRef<
  React.ComponentRef<typeof TextInput>,
  TextFieldProps
>(function FieldInput(
  {
    label,
    hideLabel = false,
    hint,
    error,
    trailing,
    leading,
    style,
    onFocus,
    onBlur,
    editable = true,
    ...props
  },
  ref,
) {
  const { colors, sizes, space, radius, typography } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const id = useId();
  const description = [hint, error].filter(Boolean).join(' ');
  return (
    <View style={{ gap: space[8] }}>
      {!hideLabel ? (
        <AppText nativeID={`${id}-label`} variant="label">
          {label}
        </AppText>
      ) : null}
      <View
        style={[
          styles.row,
          (focused || error) && styles.focused,
          {
            borderColor: error
              ? colors.danger
              : focused
              ? colors.primary
              : colors.controlBorder,
            borderRadius: radius.control,
            backgroundColor: editable ? colors.surface : colors.disabledSurface,
            paddingHorizontal: space[12],
          },
        ]}
      >
        {leading}
        <TextInput
          {...props}
          ref={ref}
          editable={editable}
          allowFontScaling
          accessibilityLabel={props.accessibilityLabel ?? label}
          accessibilityLabelledBy={
            Platform.OS === 'android' && !hideLabel ? `${id}-label` : undefined
          }
          accessibilityHint={description || props.accessibilityHint}
          accessibilityState={{
            ...props.accessibilityState,
            disabled: !editable,
          }}
          placeholderTextColor={colors.muted}
          selectionColor={colors.primary}
          onFocus={event => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={event => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            typography.body,
            props.multiline ? styles.multiline : styles.singleLine,
            {
              color: colors.ink,
              minHeight: sizes.control,
              paddingVertical: space[12],
            },
            style,
          ]}
        />
        {trailing}
      </View>
      {hint ? (
        <AppText variant="meta" color="muted">
          {hint}
        </AppText>
      ) : null}
      {error ? (
        <AppText
          variant="meta"
          color="danger"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {label}: {error}
        </AppText>
      ) : null}
    </View>
  );
});

export function PasswordField(
  props: Omit<TextFieldProps, 'secureTextEntry' | 'trailing'>,
) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!visible}
      trailing={
        <IconButton
          label={`${visible ? 'Hide' : 'Show'} ${props.label.toLowerCase()}`}
          icon={visible ? EyeOffIcon : EyeIcon}
          onPress={() => setVisible(value => !value)}
        />
      }
    />
  );
}

export function TextArea(props: TextFieldProps) {
  const { space } = useAppTheme();
  return (
    <TextField
      {...props}
      multiline
      style={[{ minHeight: space[40] * 3 }, props.style]}
    />
  );
}

export function SearchField(props: TextFieldProps) {
  const { colors, sizes } = useAppTheme();
  return (
    <TextField
      returnKeyType="search"
      {...props}
      leading={
        <SearchIcon
          size={sizes.smallIcon}
          color={colors.muted}
          accessible={false}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  focused: { borderWidth: 2 },
  multiline: { textAlignVertical: 'top' },
  singleLine: { textAlignVertical: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, gap: 8 },
  input: { flex: 1, flexShrink: 1, paddingHorizontal: 0 },
});
