import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { haptic, Icon, Text, type IconName } from '@/components/ui';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';

const TABS: { name: string; icon: IconName; iconActive: IconName; label: 'tabs.home' | 'tabs.prayer' | 'tabs.quran' | 'tabs.hifz' | 'tabs.progress' | 'tabs.more' }[] = [
  { name: 'index', icon: 'home-variant-outline', iconActive: 'home-variant', label: 'tabs.home' },
  { name: 'prayer', icon: 'mosque-outline', iconActive: 'mosque', label: 'tabs.prayer' },
  { name: 'quran', icon: 'book-open-page-variant-outline', iconActive: 'book-open-page-variant', label: 'tabs.quran' },
  { name: 'hifz', icon: 'head-heart-outline', iconActive: 'head-heart', label: 'tabs.hifz' },
  { name: 'progress', icon: 'chart-donut', iconActive: 'chart-donut-variant', label: 'tabs.progress' },
  { name: 'more', icon: 'view-grid-outline', iconActive: 'view-grid', label: 'tabs.more' },
];

function TabItem({ active, icon, iconActive, label, onPress }: { active: boolean; icon: IconName; iconActive: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const pill = useAnimatedStyle(() => ({
    transform: [{ scaleX: withSpring(active ? 1 : 0.4, { damping: 15 }) }],
    opacity: withSpring(active ? 1 : 0),
  }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={() => {
        haptic('select');
        onPress();
      }}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, gap: 3 }}
    >
      <View style={{ width: 52, height: 30, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', width: 52, height: 30, borderRadius: 15, backgroundColor: colors.secondaryContainer }, pill]} />
        <Icon name={active ? iconActive : icon} size={22} color={active ? 'onSecondaryContainer' : 'onSurfaceVariant'} />
      </View>
      <Text variant="caption" weight={active ? 'bold' : 'medium'} color={active ? 'onSurface' : 'onSurfaceVariant'} align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ alignSelf: 'stretch' }}>
        {label}
      </Text>
    </Pressable>
  );
}

function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, dark } = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: Math.max(insets.bottom, 10),
        flexDirection: 'row',
        backgroundColor: dark ? colors.surfaceContainerHigh : colors.surface,
        borderRadius: 28,
        paddingHorizontal: 6,
        paddingVertical: 4,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        shadowColor: colors.shadow,
        shadowOpacity: Platform.OS === 'ios' ? 0.12 : 0.3,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 6 },
        elevation: 10,
      }}
    >
      {state.routes.map((route, index) => {
        const tab = TABS.find((x) => x.name === route.name);
        if (!tab) return null;
        const active = state.index === index;
        return (
          <TabItem
            key={route.key}
            active={active}
            icon={tab.icon}
            iconActive={tab.iconActive}
            label={t(tab.label)}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!active && !e.defaultPrevented) navigateToTab(route.key);
            }}
          />
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const onboarded = useSettings((s) => s.onboarded);
  const { colors } = useTheme();
  if (!onboarded) return <Redirect href="/onboarding" />;
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} />
      ))}
    </Tabs>
  );
}
