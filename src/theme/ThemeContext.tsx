import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { AppThemeColors, THEME_PRESETS } from './tokens';

interface ThemeContextValue {
  colors: AppThemeColors;
  isDark: boolean;
  themeId: string;
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: THEME_PRESETS[0].light,
  isDark: false,
  themeId: 'sky_blue',
});

export function ThemeProvider({
  themeId,
  darkMode,
  children,
}: {
  themeId: string;
  darkMode: 'SYSTEM' | 'LIGHT' | 'DARK';
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme();

  const value = useMemo(() => {
    const preset = THEME_PRESETS.find((t) => t.id === themeId) ?? THEME_PRESETS[0];
    const isDark =
      darkMode === 'DARK' || (darkMode === 'SYSTEM' && systemScheme === 'dark');
    return {
      colors: isDark ? preset.dark : preset.light,
      isDark,
      themeId: preset.id,
    };
  }, [themeId, darkMode, systemScheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
