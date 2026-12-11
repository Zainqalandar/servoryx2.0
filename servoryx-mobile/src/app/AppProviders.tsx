import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';
import { SheetProvider } from '../components/Sheet';
import { ThemeProvider, useAppTheme } from '../theme/ThemeProvider';

function ThemedRoot({ children }: React.PropsWithChildren) {
  const { mode } = useAppTheme();
  return (
    <SheetProvider>
      <StatusBar
        barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
      />
      {children}
    </SheetProvider>
  );
}

export function AppProviders({ children }: React.PropsWithChildren) {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ThemeProvider>
          <ThemedRoot>{children}</ThemedRoot>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
const styles = StyleSheet.create({ root: { flex: 1 } });
