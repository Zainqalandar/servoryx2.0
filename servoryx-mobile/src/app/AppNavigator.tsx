import React from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppTheme } from '../theme/ThemeProvider';
import { useReducedMotion } from '../theme/useReducedMotion';
import { WelcomeScreen } from './WelcomeScreen';
import type { AppStack } from './navigation/types';

const Stack = createNativeStackNavigator<AppStack>();

export function AppNavigator() {
  const { colors, mode } = useAppTheme();
  const reduced = useReducedMotion();
  const theme = {
    ...DefaultTheme,
    dark: mode === 'dark',
    colors: {
      ...DefaultTheme.colors,
      background: colors.canvas,
      card: colors.surface,
      text: colors.ink,
      primary: colors.primary,
      border: colors.border,
      notification: colors.danger,
    },
  };
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator
        initialRouteName={__DEV__ ? 'Development' : 'Welcome'}
        screenOptions={{
          headerShown: false,
          animation: reduced ? 'none' : 'default',
        }}
      >
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        {__DEV__ ? (
          <Stack.Screen
            name="Development"
            getComponent={() =>
              require('../development/DevelopmentNavigator')
                .DevelopmentNavigator
            }
          />
        ) : null}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
