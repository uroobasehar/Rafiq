import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon, Text, type IconName } from './ui';

interface ToastState {
  message: string | null;
  icon: IconName;
  id: number;
  show: (message: string, icon?: IconName) => void;
  hide: () => void;
}

export const useToast = create<ToastState>((set) => ({
  message: null,
  icon: 'check-circle',
  id: 0,
  show: (message, icon = 'check-circle') => set((s) => ({ message, icon, id: s.id + 1 })),
  hide: () => set({ message: null }),
}));

export const toast = (message: string, icon?: IconName) => useToast.getState().show(message, icon);

export function Toaster() {
  const { message, icon, id, hide } = useToast();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(hide, 2600);
    return () => clearTimeout(t);
  }, [message, id, hide]);
  if (!message) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 104, alignItems: 'center' }}>
      <Animated.View
        key={id}
        entering={FadeInDown.springify().damping(16)}
        exiting={FadeOutDown}
        accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.onSurface, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999, maxWidth: '88%' }}
      >
        <Icon name={icon} size={18} color={colors.gold} />
        <Text variant="label" color={colors.surface} numberOfLines={2}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}
