// One line saying how many rounds a lot has left (#959). Plain secondary text
// while there is plenty; a ToneLine once it runs low (amber) or is used up
// (red), so the status reads in words first and colour second (#822).
import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';
import { ToneLine, type ToneLevel } from '@/features/forms/tone-line';

import type { RoundsLeft, RoundsLeftLevel } from './rounds-left';

const LEVEL: Record<Exclude<RoundsLeftLevel, 'ok'>, { tone: ToneLevel; key: string }> = {
  low: { tone: 'amber', key: 'ammo.lowStock' },
  out: { tone: 'red', key: 'ammo.usedUp' },
};

export function RoundsLeftLine({ left, testID }: { left: RoundsLeft | null; testID?: string }) {
  const { t } = useTranslation();
  if (left === null) return null;
  const rounds =
    left.remaining < 0
      ? t('ammo.roundsOver', { count: -left.remaining })
      : t('ammo.roundsLeft', { count: left.remaining });
  if (left.level === 'ok') {
    return (
      <ThemedText type="small" themeColor="textSecondary" testID={testID}>
        {rounds}
      </ThemedText>
    );
  }
  const { tone, key } = LEVEL[left.level];
  return (
    <ToneLine
      level={tone}
      label={t('ammo.stockLine', { status: t(key), rounds })}
      testID={testID}
    />
  );
}
