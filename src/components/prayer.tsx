import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { PRAYERS, type PrayerDay, type PrayerName } from '@/core/prayer';
import type { DateKey } from '@/core/time';
import type { DayLog, PrayerStatus } from '@/data/repositories/prayerRepository';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { useSettings } from '@/stores/settingsStore';
import { markPrayer } from '@/viewmodels/actions';
import { PRAYER_ICONS, STATUS_META } from './islamic';
import { haptic, Icon, ListItem, Sheet, Text } from './ui';

const STATUSES: PrayerStatus[] = ['jamaah', 'ontime', 'late', 'qada', 'missed'];
/** Sisters also get "excused" (a period day): neither prayed nor missed. */
const SISTER_STATUSES: PrayerStatus[] = [...STATUSES, 'excused'];

export function PrayerStatusSheet({ visible, onClose, prayer, date, today, current }: { visible: boolean; onClose: () => void; prayer: PrayerName | null; date: DateKey; today: DateKey; current?: PrayerStatus }) {
  const { t } = useT();
  const { colors } = useTheme();
  const sister = useSettings((s) => s.profile.gender === 'female');
  if (!prayer) return null;
  return (
    <Sheet visible={visible} onClose={onClose} title={t('tracker.markTitle', { prayer: t(`prayers.${prayer}`) })}>
      {(sister ? SISTER_STATUSES : STATUSES).map((s) => (
        <ListItem
          key={s}
          title={t(`tracker.status.${s}`)}
          subtitle={t(`tracker.statusHint.${s}`)}
          icon={STATUS_META[s].icon}
          iconBg={current === s ? colors.secondaryContainer : colors.surfaceContainer}
          iconColor={current === s ? 'onSecondaryContainer' : 'onSurfaceVariant'}
          trailing={current === s ? <Icon name="check" color="primary" /> : null}
          onPress={() => {
            haptic('success');
            void markPrayer(date, prayer, s, today);
            onClose();
          }}
        />
      ))}
      {current ? (
        <ListItem
          title={t('tracker.clear')}
          icon="eraser"
          iconBg={colors.surfaceContainer}
          iconColor="onSurfaceVariant"
          onPress={() => {
            void markPrayer(date, prayer, null, today);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

/** Five tappable prayer chips. Tap = prayed on time (or clear), long-press = choose status. */
export function PrayerTracker({ day, log, date, today, now, onHero }: { day: PrayerDay; log: DayLog; date: DateKey; today: DateKey; now: Date; onHero?: boolean }) {
  const { t } = useT();
  const { colors } = useTheme();
  const [sheet, setSheet] = useState<PrayerName | null>(null);
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {PRAYERS.map((p) => {
          const status = log[p];
          const started = day[p].getTime() <= now.getTime() || date < today;
          const prayed = !!status && status !== 'missed';
          const bg = onHero
            ? prayed
              ? colors.goldSoft
              : 'rgba(255,255,255,0.12)'
            : prayed
              ? colors.primaryContainer
              : status === 'missed'
                ? colors.errorContainer
                : colors.surfaceContainer;
          const fg = onHero ? (prayed ? '#2C1D00' : '#FFFFFF') : prayed ? colors.onPrimaryContainer : status === 'missed' ? colors.error : colors.onSurfaceVariant;
          const label = p === 'dhuhr' && day.isFriday ? t('prayers.jumuah') : t(`prayers.${p}`);
          return (
            <Pressable
              key={p}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: prayed, disabled: !started }}
              accessibilityLabel={`${label}: ${status ? t(`tracker.status.${status}`) : t('tracker.notMarked')}`}
              accessibilityHint={t('tracker.hint')}
              disabled={!started}
              onPress={() => {
                haptic(prayed ? 'light' : 'success');
                void markPrayer(date, p, prayed ? null : 'ontime', today);
              }}
              onLongPress={() => setSheet(p)}
              delayLongPress={350}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md, backgroundColor: bg, opacity: started ? 1 : 0.55, gap: 2 }}
            >
              <Icon name={status ? STATUS_META[status].icon : PRAYER_ICONS[p]} size={19} color={fg} />
              <Text variant="caption" weight="semibold" color={fg} align="center" numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <PrayerStatusSheet visible={!!sheet} onClose={() => setSheet(null)} prayer={sheet} date={date} today={today} current={sheet ? log[sheet] : undefined} />
    </>
  );
}

export function TimingDetail({ icon, label, value }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <Icon name={icon} size={15} color="rgba(255,255,255,0.8)" />
      <Text variant="caption" color="onHeroMuted">
        {label}
      </Text>
      <Text variant="caption" weight="bold" color="onHero">
        {value}
      </Text>
    </View>
  );
}
