import { router } from 'expo-router';
import React from 'react';
import { RefreshControl, ScrollView, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { IconButton, Row, Text } from './ui';

export const TAB_BAR_SPACE = 96;

export interface ScreenProps {
  title?: string;
  subtitle?: string;
  back?: boolean;
  actions?: React.ReactNode;
  children: React.ReactNode;
  scroll?: boolean;
  tab?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  headerless?: boolean;
  scrollProps?: ScrollViewProps;
  footer?: React.ReactNode;
}

export function Header({ title, subtitle, back, actions }: { title?: string; subtitle?: string; back?: boolean; actions?: React.ReactNode }) {
  const { t } = useT();
  return (
    <Row justify="space-between" style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm, minHeight: 56 }} gap={spacing.sm}>
      {back ? (
        <IconButton
          icon="arrow-left"
          label={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          variant="standard"
        />
      ) : null}
      <View style={{ flex: 1, paddingHorizontal: back ? 0 : 4 }}>
        {title ? (
          <Text variant={back ? 'title' : 'headline'} weight="bold" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {actions ? <Row gap={2}>{actions}</Row> : null}
    </Row>
  );
}

export const CONTENT_MAX_WIDTH = 760;

export function Screen({ title, subtitle, back, actions, children, scroll = true, tab, onRefresh, refreshing, contentStyle, headerless, scrollProps, footer }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const bottom = (tab ? TAB_BAR_SPACE : spacing.xxl) + insets.bottom;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      {!headerless ? <Header title={title} subtitle={subtitle} back={back} actions={actions} /> : null}
      {scroll ? (
        <ScrollView
          {...scrollProps}
          // Readable column on tablets / landscape: content is centred and capped at CONTENT_MAX_WIDTH.
          contentContainerStyle={[{ paddingHorizontal: spacing.lg, paddingBottom: bottom, gap: spacing.md, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' }, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={{ paddingBottom: insets.bottom }}>{footer}</View> : null}
    </View>
  );
}
