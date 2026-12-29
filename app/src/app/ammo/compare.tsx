// Ammo lot comparison (#138, "Ammo performance comparison across lots"):
// which lot actually shoots better. One card per lot, ranked, each carrying
// its own sample size and 95% interval — and a head-to-head that says
// "inconclusive" out loud when the gap is inside the noise.
//
// Thin screen by construction: every number comes from
// @shotledger/shared's lot-comparison.ts through useAmmoLotComparison, and the
// card lines from lot-comparison-view.ts, which the web renders too.
import { MIN_COMPARABLE_SHOTS } from '@shotledger/shared';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ScreenTitle } from '@/components/screen-title';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import {
  headToHeadText,
  lotMetrics,
  type AmmoLotComparisonRow,
} from '@/features/ammo/lot-comparison-view';
import { useAmmoLotComparison } from '@/features/ammo/use-lot-comparison';
import { Spacing } from '@/theme/tokens';

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="small">{value}</ThemedText>
    </View>
  );
}

export default function AmmoCompareScreen() {
  const { t } = useTranslation();
  const data = useAmmoLotComparison();

  const lotCard = (row: AmmoLotComparisonRow, rank: number) => (
    <Card key={row.ammoLotId} testID={`ammo-compare-${row.ammoLotId}`}>
      <View style={styles.headerRow}>
        <ThemedText type="smallBold">{`${rank}. ${row.label}`}</ThemedText>
        {row.sampleBand !== 'usable' && <Chip label={t('ammo.compareThinChip')} />}
      </View>

      {lotMetrics(t, row).map((metric) => (
        <MetricRow key={metric.label} label={metric.label} value={metric.value} />
      ))}
      {row.sampleBand !== 'usable' && (
        <ThemedText type="small" themeColor="textSecondary">
          {t('ammo.compareThinHint', { count: MIN_COMPARABLE_SHOTS })}
        </ThemedText>
      )}
    </Card>
  );

  if (!data.hasAnyData) {
    return (
      <Screen>
        <ScreenTitle>{t('ammo.compareTitle')}</ScreenTitle>
        <EmptyState title={t('ammo.compareEmptyTitle')} body={t('ammo.compareEmptyBody')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenTitle>{t('ammo.compareTitle')}</ScreenTitle>
      <ThemedText type="small" themeColor="textSecondary">
        {t('ammo.compareIntro')}
      </ThemedText>

      {data.headToHead && (
        <Card>
          <ThemedText type="smallBold">{t('ammo.compareHeadTitle')}</ThemedText>
          <ThemedText type="small" testID="ammo-compare-head-to-head">
            {headToHeadText(t, data.headToHead)}
          </ThemedText>
        </Card>
      )}

      {data.rows.map((row, index) => lotCard(row, index + 1))}

      <Card>
        <ThemedText type="smallBold">{t('ammo.compareCaveatsTitle')}</ThemedText>
        {data.isImbalanced && (
          <ThemedText type="small" themeColor="textSecondary" testID="ammo-compare-imbalance">
            {t('ammo.compareImbalance', {
              ratio: (data.sampleImbalance as number).toFixed(1),
            })}
          </ThemedText>
        )}
        <ThemedText type="small" themeColor="textSecondary">
          {t('ammo.compareCaveats')}
        </ThemedText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
});
