// The session detail's recap card (#958), under the result. Plain rows of
// numbers: no colour that cheers or scolds, no icon (PRODUCT.md principle 6).
// The lines come from recap-format.ts, which the web prints too.
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { SessionRecap } from '@shotledger/shared/src/session-entry/recap';

import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { useDateFormat } from '@/features/dates/use-date-format';
import { Spacing, TabularNums } from '@/theme/tokens';

import { recapText, type RecapLine } from './recap-format';

function Row({ line, testID }: { line: RecapLine; testID: string }) {
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.labels}>
        <ThemedText type="small">{line.label}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" testID={`${testID}-detail`}>
          {line.detail}
        </ThemedText>
      </View>
      <View style={styles.figures}>
        <ThemedText type="smallBold" style={[styles.value, TabularNums]} testID={`${testID}-value`}>
          {line.value}
        </ThemedText>
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={TabularNums}
          testID={`${testID}-difference`}
        >
          {line.difference}
        </ThemedText>
      </View>
    </View>
  );
}

export function SessionRecapCard({ recap }: { recap: SessionRecap }) {
  const { t } = useTranslation();
  const dates = useDateFormat();
  const text = recapText(t, recap, dates.date);
  return (
    <Card style={styles.card} testID="session-recap">
      <ThemedText type="smallBold">{text.title}</ThemedText>
      <Row line={text.recent} testID="session-recap-recent" />
      <Row line={text.record} testID="session-recap-record" />
      <ThemedText type="small" themeColor="textSecondary" style={styles.basis}>
        {text.basis}
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  labels: {
    flexShrink: 1,
  },
  figures: {
    alignItems: 'flex-end',
  },
  value: {
    fontSize: 17,
  },
  basis: {
    fontSize: 11,
    lineHeight: 14,
  },
});
