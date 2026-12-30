import fs from 'node:fs';
import path from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Build-time configuration.
 *
 * Environment variables (all optional):
 *  - EXPO_PUBLIC_ADS_ENABLED=true        turn on the optional, consent-gated AdMob banner
 *  - ADMOB_ANDROID_APP_ID / ADMOB_IOS_APP_ID   your AdMob app ids (Google's test ids are used otherwise)
 *  - EXPO_PUBLIC_ADMOB_BANNER_ANDROID / EXPO_PUBLIC_ADMOB_BANNER_IOS   banner unit ids
 *  - APP_VARIANT=development             installs side-by-side with the store build
 *
 * Muezzin voices: drop licensed recordings (lowercase names, a-z 0-9 _, .mp3/.wav/.ogg) into
 * assets/sounds/adhan/ — each becomes a selectable Azan voice and an Android notification channel.
 */
const IS_DEV = process.env.APP_VARIANT === 'development';
const ADS_ENABLED = process.env.EXPO_PUBLIC_ADS_ENABLED === 'true';
const ADMOB_ANDROID_APP_ID = process.env.ADMOB_ANDROID_APP_ID ?? 'ca-app-pub-3940256099942544~3347511713';
const ADMOB_IOS_APP_ID = process.env.ADMOB_IOS_APP_ID ?? 'ca-app-pub-3940256099942544~1458002511';

/**
 * Google sign-in and cloud backup: put the google-services.json of your Firebase project (Android app
 * app.rafeeq.companion, Google sign-in enabled, SHA-1 of the signing key added) in the project root, or pass its
 * contents in GOOGLE_SERVICES_JSON (CI secret). Only the public client values are read; without the file the app
 * builds and runs without sign-in. See docs/GOOGLE_SIGN_IN.md.
 */
function firebaseConfig(pkg: string) {
  try {
    const file = path.join(__dirname, 'google-services.json');
    const raw = process.env.GOOGLE_SERVICES_JSON || (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
    if (!raw) return null;
    const g = JSON.parse(raw);
    const client = (g.client ?? []).find((c: { client_info?: { android_client_info?: { package_name?: string } } }) => c.client_info?.android_client_info?.package_name === pkg) ?? g.client?.[0];
    if (!client) return null;
    type OAuth = { client_id: string; client_type: number };
    const oauth: OAuth[] = [...(client.oauth_client ?? []), ...(client.services?.appinvite_service?.other_platform_oauth_client ?? [])];
    const web = oauth.find((o) => o.client_type === 3);
    const projectId = g.project_info?.project_id;
    const apiKey = client.api_key?.[0]?.current_key;
    if (!projectId || !apiKey || !web) return null;
    return {
      apiKey,
      projectId,
      appId: client.client_info?.mobilesdk_app_id,
      authDomain: `${projectId}.firebaseapp.com`,
      storageBucket: g.project_info?.storage_bucket,
      messagingSenderId: g.project_info?.project_number,
      webClientId: web.client_id,
    };
  } catch {
    return null;
  }
}

const SOUND_DIR = path.join(__dirname, 'assets', 'sounds');
const BUILTIN_SOUNDS = ['adhan_emerald.wav', 'adhan_soft_bells.wav', 'adhan_dawn.wav', 'adhan_crystal.wav', 'reminder_chime.wav'];

function customAdhanVoices(): string[] {
  const dir = path.join(SOUND_DIR, 'adhan');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /^[a-z0-9_]+\.(mp3|wav|ogg)$/.test(f))
    .sort();
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const voices = customAdhanVoices();
  return {
    ...config,
    name: IS_DEV ? 'Rafeeq (Dev)' : 'Rafeeq',
    slug: 'rafeeq-muslim-companion',
    description: 'Rafeeq — Muslim Daily Companion: prayer times, Azan, Quran, Qibla, adhkar, planner and more.',
    scheme: 'rafeeq',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    userInterfaceStyle: 'automatic',
    primaryColor: '#5E3A91',
    backgroundColor: '#F8F5F0',
    ios: {
      bundleIdentifier: IS_DEV ? 'app.rafeeq.companion.dev' : 'app.rafeeq.companion',
      buildNumber: '1',
      supportsTablet: true,
      config: { usesNonExemptEncryption: false },
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          'Rafeeq uses your location only on this device to calculate accurate prayer times and the Qibla direction.',
        UIBackgroundModes: ['audio', 'fetch', 'processing'],
        CFBundleAllowMixedLocalizations: true,
      },
    },
    android: {
      package: IS_DEV ? 'app.rafeeq.companion.dev' : 'app.rafeeq.companion',
      // CI can bump this per upload: ANDROID_VERSION_CODE=42 npm run aab:release
      versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1),
      adaptiveIcon: {
        foregroundImage: './assets/images/adaptive-icon.png',
        backgroundImage: './assets/images/adaptive-background.png',
        monochromeImage: './assets/images/adaptive-monochrome.png',
        backgroundColor: '#3A1F66',
      },
      permissions: [
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.POST_NOTIFICATIONS',
        'android.permission.SCHEDULE_EXACT_ALARM',
        'android.permission.RECEIVE_BOOT_COMPLETED',
        'android.permission.VIBRATE',
        'android.permission.WAKE_LOCK',
        'android.permission.FOREGROUND_SERVICE',
        'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
        'android.permission.RECORD_AUDIO',
        'android.permission.SET_WALLPAPER',
      ],
      blockedPermissions: [
        'android.permission.ACCESS_BACKGROUND_LOCATION',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
      ],
      softwareKeyboardLayoutMode: 'pan',
    },
    web: { favicon: './assets/images/favicon.png', bundler: 'metro', output: 'single' },
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          image: './assets/images/splash-icon.png',
          imageWidth: 168,
          resizeMode: 'contain',
          backgroundColor: '#46287A',
          dark: { image: './assets/images/splash-icon.png', backgroundColor: '#1A0F33' },
        },
      ],
      [
        'expo-notifications',
        {
          icon: './assets/images/notification-icon.png',
          color: '#5E3A91',
          defaultChannel: 'general',
          sounds: [
            ...BUILTIN_SOUNDS.map((f) => `./assets/sounds/${f}`),
            ...voices.map((f) => `./assets/sounds/adhan/${f}`),
          ],
          enableRemoteNotifications: false,
        },
      ],
      // The microphone is used only by the hifz checker (speech recognition), never for recording.
      ['expo-audio', { microphonePermission: 'Allow Rafeeq to hear your recitation so it can check your memorisation.', recordAudioAndroid: true, enableBackgroundPlayback: true }],
      [
        'expo-location',
        {
          locationWhenInUsePermission:
            'Rafeeq uses your location only on this device to calculate accurate prayer times and the Qibla direction.',
          isAndroidBackgroundLocationEnabled: false,
          isIosBackgroundLocationEnabled: false,
        },
      ],
      ['expo-sqlite', { enableFTS: true }],
      'expo-localization',
      // Embedded for the native lock-screen verse picture (the app itself loads its fonts at runtime).
      ['expo-font', { fonts: ['./assets/fonts/UthmanicHafs.otf', './node_modules/@expo-google-fonts/noto-nastaliq-urdu/400Regular/NotoNastaliqUrdu_400Regular.ttf'] }],
      'expo-background-task',
      'expo-sharing',
      'expo-image',
      [
        'expo-speech-recognition',
        {
          microphonePermission: 'Allow Rafeeq to hear your recitation so it can check your memorisation.',
          speechRecognitionPermission: 'Allow Rafeeq to turn your recitation into text to compare it with the Quran.',
          androidSpeechServicePackages: ['com.google.android.googlequicksearchbox', 'com.google.android.as', 'com.google.android.tts'],
        },
      ],
      './plugins/withReleaseSigning',
      './plugins/withGradleMemory',
      './plugins/withAbiSplits',
      [
        'expo-build-properties',
        {
          android: {
            minSdkVersion: 26,
            enableProguardInReleaseBuilds: true,
            // Resource shrinking stays off: Azan sounds and bundled images are looked up by name at runtime.
            enableShrinkResourcesInReleaseBuilds: false,
          },
          ios: { deploymentTarget: '16.4' },
        },
      ],
      [
        'react-native-android-widget',
        {
          // The Quran and Urdu fonts are also embedded by expo-font (same file names); listed here so the Ayah card
          // widget finds them even if that changes.
          fonts: [
            './assets/fonts/NotoNaskhArabic.ttf',
            './assets/fonts/PlusJakartaSans.ttf',
            './assets/fonts/PlusJakartaSansBold.ttf',
            './assets/fonts/UthmanicHafs.otf',
            './node_modules/@expo-google-fonts/noto-nastaliq-urdu/400Regular/NotoNastaliqUrdu_400Regular.ttf',
          ],
          widgets: [
            {
              name: 'PrayerTimes',
              label: 'Prayer times',
              description: 'Today’s five prayers with the next one highlighted',
              minWidth: '250dp',
              minHeight: '110dp',
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              previewImage: './assets/images/widget-prayer.png',
              updatePeriodMillis: 1800000,
            },
            {
              name: 'NextPrayer',
              label: 'Next prayer',
              description: 'Next prayer and time remaining',
              minWidth: '110dp',
              minHeight: '110dp',
              targetCellWidth: 2,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              previewImage: './assets/images/widget-next.png',
              updatePeriodMillis: 1800000,
              widgetCategory: 'home_screen|keyguard',
            },
            {
              name: 'DailyAyah',
              label: 'Ayah of the day',
              description: 'A daily verse with translation',
              minWidth: '250dp',
              minHeight: '110dp',
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              previewImage: './assets/images/widget-ayah.png',
              updatePeriodMillis: 3600000,
            },
            {
              name: 'DailyGoals',
              label: 'Daily goals',
              description: 'Today’s prayers and goals progress',
              minWidth: '250dp',
              minHeight: '110dp',
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              previewImage: './assets/images/widget-goals.png',
              updatePeriodMillis: 1800000,
            },
            {
              // Also offered on the lock screen where Android allows third-party widgets there (Android 16 QPR2+).
              name: 'HourlyAyah',
              label: 'Hourly Ayah',
              description: 'A new verse with its translation every hour — on the home or lock screen',
              minWidth: '250dp',
              minHeight: '110dp',
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              previewImage: './assets/images/widget-ayah.png',
              updatePeriodMillis: 1800000,
              widgetCategory: 'home_screen|keyguard',
            },
            {
              // For the lock screen (Samsung: Good Lock → LockStar; Android 16+: lock-screen widgets) and home screen.
              name: 'LockAyah',
              label: 'Ayah card',
              description: 'A whole verse with its translation, readable on the lock screen without unlocking',
              minWidth: '250dp',
              minHeight: '110dp',
              targetCellWidth: 4,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
              previewImage: './assets/images/widget-lock-ayah.png',
              updatePeriodMillis: 1800000,
              widgetCategory: 'home_screen|keyguard',
              // Opens the setup screen (translation, every hour or day, height) when added; later from the widget's settings.
              widgetFeatures: 'reconfigurable',
            },
          ],
        },
      ],
      // The AdMob SDK is only compiled in when ads are enabled (see also react-native.config.js),
      // so the default build contains no advertising code at all.
      ...(ADS_ENABLED
        ? ([
            [
              'react-native-google-mobile-ads',
              {
                androidAppId: ADMOB_ANDROID_APP_ID,
                iosAppId: ADMOB_IOS_APP_ID,
                delayAppMeasurementInit: true,
                optimizeInitialization: true,
              },
            ],
          ] as [string, Record<string, unknown>][])
        : []),
    ],
    experiments: { typedRoutes: false },
    extra: {
      firebase: firebaseConfig(IS_DEV ? 'app.rafeeq.companion.dev' : 'app.rafeeq.companion'),
      adsEnabled: ADS_ENABLED,
      customAdhanVoices: voices,
    },
  };
};
