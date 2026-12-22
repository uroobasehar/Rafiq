import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { DailyAyahWidget, DailyGoalsWidget, HourlyAyahWidget, NextPrayerWidget, PrayerTimesWidget } from './RafiqWidgets';
import { buildWidgetModel, type WidgetModel } from './widgetData';

export const WIDGET_NAMES = ['PrayerTimes', 'NextPrayer', 'DailyAyah', 'DailyGoals', 'HourlyAyah'] as const;
export type WidgetName = (typeof WIDGET_NAMES)[number];

export function renderWidgetByName(name: string, m: WidgetModel) {
  switch (name) {
    case 'NextPrayer':
      return <NextPrayerWidget m={m} />;
    case 'DailyAyah':
      return <DailyAyahWidget m={m} />;
    case 'DailyGoals':
      return <DailyGoalsWidget m={m} />;
    case 'HourlyAyah':
      return <HourlyAyahWidget m={m} />;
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
      props.renderWidget(renderWidgetByName(props.widgetInfo.widgetName, m));
      break;
    }
    case 'WIDGET_DELETED':
    default:
      break;
  }
}
