import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary as AppErrorBoundary } from '@/components/ErrorBoundary';
import { Toaster } from '@/components/Toaster';
import { ensureDefaultGoals } from '@/data/repositories/plannerRepository';
import { getQuranDb } from '@/data/db/database';
import { deviceLanguage, setLanguage } from '@/i18n';
import { registerBackgroundRefresh } from '@/services/backgroundTasks';
import { clearHourlyAyah, clearLockWallpaper, refreshHourlyAyah, refreshLockWallpaper } from '@/services/hourlyAyah';
import { clearLockPrayers, refreshLockPrayers } from '@/services/lockPrayers';
import { initAccount } from '@/services/account';
import { syncCycle } from '@/services/cycle';
import {
  configureForegroundPresentation,
  handleNotificationResponse,
  rescheduleAll,
  setupNotificationCategories,
  setupNotificationChannels,
} from '@/services/notifications';
import { refreshWidgetSnapshot } from '@/services/snapshot';
import { useSettings } from '@/stores/settingsStore';
import { FONT_MAP } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureForegroundPresentation();

export { ErrorBoundary } from 'expo-router';

// Notification responses only exist on Android/iOS (the web preview has no notification centre).
const useLastNotificationResponse: () => Notifications.NotificationResponse | null | undefined =
  Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

function AppShell() {
  const theme = useTheme();
  const onboarded = useSettings((s) => s.onboarded);
  const hydrated = useSettings((s) => s.hydrated);
  const language = useSettings((s) => s.language);
  const notifications = useSettings((s) => s.notifications);
  const location = useSettings((s) => s.location);
  const prayer = useSettings((s) => s.prayer);
  const [dbReady, setDbReady] = useState(false);
  const lastResponse = useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    setLanguage(language);
  }, [language]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => undefined);
  }, [theme.colors.background]);

  // Open the bundled databases and seed defaults once.
  useEffect(() => {
    if (!hydrated) return;
    (async () => {
      try {
        await getQuranDb();
        await ensureDefaultGoals();
      } finally {
        setDbReady(true);
      }
    })();
  }, [hydrated]);

  // First launch: pick the UI language from the device (onboarding is entered via the tabs layout).
  useEffect(() => {
    if (!hydrated || !dbReady) return;
    void SplashScreen.hideAsync().catch(() => undefined);
    if (!onboarded && !useSettings.getState().location) useSettings.getState().set({ language: deviceLanguage() });
  }, [hydrated, dbReady, onboarded]);

  // Keep notification plans and widgets in sync with settings.
  useEffect(() => {
    if (!hydrated || !onboarded) return;
    const id = setTimeout(() => {
      void (async () => {
        await setupNotificationChannels();
        await setupNotificationCategories();
        await rescheduleAll('settings');
        await refreshWidgetSnapshot();
        if (notifications.hourlyAyah) await refreshHourlyAyah();
        else await clearHourlyAyah();
        if (notifications.lockPrayers) await refreshLockPrayers();
        else await clearLockPrayers();
        if (notifications.lockWallpaper) await refreshLockWallpaper();
        else await clearLockWallpaper();
      })().catch(() => undefined);
    }, 600);
    return () => clearTimeout(id);
  }, [hydrated, onboarded, notifications, location, prayer, language]);

  // The lock-screen Ayah card and verse wallpaper follow the card translation chosen on the Widgets page.
  const lockCardLang = useSettings((st) => st.lockCardLang);
  const homeTranslation = useSettings((st) => st.homeTranslation);
  const lockCardEvery = useSettings((st) => st.lockCardEvery);
  const lockCardHeight = useSettings((st) => st.lockCardHeight);
  const lockTrReady = useRef(false);
  useEffect(() => {
    if (!hydrated || !onboarded) return;
    if (!lockTrReady.current) {
      lockTrReady.current = true;
      return;
    }
    const id = setTimeout(() => {
      void import('@/widgets/updateWidgets').then((w) => w.updateAllWidgets()).catch(() => undefined);
      if (notifications.lockWallpaper) void refreshLockWallpaper().catch(() => undefined);
    }, 600);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, onboarded, lockCardLang, homeTranslation, lockCardEvery, lockCardHeight]);

  // Signed-in session (when the build has Google sign-in) and a sister's excused days, once per launch.
  useEffect(() => {
    if (!hydrated || !onboarded || !dbReady) return;
    void initAccount();
    void syncCycle().catch(() => undefined);
  }, [hydrated, onboarded, dbReady]);

  useEffect(() => {
    if (!hydrated || !onboarded) return;
    void registerBackgroundRefresh(notifications.hourlyAyah || notifications.lockPrayers || notifications.lockWallpaper);
  }, [hydrated, onboarded, notifications.hourlyAyah, notifications.lockPrayers, notifications.lockWallpaper]);

  useEffect(() => {
    if (!hydrated || !onboarded) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void syncCycle().catch(() => undefined);
        void rescheduleAll('resume').catch(() => undefined);
        void refreshWidgetSnapshot().catch(() => undefined);
        void refreshHourlyAyah().catch(() => undefined);
      }
    });
    return () => sub.remove();
  }, [hydrated, onboarded]);

  // Notification taps (including the one that launched the app).
  useEffect(() => {
    if (!dbReady || !lastResponse) return;
    const id = lastResponse.notification.request.identifier + lastResponse.actionIdentifier;
    if (handled.current === id) return;
    handled.current = id;
    void handleNotificationResponse(lastResponse);
  }, [lastResponse, dbReady]);

  // Play the full Azan in-app when a prayer alert arrives while the app is open.
  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((n) => {
      const data = n.request.content.data as Record<string, unknown> | undefined;
      if (data?.type === 'prayer' && data.mode === 'azan' && AppState.currentState === 'active') {
        router.push({ pathname: '/azan', params: { prayer: String(data.prayer), auto: '1' } });
      }
    });
    return () => sub.remove();
  }, []);

  if (!hydrated || !dbReady) return <View style={{ flex: 1, backgroundColor: theme.colors.heroStart }} />;

  return (
    <View style={{ flex: 1, direction: theme.isRTL ? 'rtl' : 'ltr', backgroundColor: theme.colors.background }}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: Platform.OS === 'android' ? 'fade_from_bottom' : 'default',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="azan" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
      </Stack>
      <Toaster />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_MAP);
  if (!fontsLoaded && !fontError) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppErrorBoundary>
            <AppShell />
          </AppErrorBoundary>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
