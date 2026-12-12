import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppDataProvider, useAppData } from './src/context/AppDataContext';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { RootNavigator } from './src/navigation/RootNavigator';

function ThemedRoot() {
  const { profile } = useAppData();
  return (
    <ThemeProvider
      themeId={profile?.activeThemeId || 'sky_blue'}
      darkMode={profile?.darkMode || 'SYSTEM'}
    >
      <ThemedStatusBar />
      <RootNavigator />
    </ThemeProvider>
  );
}

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppDataProvider>
        <ThemedRoot />
      </AppDataProvider>
    </SafeAreaProvider>
  );
}
