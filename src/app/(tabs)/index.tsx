import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ayahShareText, ArabicText, PRAYER_ICONS, QuranText, shareText, TranslationText } from '@/components/islamic';
import { PrayerTracker, TimingDetail } from '@/components/prayer';
import { Screen } from '@/components/Screen';
import { Badge, Card, HeroCard, Icon, IconButton, ProgressBar, ProgressRing, Row, SectionHeader, Text, type IconName } from '@/components/ui';
import { clockParts, formatGregorian, keyToUtcNoon, localizeDigits } from '@/core/time';
import { intlLocale, useT } from '@/i18n';
import { effectiveTranslation, useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { addGoalProgress } from '@/viewmodels/actions';
import { useDashboard } from '@/viewmodels/useDashboard';

function QuickAction({ icon, label, onPress, tint }: { icon: IconName; label: string; onPress: () => void; tint: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: tint + '33', borderless: false }}
      style={{ width: '23%', alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: radius.md }}
    >
      <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: tint + '1F', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: tint + '33' }}>
        <Icon name={icon} size={25} color={tint} />
      </View>
      <Text variant="caption" weight="semibold" align="center" numberOfLines={2} color={colors.onSurface}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const vm = useDashboard();
  const { t, lang } = useT();
  const { colors } = useTheme();
  const translation = effectiveTranslation(useSettings((s) => s.translation), lang);
  const lastRead = useSettings((s) => s.lastRead);
  const nextLabel = vm.next.name === 'dhuhr' && vm.today.isFriday ? t('prayers.jumuah') : t(`prayers.${vm.next.name}`);
  const c = clockParts(vm.remainingMs);
  const greeting = vm.now < vm.today.dhuhr ? t('home.greetingMorning') : vm.now < vm.today.maghrib ? t('home.greetingDay') : t('home.greetingEvening');

  return (
    <Screen
      tab
      title={t('home.salam')}
      subtitle={greeting}
      actions={
        <>
          <IconButton icon="map-marker-outline" label={t('settings.location')} onPress={() => router.push('/settings/location')} />
          <IconButton icon="cog-outline" label={t('settings.title')} onPress={() => router.push('/settings')} />
        </>
      }
    >
      {/* ── Next prayer hero */}
      <Animated.View entering={FadeInDown.duration(450)}>
        <HeroCard>
          <Row justify="space-between" align="flex-start">
            <View style={{ flex: 1, gap: 2 }}>
              <Pressable onPress={() => router.push('/settings/location')} accessibilityRole="button" accessibilityLabel={t('settings.location')}>
                <Row gap={4}>
                  <Icon name="map-marker" size={15} color={colors.goldSoft} />
                  <Text variant="label" color="onHeroMuted" numberOfLines={1}>
                    {vm.isLocationSet ? vm.location.city : t('home.setLocation')}
                  </Text>
                </Row>
              </Pressable>
              <Text variant="overline" color={colors.goldSoft} style={{ marginTop: spacing.md }}>
                {t('home.nextPrayer')}
              </Text>
              <Row gap={8}>
                <Icon name={PRAYER_ICONS[vm.next.name]} size={30} color="#FFFFFF" />
                <Text variant="display" color="onHero" numberOfLines={1}>
                  {nextLabel}
                </Text>
              </Row>
              <Text variant="subtitle" color="onHeroMuted">
                {vm.formatTime(vm.next.time)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text variant="caption" color="onHeroMuted">
                {t('home.remaining')}
              </Text>
              <Text variant="headline" weight="heavy" color="onHero" script="latin" tabular accessibilityLabel={t('home.remainingA11y', { h: c.h, m: c.m })}>
                {localizeDigits(`${c.h}:${c.m}:${c.s}`, lang)}
              </Text>
            </View>
          </Row>
          <View style={{ marginTop: spacing.lg }}>
            <ProgressBar progress={vm.next.progress} color={colors.goldSoft} track="rgba(255,255,255,0.18)" height={6} />
          </View>
          <Row justify="space-between" style={{ marginTop: spacing.md }} wrap>
            <TimingDetail icon="weather-sunset-up" label={t('prayers.sunrise')} value={vm.formatTime(vm.today.sunrise)} />
            <TimingDetail icon="moon-waning-crescent" label={t('prayer.lastThird')} value={vm.formatTime(vm.today.lastThird)} />
          </Row>
          <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.14)', marginVertical: spacing.md }} />
          <Row justify="space-between" style={{ marginBottom: spacing.md }}>
            <Text variant="label" color={colors.goldSoft}>
              {vm.hijriText}
            </Text>
            <Text variant="caption" color="onHeroMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {vm.gregorianText}
            </Text>
          </Row>
          <PrayerTracker day={vm.today} log={vm.log} date={vm.todayKey} today={vm.todayKey} now={vm.now} onHero />
          <Text variant="caption" color="onHeroMuted" align="center" style={{ marginTop: 8 }}>
            {t('tracker.hint')}
          </Text>
        </HeroCard>
      </Animated.View>

      {!vm.isLocationSet ? (
        <Card variant="gold" onPress={() => router.push('/settings/location')}>
          <Row gap={12}>
            <Icon name="crosshairs-gps" color="onSecondaryContainer" />
            <Text variant="body" color="onSecondaryContainer" style={{ flex: 1 }}>
              {t('home.locationBanner')}
            </Text>
          </Row>
        </Card>
      ) : null}

      {/* ── Quick actions */}
      <Card padding={spacing.sm}>
        <Row wrap justify="space-between" gap={0}>
          <QuickAction icon="compass-outline" label={t('features.qibla')} tint={colors.primary} onPress={() => router.push('/qibla')} />
          <QuickAction icon="counter" label={t('features.tasbeeh')} tint={colors.secondary} onPress={() => router.push('/tasbeeh')} />
          <QuickAction
            icon={vm.isEvening ? 'weather-sunset-down' : 'weather-sunset-up'}
            label={vm.isEvening ? t('adhkar.evening') : t('adhkar.morning')}
            tint={colors.tertiary}
            onPress={() => router.push(`/adhkar/${vm.isEvening ? 'evening' : 'morning'}`)}
          />
          <QuickAction icon="hands-pray" label={t('features.duas')} tint={colors.success} onPress={() => router.push('/duas')} />
        </Row>
      </Card>

      {/* ── Ramadan */}
      {vm.ramadan.inRamadan || vm.ramadan.daysUntil <= 60 ? (
        <Card variant="tonal" onPress={() => router.push('/ramadan')}>
          <Row gap={14}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="moon-waxing-crescent" size={26} color={colors.onPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="subtitle" color="onPrimaryContainer">
                {vm.ramadan.inRamadan ? t('ramadan.dayOf', { day: vm.ramadan.day, total: vm.ramadan.length }) : t('ramadan.countdown', { count: vm.ramadan.daysUntil })}
              </Text>
              <Text variant="bodySmall" color="onPrimaryContainer">
                {vm.ramadan.inRamadan
                  ? t('ramadan.todayTimes', { sehri: vm.formatTime(vm.today.fajr), iftar: vm.formatTime(vm.today.maghrib) })
                  : t('ramadan.expected', { date: formatGregorian(keyToUtcNoon(vm.ramadan.startKey), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' }) })}
              </Text>
            </View>
            <Icon name="chevron-right" color="onPrimaryContainer" />
          </Row>
        </Card>
      ) : null}

      {/* ── Daily progress */}
      <SectionHeader title={t('home.todayProgress')} action={t('common.seeAll')} onAction={() => router.push('/progress')} />
      <Card>
        <Row gap={spacing.lg}>
          <ProgressRing progress={vm.goalsProgress} size={78} stroke={8} color={colors.gold}>
            <Text variant="subtitle" weight="heavy" script="latin">
              {`${Math.round(vm.goalsProgress * 100)}%`}
            </Text>
          </ProgressRing>
          <View style={{ flex: 1, gap: 6 }}>
            <Text variant="subtitle">{t('home.goalsDone', { done: vm.goalsDone, total: vm.goals.length })}</Text>
            <Row gap={6} wrap>
              <Badge icon="fire" label={t('home.prayerStreak', { count: vm.streaks?.prayer.current ?? 0 })} />
              <Badge icon="book-open-variant" tone="emerald" label={t('home.quranStreak', { count: vm.streaks?.quran.current ?? 0 })} />
            </Row>
          </View>
        </Row>
        <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
          {vm.goals.slice(0, 4).map((g) => {
            const title = g.goal.builtin ? t(`goals.builtin.${g.goal.builtin}` as 'goals.builtin.quran') : g.goal.title;
            return (
              <Row key={g.goal.id} gap={10}>
                <Icon name={(g.done ? 'check-circle' : g.goal.icon) as IconName} size={20} color={g.done ? 'success' : 'onSurfaceVariant'} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Row justify="space-between">
                    <Text variant="bodySmall" weight="semibold" numberOfLines={1} style={{ flex: 1 }}>
                      {title}
                    </Text>
                    <Text variant="caption" color="onSurfaceVariant" script="latin">
                      {`${g.value}/${g.goal.target}`}
                    </Text>
                  </Row>
                  <ProgressBar progress={g.value / g.goal.target} height={5} color={g.done ? colors.success : colors.primary} />
                </View>
                {g.goal.kind !== 'salah' && g.goal.kind !== 'adhkar' && g.goal.kind !== 'fasting' && !g.done ? (
                  <IconButton icon="plus" size={34} variant="tonal" label={t('goals.add1', { goal: title })} onPress={() => void addGoalProgress(g.goal, vm.todayKey, 1, vm.todayKey)} />
                ) : null}
              </Row>
            );
          })}
        </View>
      </Card>

      {/* ── Continue reading */}
      {lastRead ? (
        <Card variant="filled" onPress={() => router.push({ pathname: '/mushaf', params: { page: String(lastRead.page) } })}>
          <Row gap={12}>
            <Icon name="book-open-page-variant" size={26} color="secondary" />
            <View style={{ flex: 1 }}>
              <Text variant="subtitle">{t('quran.continue')}</Text>
              <Text variant="bodySmall" color="onSurfaceVariant">
                {t('quran.lastReadAt', { surah: lastRead.surah, ayah: lastRead.ayah, page: lastRead.page })}
              </Text>
            </View>
            <Icon name="chevron-right" />
          </Row>
        </Card>
      ) : null}

      {/* ── Ayah of the day */}
      {vm.dailyAyah ? (
        <>
          <SectionHeader title={t('home.ayahOfDay')} icon="star-four-points" />
          <Card onPress={() => router.push(`/quran/${vm.dailyAyah!.ayah.surah}?ayah=${vm.dailyAyah!.ayah.ayah}`)}>
            <QuranText size={24}>{vm.dailyAyah.ayah.text}</QuranText>
            {translation !== 'none' && (translation === 'ur' ? vm.dailyAyah.ayah.ur : vm.dailyAyah.ayah.en) ? (
              <TranslationText lang={translation} style={{ marginTop: spacing.sm }}>
                {translation === 'ur' ? vm.dailyAyah.ayah.ur : vm.dailyAyah.ayah.en}
              </TranslationText>
            ) : null}
            <Row justify="space-between" style={{ marginTop: spacing.md }}>
              <Badge label={`${lang === 'en' ? vm.dailyAyah.surah.nameTranslit : vm.dailyAyah.surah.nameAr} · ${vm.dailyAyah.ayah.surah}:${vm.dailyAyah.ayah.ayah}`} />
              <Row gap={0}>
                <IconButton
                  icon="image-outline"
                  label={t('shareImage.title')}
                  onPress={() => router.push({ pathname: '/share-ayah', params: { surah: String(vm.dailyAyah!.ayah.surah), ayah: String(vm.dailyAyah!.ayah.ayah) } })}
                />
                <IconButton
                  icon="share-variant-outline"
                  label={t('common.share')}
                  onPress={() =>
                    void shareText(
                      ayahShareText(vm.dailyAyah!.ayah.text, translation === 'none' ? null : translation === 'ur' ? vm.dailyAyah!.ayah.ur : vm.dailyAyah!.ayah.en, vm.dailyAyah!.surah.nameTranslit, vm.dailyAyah!.ayah.surah, vm.dailyAyah!.ayah.ayah),
                    )
                  }
                />
              </Row>
            </Row>
          </Card>
        </>
      ) : null}

      {/* ── Hadith of the day */}
      <SectionHeader title={t('home.hadithOfDay')} icon="format-quote-open" action={t('common.more')} onAction={() => router.push('/hadith')} />
      <Card variant="filled">
        <ArabicText size={19}>{vm.dailyHadith.ar}</ArabicText>
        <TranslationText lang={lang === 'ur' ? 'ur' : 'en'} style={{ marginTop: spacing.sm }}>
          {lang === 'ur' ? vm.dailyHadith.ur : vm.dailyHadith.en}
        </TranslationText>
        <Row justify="space-between" style={{ marginTop: spacing.md }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Badge tone="emerald" label={vm.dailyHadith.ref} />
            <Text variant="caption" color="onSurfaceVariant">
              {t('hadith.narratedBy', { name: lang === 'ur' ? vm.dailyHadith.narrator.ur : vm.dailyHadith.narrator.en })}
            </Text>
          </View>
          <IconButton
            icon="share-variant-outline"
            label={t('common.share')}
            onPress={() => void shareText(`${vm.dailyHadith.ar}\n\n${lang === 'ur' ? vm.dailyHadith.ur : vm.dailyHadith.en}\n\n— ${vm.dailyHadith.ref}\n\nShared via Rafiq`)}
          />
        </Row>
      </Card>

      {/* ── Reminder & events */}
      <Card variant="gold">
        <Row gap={12} align="flex-start">
          <Icon name="lightbulb-on-outline" color="onSecondaryContainer" />
          <Text variant="body" color="onSecondaryContainer" style={{ flex: 1 }}>
            {vm.reminder[lang]}
          </Text>
        </Row>
      </Card>

      <SectionHeader title={t('home.upcoming')} action={t('features.calendar')} onAction={() => router.push('/calendar')} />
      <Card padding={0}>
        {vm.events.map((e, i) => (
          <View key={e.event.id + e.date}>
            {i > 0 ? <View style={{ height: 1, backgroundColor: colors.outlineVariant, marginHorizontal: spacing.lg }} /> : null}
            <Row gap={12} style={{ padding: spacing.lg }}>
              <Icon name={e.event.kind === 'eid' ? 'star-crescent' : e.event.kind === 'fast' ? 'food-off-outline' : e.event.kind === 'night' ? 'weather-night' : 'calendar-star'} color="secondary" />
              <View style={{ flex: 1 }}>
                <Text variant="bodySmall" weight="semibold" numberOfLines={2}>
                  {e.event[lang]}
                </Text>
                <Text variant="caption" color="onSurfaceVariant">
                  {formatGregorian(keyToUtcNoon(e.date), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' })}
                </Text>
              </View>
              <Badge tone={e.daysAway === 0 ? 'success' : 'neutral'} label={e.daysAway <= 0 ? t('common.today') : t('common.inDays', { count: e.daysAway })} />
            </Row>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
