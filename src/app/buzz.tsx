import React, { useCallback, useEffect, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, haptic, Icon, Row, SectionHeader, Text, type IconName } from '@/components/ui';
import { BUZZ_KINDS, type BuzzKind } from '@/core/buzz';
import { useT } from '@/i18n';
import { accountAvailable, signInWithGoogle, useAccount } from '@/services/account';
import { createPair, joinPair, leavePair, listPairs, registerDevice, sendBuzz, type BuzzPair } from '@/services/buzz';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const ICON: Record<BuzzKind, IconName> = {
  tahajjud: 'weather-night',
  fajr: 'weather-sunset-up',
  adhkar: 'hands-pray',
  quran: 'book-open-page-variant',
};

/**
 * Buzz a friend: link with a friend by a joint code, then send a routine buzz (tahajjud, fajr, adhkar or Quran) that
 * their phone shows as a notification. Needs the Google sign-in build and a signed-in account on both phones.
 */
export default function BuzzScreen() {
  const { t } = useT();
  const { colors } = useTheme();
  const user = useAccount((s) => s.user);
  const [pairs, setPairs] = useState<BuzzPair[] | null>(null);
  const [notifOn, setNotifOn] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setPairs(await listPairs());
      setError(null);
    } catch {
      setError(t('buzz.loadError'));
    }
  }, [t]);

  useEffect(() => {
    if (!accountAvailable || !user) return;
    let cancelled = false;
    registerDevice().then(
      (ok) => !cancelled && setNotifOn(ok),
      () => !cancelled && setNotifOn(false),
    );
    listPairs().then(
      (list) => !cancelled && setPairs(list),
      () => !cancelled && setError(t('buzz.loadError')),
    );
    return () => {
      cancelled = true;
    };
  }, [user, t]);

  const run = async (action: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      if (done) {
        haptic('success');
        toast(done, 'check-circle-outline');
      }
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg === 'cancelled') return;
      setError(
        msg === 'invalid-code' ? t('buzz.errors.invalidCode') : msg === 'not-found' ? t('buzz.errors.notFound') : msg === 'expired' ? t('buzz.errors.expired') : msg === 'full' ? t('buzz.errors.full') : t('buzz.errors.tryAgain'),
      );
    } finally {
      setBusy(false);
    }
  };

  const leave = (pair: BuzzPair) =>
    Alert.alert(t('buzz.leave'), t('buzz.leaveConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('buzz.leave'), style: 'destructive', onPress: () => void run(() => leavePair(pair.code)) },
    ]);

  return (
    <Screen back title={t('buzz.title')} subtitle={t('buzz.subtitle')}>
      {!accountAvailable ? (
        <Card style={{ gap: spacing.sm }}>
          <Row>
            <Icon name="bell-off-outline" color="onSurfaceVariant" />
            <Text color="onSurfaceVariant" style={{ flex: 1 }}>{t('buzz.unavailable')}</Text>
          </Row>
        </Card>
      ) : !user ? (
        <Card style={{ gap: spacing.md }}>
          <Text color="onSurfaceVariant">{t('buzz.signInHint')}</Text>
          <Button label={t('buzz.signIn')} icon="google" disabled={busy} onPress={() => void run(() => signInWithGoogle())} />
        </Card>
      ) : (
        <>
          {!notifOn ? (
            <Card>
              <Text color="error">{t('buzz.notificationsOff')}</Text>
            </Card>
          ) : null}
          {error ? <Text color="error">{error}</Text> : null}

          <SectionHeader title={t('buzz.myCode')} icon="link-variant" />
          <Button label={t('buzz.createCode')} icon="plus" disabled={busy} onPress={() => void run(() => createPair())} />

          <SectionHeader title={t('buzz.joinTitle')} icon="account-plus-outline" />
          <Card style={{ gap: spacing.sm }}>
            <TextInput
              value={code}
              onChangeText={setCode}
              placeholder={t('buzz.codePlaceholder')}
              placeholderTextColor={colors.onSurfaceVariant}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              style={{
                borderWidth: 1,
                borderColor: colors.outline,
                borderRadius: radius.md,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                color: colors.onSurface,
                fontSize: 18,
                letterSpacing: 2,
              }}
            />
            <Button label={t('buzz.join')} icon="link" disabled={busy || code.trim().length === 0} onPress={() => void run(async () => { await joinPair(code); setCode(''); }, t('buzz.linked'))} />
          </Card>

          {(pairs ?? []).map((p) => (
            <View key={p.code} style={{ gap: spacing.sm }}>
              <SectionHeader title={p.members.length > 1 ? t('buzz.linked') : t('buzz.waiting')} icon="account-heart-outline" />
              <Card style={{ gap: spacing.md }}>
                <Text variant="title" weight="bold" align="center" style={{ letterSpacing: 4 }}>{p.code}</Text>
                {p.members.length < 2 ? <Text color="onSurfaceVariant">{t('buzz.shareCode')}</Text> : null}
                {p.members.length > 1 ? (
                  <>
                    <Text weight="bold">{t('buzz.sendTitle')}</Text>
                    <Row wrap>
                      {BUZZ_KINDS.map((k) => (
                        <Chip key={k} label={t(`buzz.kind.${k}`)} icon={ICON[k]} onPress={() => void run(() => sendBuzz(p.code, k), t('buzz.sent'))} />
                      ))}
                    </Row>
                  </>
                ) : null}
                <Button label={t('buzz.leave')} variant="tonal" icon="link-off" disabled={busy} onPress={() => leave(p)} />
              </Card>
            </View>
          ))}

          <Text color="onSurfaceVariant" variant="caption">{t('buzz.note')}</Text>
        </>
      )}
    </Screen>
  );
}
