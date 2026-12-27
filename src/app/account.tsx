import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Icon, Row, SectionHeader, Segmented, Text } from '@/components/ui';
import { useT } from '@/i18n';
import { accountAvailable, backupToCloud, deleteAccount, initAccount, restoreFromCloud, signInWithGoogle, signOutAccount, useAccount } from '@/services/account';
import { createBackup, parseBackup, restoreBackup } from '@/services/backup';
import { syncCycle } from '@/services/cycle';
import { rescheduleAll } from '@/services/notifications';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

function confirm(title: string, message: string, ok: string, cancel: string): Promise<boolean> {
  return new Promise((resolve) => Alert.alert(title, message, [{ text: cancel, style: 'cancel', onPress: () => resolve(false) }, { text: ok, style: 'destructive', onPress: () => resolve(true) }], { cancelable: true, onDismiss: () => resolve(false) }));
}

export default function AccountScreen() {
  const { t, lang } = useT();
  const { colors, isRTL } = useTheme();
  const profile = useSettings((s) => s.profile);
  const update = useSettings((s) => s.update);
  const { user, lastBackup } = useAccount();
  const [busy, setBusy] = useState<string | null>(null);
  const [name, setName] = useState(profile.name);

  useEffect(() => {
    void initAccount();
  }, []);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      if (code !== 'cancelled') toast(t(`account.error.${['no-backup', 'not-a-backup', 'newer-version'].includes(code) ? code : 'generic'}` as 'account.error.generic'), 'alert-circle-outline');
    } finally {
      setBusy(null);
    }
  };
  const afterRestore = async () => {
    await syncCycle();
    await rescheduleAll('restore');
    toast(t('account.restored'), 'check-circle-outline');
  };

  const saveFile = () =>
    run('file', async () => {
      const b = await createBackup();
      const day = b.createdAt.slice(0, 10);
      const file = new File(Paths.cache, `rafeeq-backup-${day}.json`);
      if (file.exists) file.delete();
      file.create();
      file.write(JSON.stringify(b));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: t('account.saveFile') });
      else toast(t('account.error.generic'));
    });
  const restoreFile = () =>
    run('restoreFile', async () => {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) throw new Error('cancelled');
      const b = parseBackup(await new File(res.assets[0].uri).text());
      if (!(await confirm(t('account.restoreTitle'), t('account.restoreWarn', { date: b.createdAt.slice(0, 10) }), t('account.restore'), t('common.cancel')))) throw new Error('cancelled');
      await restoreBackup(b);
      await afterRestore();
    });

  const field = { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: spacing.md, color: colors.onSurface, fontFamily: lang === 'en' ? fonts.latin.medium : fonts.arabic.medium, fontSize: 15, textAlign: isRTL ? ('right' as const) : ('left' as const) };

  return (
    <Screen back title={t('account.title')} subtitle={t('account.subtitle')}>
      <SectionHeader title={t('account.profile')} icon="account-circle-outline" />
      <Card style={{ gap: spacing.md }}>
        <TextInput
          value={name}
          onChangeText={setName}
          onEndEditing={() => update('profile', (p) => ({ ...p, name: name.trim() }))}
          placeholder={t('account.namePlaceholder')}
          placeholderTextColor={colors.outline}
          style={field}
          accessibilityLabel={t('account.name')}
        />
        <Segmented<'male' | 'female' | 'none'>
          value={profile.gender ?? 'none'}
          onChange={(v) => {
            update('profile', (p) => ({ ...p, gender: v === 'none' ? null : v, asked: true }));
            void syncCycle().then(() => rescheduleAll('profile'));
          }}
          options={[
            { value: 'male', label: t('account.brother') },
            { value: 'female', label: t('account.sister') },
            { value: 'none', label: t('account.preferNot') },
          ]}
        />
        <Text variant="caption" color="onSurfaceVariant">
          {t('account.genderHint')}
        </Text>
      </Card>

      <SectionHeader title={t('account.fileTitle')} icon="file-document-outline" />
      <Card style={{ gap: spacing.sm }}>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('account.fileHint')}
        </Text>
        <Row gap={8}>
          <Button label={t('account.saveFile')} icon="content-save-outline" loading={busy === 'file'} onPress={() => void saveFile()} style={{ flex: 1 }} />
          <Button label={t('account.restoreFile')} icon="file-restore-outline" variant="tonal" loading={busy === 'restoreFile'} onPress={() => void restoreFile()} style={{ flex: 1 }} />
        </Row>
      </Card>

      {accountAvailable ? (
        <>
          <SectionHeader title={t('account.googleTitle')} icon="google" />
          {user ? (
            <Card style={{ gap: spacing.md }}>
              <Row gap={12}>
                {user.photo ? (
                  <Image source={{ uri: user.photo }} style={{ width: 44, height: 44, borderRadius: 22 }} />
                ) : (
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="account" color="onPrimaryContainer" />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text variant="subtitle">{user.name || user.email}</Text>
                  <Text variant="caption" color="onSurfaceVariant" script="latin">
                    {user.email}
                  </Text>
                </View>
              </Row>
              <Text variant="caption" color="onSurfaceVariant">
                {lastBackup ? t('account.lastBackup', { date: new Date(lastBackup).toLocaleString(lang === 'en' ? 'en-US' : lang) }) : t('account.noBackup')}
              </Text>
              <Row gap={8}>
                <Button label={t('account.backupNow')} icon="cloud-upload-outline" loading={busy === 'up'} onPress={() => void run('up', async () => { await backupToCloud(); toast(t('account.backedUp'), 'cloud-check-outline'); })} style={{ flex: 1 }} />
                <Button
                  label={t('account.restore')}
                  icon="cloud-download-outline"
                  variant="tonal"
                  loading={busy === 'down'}
                  onPress={() =>
                    void run('down', async () => {
                      if (!(await confirm(t('account.restoreTitle'), t('account.restoreWarnCloud'), t('account.restore'), t('common.cancel')))) throw new Error('cancelled');
                      await restoreFromCloud();
                      await afterRestore();
                    })
                  }
                  style={{ flex: 1 }}
                />
              </Row>
              <Row gap={8}>
                <Button label={t('account.signOut')} icon="logout" variant="text" onPress={() => void run('out', signOutAccount)} />
                <View style={{ flex: 1 }} />
                <Button
                  label={t('account.delete')}
                  icon="account-remove-outline"
                  variant="text"
                  loading={busy === 'delete'}
                  onPress={() =>
                    void run('delete', async () => {
                      if (!(await confirm(t('account.deleteTitle'), t('account.deleteWarn'), t('account.delete'), t('common.cancel')))) throw new Error('cancelled');
                      await deleteAccount();
                      toast(t('account.deleted'), 'check-circle-outline');
                    })
                  }
                />
              </Row>
            </Card>
          ) : (
            <Card style={{ gap: spacing.md }}>
              <Text variant="bodySmall" color="onSurfaceVariant">
                {t('account.googleHint')}
              </Text>
              <Button label={t('account.signIn')} icon="google" loading={busy === 'in'} onPress={() => void run('in', async () => { await signInWithGoogle(); })} />
            </Card>
          )}
        </>
      ) : null}
    </Screen>
  );
}
