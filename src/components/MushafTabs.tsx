import React from 'react';
import { View } from 'react-native';
import { Segmented } from '@/components/ui';
import { useT } from '@/i18n';
import { spacing } from '@/theme/tokens';

export type MushafTab = '15' | '16' | 'pdf';

/** 15 lines · 16 lines · PDF — switches the Mushaf in place, keeping the reader on the same verse. */
export function MushafTabs({ value, onChange }: { value: MushafTab; onChange: (tab: MushafTab) => void }) {
  const { t } = useT();
  return (
    <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xs }}>
      <Segmented
        value={value}
        onChange={onChange}
        options={[
          { value: '15', label: t('mushafTabs.lines15') },
          { value: '16', label: t('mushafTabs.lines16') },
          { value: 'pdf', label: t('mushafTabs.pdf'), icon: 'file-pdf-box' },
        ]}
      />
    </View>
  );
}
