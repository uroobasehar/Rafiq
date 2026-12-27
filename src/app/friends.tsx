import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Pressable, Share, TextInput, View } from 'react-native';
import { LangToggle } from '@/components/ScriptureCard';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, Icon, IconButton, Row, SectionHeader, Sheet, Text, type IconName } from '@/components/ui';
import { FRIEND_MESSAGES, friendMessage, whatsappUrl } from '@/data/friendMessages';
import { useT } from '@/i18n';
import { rescheduleAll } from '@/services/notifications';
import { useSettings, type Friend, type FriendReminder } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

const PLAY_URL = 'https://play.google.com/store/apps/details?id=app.rafeeq.companion';
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const newId = () => Math.random().toString(36).slice(2, 10);

/** Remind a friend: ready-made messages sent through WhatsApp or any app, and weekly nudges to do it. */
export default function FriendsScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ send?: string; tpl?: string }>();
  const friends = useSettings((s) => s.friends);
  const profileName = useSettings((s) => s.profile.name);
  const update = useSettings((s) => s.update);
  const [msgLang, setMsgLang] = useState<'en' | 'ur'>(lang === 'ur' ? 'ur' : 'en');
  const [tpl, setTpl] = useState(params.tpl ?? FRIEND_MESSAGES[0].key);
  const [to, setTo] = useState<string | null>(params.send ?? null);
  const [editing, setEditing] = useState<Friend | null>(null);
  const message = friendMessage(tpl);
  const friend = friends.find((f) => f.id === to) ?? null;
  const signature = profileName ? `\n\n— ${profileName}` : '';
  const text = `${message.text[msgLang]}${signature}`;

  // Re-plan the nudges when the list changes.
  useEffect(() => {
    void rescheduleAll('friends');
  }, [friends]);

  const sendWhatsApp = async () => {
    try {
      await Linking.openURL(whatsappUrl(text, friend?.phone));
    } catch {
      toast(t('friends.noWhatsApp'), 'alert-circle-outline');
    }
  };
  const sendOther = () => void Share.share({ message: text }).catch(() => undefined);
  const invite = () => void Share.share({ message: t('friends.inviteText', { url: PLAY_URL }) }).catch(() => undefined);

  return (
    <Screen back title={t('friends.title')} subtitle={t('friends.subtitle')}>
      <SectionHeader title={t('friends.message')} icon="message-text-outline" />
      <Row gap={8} wrap>
        {FRIEND_MESSAGES.map((m) => (
          <Chip key={m.key} icon={m.icon as IconName} label={m.title[lang === 'ur' ? 'ur' : lang === 'ar' ? 'ar' : 'en']} selected={tpl === m.key} onPress={() => setTpl(m.key)} />
        ))}
      </Row>
      <Card style={{ gap: spacing.sm }}>
        <Row gap={8}>
          <Icon name="format-quote-open" size={20} color="gold" />
          <View style={{ flex: 1 }} />
          <LangToggle value={msgLang} onChange={setMsgLang} />
        </Row>
        <Text variant="body" script={msgLang === 'ur' ? 'urdu' : 'latin'} align={msgLang === 'ur' ? 'right' : 'left'}>
          {text}
        </Text>
        <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.xs }}>
          {t('friends.sendTo')}
        </Text>
        <Row gap={8} wrap>
          <Chip label={t('friends.anyone')} icon="account-search-outline" selected={!friend} onPress={() => setTo(null)} />
          {friends.map((f) => (
            <Chip key={f.id} label={f.name} icon="account-heart-outline" selected={to === f.id} onPress={() => setTo(f.id)} />
          ))}
        </Row>
        <Row gap={8} wrap style={{ marginTop: spacing.xs }}>
          <Button label={t('friends.whatsapp')} icon="whatsapp" onPress={() => void sendWhatsApp()} style={{ flexGrow: 1, flexBasis: 150 }} />
          <Button label={t('friends.otherApps')} icon="share-variant-outline" variant="tonal" onPress={sendOther} style={{ flexGrow: 1, flexBasis: 150 }} />
        </Row>
      </Card>

      <SectionHeader title={t('friends.list')} icon="account-group-outline" action={t('friends.add')} onAction={() => setEditing({ id: newId(), name: '', phone: '', reminders: [] })} />
      {friends.length ? (
        <Card padding={0}>
          {friends.map((f, i) => (
            <Pressable key={f.id} onPress={() => setEditing(f)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.lg, borderTopWidth: i ? 1 : 0, borderTopColor: colors.outlineVariant }}>
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="subtitle" color="onPrimaryContainer">
                  {f.name.trim().charAt(0) || '؟'}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="subtitle">{f.name}</Text>
                <Text variant="caption" color="onSurfaceVariant">
                  {f.reminders.length ? t('friends.nudges', { count: f.reminders.length }) : t('friends.noNudges')}
                </Text>
              </View>
              <IconButton icon="whatsapp" size={36} label={t('friends.whatsapp')} onPress={() => void Linking.openURL(whatsappUrl(text, f.phone)).catch(() => toast(t('friends.noWhatsApp')))} />
            </Pressable>
          ))}
        </Card>
      ) : (
        <Card variant="filled" onPress={() => setEditing({ id: newId(), name: '', phone: '', reminders: [] })}>
          <Row gap={12}>
            <Icon name="account-plus-outline" color="primary" />
            <Text variant="bodySmall" style={{ flex: 1 }}>
              {t('friends.empty')}
            </Text>
          </Row>
        </Card>
      )}

      <Card variant="tonal" onPress={invite}>
        <Row gap={12}>
          <Icon name="gift-outline" color="onPrimaryContainer" />
          <View style={{ flex: 1 }}>
            <Text variant="subtitle" color="onPrimaryContainer">
              {t('friends.invite')}
            </Text>
            <Text variant="caption" color="onPrimaryContainer">
              {t('friends.inviteHint')}
            </Text>
          </View>
        </Row>
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {t('friends.privacy')}
      </Text>

      <FriendEditor
        key={editing?.id ?? 'none'}
        friend={editing}
        onClose={() => setEditing(null)}
        onSave={(f) => {
          update('friends', (list) => (list.some((x) => x.id === f.id) ? list.map((x) => (x.id === f.id ? f : x)) : [...list, f]));
          setEditing(null);
        }}
        onDelete={(id) => {
          update('friends', (list) => list.filter((x) => x.id !== id));
          if (to === id) setTo(null);
          setEditing(null);
        }}
        onSendNow={(f) => {
          setTo(f.id);
          setEditing(null);
          router.setParams({});
        }}
      />
    </Screen>
  );
}

function FriendEditor({ friend, onClose, onSave, onDelete, onSendNow }: { friend: Friend | null; onClose: () => void; onSave: (f: Friend) => void; onDelete: (id: string) => void; onSendNow: (f: Friend) => void }) {
  const { t, lang } = useT();
  const { colors, isRTL } = useTheme();
  const friends = useSettings((s) => s.friends);
  // A new editor (key) per friend, so the draft starts from that friend.
  const [draft, setDraft] = useState<Friend | null>(friend);
  if (!friend || !draft) return null;
  const exists = friends.some((f) => f.id === friend.id);
  const field = { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: spacing.md, color: colors.onSurface, fontFamily: fonts.latin.medium, fontSize: 15, textAlign: isRTL ? ('right' as const) : ('left' as const) };
  const setReminder = (r: FriendReminder) => setDraft({ ...draft, reminders: draft.reminders.map((x) => (x.id === r.id ? r : x)) });
  const dayName = (d: number) => new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : lang, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + d)));
  return (
    <Sheet visible onClose={onClose} title={exists ? draft.name || t('friends.edit') : t('friends.add')}>
      <View style={{ gap: spacing.md }}>
        <TextInput value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} placeholder={t('friends.name')} placeholderTextColor={colors.outline} style={field} accessibilityLabel={t('friends.name')} />
        <TextInput value={draft.phone} onChangeText={(phone) => setDraft({ ...draft, phone })} placeholder={t('friends.phone')} placeholderTextColor={colors.outline} keyboardType="phone-pad" style={field} accessibilityLabel={t('friends.phone')} />
        <Text variant="caption" color="onSurfaceVariant">
          {t('friends.phoneHint')}
        </Text>
        <Text variant="label">{t('friends.nudgeTitle')}</Text>
        {draft.reminders.map((r) => (
          <Card key={r.id} variant="filled" style={{ gap: spacing.sm }}>
            <Row gap={6} wrap>
              {FRIEND_MESSAGES.map((m) => (
                <Chip key={m.key} compact label={m.title[lang === 'ur' ? 'ur' : lang === 'ar' ? 'ar' : 'en']} selected={r.template === m.key} onPress={() => setReminder({ ...r, template: m.key })} />
              ))}
            </Row>
            <Row gap={4} wrap>
              {WEEKDAYS.map((d) => (
                <Chip key={d} compact label={dayName(d)} selected={r.days.includes(d)} onPress={() => setReminder({ ...r, days: r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d].sort() })} />
              ))}
            </Row>
            <Row gap={8}>
              <IconButton icon="minus" size={34} label="-30" onPress={() => setReminder({ ...r, time: shiftTime(r.time, -30) })} />
              <Text variant="subtitle" script="latin" style={{ minWidth: 64, textAlign: 'center' }}>
                {r.time}
              </Text>
              <IconButton icon="plus" size={34} label="+30" onPress={() => setReminder({ ...r, time: shiftTime(r.time, 30) })} />
              <View style={{ flex: 1 }} />
              <IconButton icon="delete-outline" size={34} label={t('common.delete')} onPress={() => setDraft({ ...draft, reminders: draft.reminders.filter((x) => x.id !== r.id) })} />
            </Row>
          </Card>
        ))}
        <Button
          variant="tonal"
          icon="bell-plus-outline"
          label={t('friends.addNudge')}
          onPress={() => setDraft({ ...draft, reminders: [...draft.reminders, { id: newId(), template: 'jumuah', days: [5], time: '11:00' }] })}
        />
        <Row gap={8}>
          {exists ? <Button variant="text" icon="delete-outline" label={t('common.delete')} onPress={() => onDelete(draft.id)} /> : null}
          <View style={{ flex: 1 }} />
          {exists ? <Button variant="tonal" icon="send-outline" label={t('friends.sendNow')} onPress={() => onSendNow(draft)} /> : null}
          <Button icon="check" label={t('common.save')} disabled={!draft.name.trim()} onPress={() => onSave({ ...draft, name: draft.name.trim(), phone: draft.phone.trim() })} />
        </Row>
      </View>
    </Sheet>
  );
}

function shiftTime(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
