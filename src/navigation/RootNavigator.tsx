import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import {
  consumeInitialWidgetLaunchAction,
  subscribeToWidgetLaunchActions,
  WidgetLaunchAction,
} from '../services/widgetsService';
import { MyBooksScreen } from '../screens/MyBooksScreen';
import { GoalsScreen } from '../screens/GoalsScreen';
import { StatsScreen } from '../screens/StatsScreen';
import { AssistantScreen } from '../screens/AssistantScreen';
import { BookDetailScreen } from '../screens/BookDetailScreen';
import { ReadingTimerScreen } from '../screens/ReadingTimerScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { GoodreadsScreen } from '../screens/GoodreadsScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef<any>();

function FloatingTabItem({
  label,
  focused,
  onPress,
  onLongPress,
  renderIcon,
  activeColor,
  inactiveColor,
}: {
  label: string;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  renderIcon: (color: string) => React.ReactNode;
  activeColor: string;
  inactiveColor: string;
}) {
  const scaleAnim = useRef(new Animated.Value(focused ? 1.06 : 1)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: focused ? 1.06 : 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [focused, scaleAnim]);

  const color = focused ? activeColor : inactiveColor;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={focused ? { selected: true } : {}}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.78}
      style={styles.tabItem}
    >
      <Animated.View style={{ transform: [{ scale: scaleAnim }], alignItems: 'center', gap: 2 }}>
        {renderIcon(color)}
        <Text
          numberOfLines={1}
          style={[
            styles.tabLabel,
            {
              color,
              fontWeight: focused ? '800' : '600',
            },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function FloatingBooklyTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const meta: Record<string, { label: string; icon: (c: string, focused: boolean) => React.ReactNode }> = {
    'My Books': {
      label: 'MY BOOKS',
      icon: (c, f) => (
        <MaterialCommunityIcons name={f ? 'bookshelf' : 'bookshelf'} size={22} color={c} />
      ),
    },
    Goals: {
      label: 'GOALS',
      icon: (c, f) => (
        <Ionicons name={f ? 'trophy' : 'trophy-outline'} size={21} color={c} />
      ),
    },
    Stats: {
      label: 'STATS',
      icon: (c, f) => (
        <Ionicons name={f ? 'stats-chart' : 'stats-chart-outline'} size={21} color={c} />
      ),
    },
    Assistant: {
      label: 'ASSISTANT',
      icon: (c) => <MaterialCommunityIcons name="owl" size={22} color={c} />,
    },
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.floatingWrap,
        { bottom: Math.max(14, insets.bottom + 10) },
      ]}
    >
      <View
        style={[
          styles.floatingPill,
          {
            backgroundColor: isDark ? 'rgba(30,34,40,0.96)' : 'rgba(255,255,255,0.97)',
            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const item = meta[route.name] || {
            label: route.name.toUpperCase(),
            icon: (c: string) => <Ionicons name="ellipse" size={20} color={c} />,
          };
          return (
            <FloatingTabItem
              key={route.key}
              label={item.label}
              focused={focused}
              activeColor={colors.primary}
              inactiveColor={colors.textMuted}
              renderIcon={(c) => item.icon(c, focused)}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
              onLongPress={() => {
                navigation.emit({
                  type: 'tabLongPress',
                  target: route.key,
                });
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <FloatingBooklyTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="My Books" component={MyBooksScreen} />
      <Tab.Screen name="Goals" component={GoalsScreen} />
      <Tab.Screen name="Stats" component={StatsScreen} />
      <Tab.Screen name="Assistant" component={AssistantScreen} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { isReady, profile, books } = useAppData();
  const { colors } = useTheme();
  const pendingRef = useRef<WidgetLaunchAction | null>(null);

  const dispatchLaunchAction = useCallback(
    (payload: WidgetLaunchAction | null) => {
      if (!payload) return;
      if (!navigationRef.isReady()) {
        pendingRef.current = payload;
        return;
      }
      if (payload.action === 'OPEN_TIMER' && payload.bookId) {
        const exists = books.some((b) => b.localId === payload.bookId);
        if (exists) {
          navigationRef.navigate('ReadingTimer', { bookId: payload.bookId });
        }
      } else if (payload.action === 'OPEN_BOOK' && payload.bookId) {
        const exists = books.some((b) => b.localId === payload.bookId);
        if (exists) {
          navigationRef.navigate('BookDetail', { bookId: payload.bookId });
        }
      } else if (payload.action === 'OPEN_GOALS') {
        navigationRef.navigate('MainTabs', { screen: 'Goals' });
      } else if (payload.action === 'OPEN_LIBRARY') {
        navigationRef.navigate('MainTabs', { screen: 'My Books' });
      }
    },
    [books]
  );

  useEffect(() => {
    if (!isReady || (profile && !profile.onboardingCompleted)) return;
    consumeInitialWidgetLaunchAction().then((action) => {
      if (action) dispatchLaunchAction(action);
    });
    return subscribeToWidgetLaunchActions((action) => {
      dispatchLaunchAction(action);
    });
  }, [isReady, profile, dispatchLaunchAction]);

  if (!isReady) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (profile && !profile.onboardingCompleted) {
    return <OnboardingScreen onDone={() => {}} />;
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        if (pendingRef.current) {
          const next = pendingRef.current;
          pendingRef.current = null;
          dispatchLaunchAction(next);
        }
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="BookDetail" component={BookDetailScreen} />
        <Stack.Screen
          name="ReadingTimer"
          component={ReadingTimerScreen}
          options={{
            presentation: 'fullScreenModal',
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Goodreads" component={GoodreadsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  floatingWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  floatingPill: {
    flexDirection: 'row',
    width: '100%',
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: Platform.OS === 'android' ? 10 : 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  tabLabel: {
    fontSize: 9.5,
    letterSpacing: 0.4,
  },
});
