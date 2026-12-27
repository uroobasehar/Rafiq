import React from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Card, Icon, Row, Text, type IconName } from '@/components/ui';
import { PRIVACY, PRIVACY_UPDATED } from '@/data/privacy';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function PrivacyScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const l = lang === 'ur' ? 'ur' : lang === 'ar' ? 'ar' : 'en';
  return (
    <Screen back title={t('about.privacyTitle')} subtitle={t('privacyPage.updated', { date: PRIVACY_UPDATED })}>
      {PRIVACY.map((p, i) => (
        <Card key={i} style={{ gap: spacing.sm }}>
          <Row gap={10}>
            <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={p.icon as IconName} size={19} color="onPrimaryContainer" />
            </View>
            <Text variant="subtitle" style={{ flex: 1 }}>
              {p.title[l]}
            </Text>
          </Row>
          <Text variant="bodySmall" color="onSurfaceVariant">
            {p.body[l]}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
