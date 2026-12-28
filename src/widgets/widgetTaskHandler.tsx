import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { DailyAyahWidget, DailyGoalsWidget, HourlyAyahWidget, LockAyahWidget, NextPrayerWidget, PrayerTimesWidget } from './RafiqWidgets';
import { buildWidgetModel, type WidgetModel } from './widgetData';

export const WIDGET_NAMES = ['PrayerTimes', 'NextPrayer', 'DailyAyah', 'DailyGoals', 'HourlyAyah', 'LockAyah'] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];

/** `size` is the placed widget's size in dp (it decides which verse the Ayah card can show whole). */
export function renderWidgetByName(name: string, m: WidgetModel, size?: { width: number; height: number }) {
  switch (name) {
    case 'NextPrayer':
      return <NextPrayerWidget m={m} />;
    case 'DailyAyah':
      return <DailyAyahWidget m={m} />;
    case 'DailyGoals':
      return <DailyGoalsWidget m={m} />;
    case 'HourlyAyah':
      return <HourlyAyahWidget m={m} />;
    case 'LockAyah':
      return <LockAyahWidget m={m} width={size?.width || undefined} height={size?.height || undefined} />;
    case 'PrayerTimes':
    default:
      return <PrayerTimesWidget m={m} />;
  }
}

/** Headless entry point invoked by Android for widget add/update/resize/click events. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
    case 'WIDGET_CLICK': {
      const m = buildWidgetModel();
      props.renderWidget(renderWidgetByName(props.widgetInfo.widgetName, m, props.widgetInfo));
      break;
    }
    case 'WIDGET_DELETED':
    default:
      break;
  }
}
