/**
 * App entry. Registers the Android home-screen widget task handler (headless JS) before handing
 * control to Expo Router. On iOS/web the widget module is a no-op.
 */
import { Platform } from 'react-native';
import 'expo-router/entry';
import './src/services/backgroundTasks';

if (Platform.OS === 'android') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { widgetTaskHandler } = require('./src/widgets/widgetTaskHandler');
  registerWidgetTaskHandler(widgetTaskHandler);
  // Setup screen shown when the Ayah card widget is added (translation, how often it changes, height).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { registerWidgetConfigurationScreen } = require('react-native-android-widget');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { LockCardSetup } = require('./src/widgets/LockCardSetup');
  registerWidgetConfigurationScreen(LockCardSetup);
}
