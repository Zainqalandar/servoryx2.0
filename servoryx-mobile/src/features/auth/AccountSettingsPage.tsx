import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { IconButton } from '../../components/Button';
import { ArrowLeftIcon } from '../../components/icons';
import { KeyboardForm } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import { useAppTheme } from '../../theme/ThemeProvider';

export function AccountSettingsPage({
  title,
  online,
  back,
  children,
}: React.PropsWithChildren<{
  title: string;
  online: boolean;
  back: () => void;
}>) {
  const { space } = useAppTheme();
  return (
    <KeyboardForm style={{ gap: space[16] }}>
      <View style={[styles.header, { gap: space[12] }]}>
        <IconButton
          label="Back to account"
          icon={ArrowLeftIcon}
          onPress={back}
        />
        <AppText
          variant="title"
          accessibilityRole="header"
          style={styles.title}
        >
          {title}
        </AppText>
      </View>
      {!online ? <OfflineBanner /> : null}
      {children}
    </KeyboardForm>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
});
