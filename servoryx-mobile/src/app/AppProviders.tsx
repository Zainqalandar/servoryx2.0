import NetInfo from '@react-native-community/netinfo';
import {
  QueryClientProvider,
  focusManager,
  onlineManager,
} from '@tanstack/react-query';
import { queryClient } from '../services/queryClient';
import { preferences } from '../services/storage';
import { restoreSession, useSession } from '../services/session';
import React, { useEffect } from 'react';
import { AppState, StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';
import { SheetProvider } from '../components/Sheet';
import { ThemeProvider, useThemeMode } from '../theme/ThemeProvider';

function ThemedRoot({ children }: React.PropsWithChildren) {
  const {
    theme: { mode },
    setMode,
  } = useThemeMode();
  useEffect(() => {
    let mounted = true;
    preferences
      .theme()
      .then(saved => {
        if (mounted && saved) setMode(saved);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [setMode]);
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
  useEffect(() => {
    restoreSession();
    const network = NetInfo.addEventListener(state => {
      const online =
        state.isConnected !== false && state.isInternetReachable !== false;
      useSession.setState({ online });
      onlineManager.setOnline(online);
    });
    const app = AppState.addEventListener('change', state =>
      focusManager.setFocused(state === 'active'),
    );
    return () => {
      network();
      app.remove();
    };
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <ThemeProvider>
            <ThemedRoot>{children}</ThemedRoot>
          </ThemeProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}
const styles = StyleSheet.create({ root: { flex: 1 } });
