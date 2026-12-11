import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  darkColors,
  lightColors,
  motion,
  radius,
  sizes,
  space,
  typography,
} from './tokens';

export type ThemeMode = 'light' | 'dark';
const makeTheme = (mode: ThemeMode) => ({
  mode,
  colors: mode === 'dark' ? darkColors : lightColors,
  motion,
  radius,
  sizes,
  space,
  typography,
});
export type AppTheme = ReturnType<typeof makeTheme>;
const ThemeContext = createContext<
  { theme: AppTheme; setMode: (mode: ThemeMode) => void } | undefined
>(undefined);

export function ThemeProvider({
  children,
  initialMode = 'light',
}: React.PropsWithChildren<{ initialMode?: ThemeMode }>) {
  const [mode, setMode] = useState(initialMode);
  const value = useMemo(() => ({ theme: makeTheme(mode), setMode }), [mode]);
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useThemeMode() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('Theme requires ThemeProvider');
  return context;
}
export const useAppTheme = () => useThemeMode().theme;
