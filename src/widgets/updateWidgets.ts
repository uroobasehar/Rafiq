import { Platform } from 'react-native';
import { buildWidgetModel } from './widgetData';

/** Re-renders every placed home-screen widget (Android only; no-op elsewhere). */
export async function updateAllWidgets() {
  if (Platform.OS !== 'android') return;
  try {
    const { requestWidgetUpdate } = await import('react-native-android-widget');
    const { renderWidgetByName, WIDGET_NAMES } = await import('./widgetTaskHandler');
    const m = buildWidgetModel();
    await Promise.all(
      WIDGET_NAMES.map((name) =>
        requestWidgetUpdate({ widgetName: name, renderWidget: (info) => renderWidgetByName(name, m, info), widgetNotFound: () => undefined }).catch(() => undefined),
      ),
    );
  } catch {
    // widgets are optional
  }
}
