// The words and numbers of the session recap (#958), shared by the phone's
// card and the web's section so both print the same lines. No react-native
// import: the web app imports this file directly. Every figure comes from
// @shotledger/shared's sessionRecap; this only formats it. Plain on purpose:
// a signed difference, no word that cheers or scolds (PRODUCT.md principle 6).
import type { TFunction } from 'i18next';
import { tenthsToScore } from '@shotledger/shared/src/scoring/totals';
import type { SessionRecap } from '@shotledger/shared/src/session-entry/recap';

import { formatTotalScore } from '../stats/format-total-score';

import { signed } from './usual-form-scale';

export interface RecapLine {
  label: string;
  /** What the figure is: how many sessions, or the record's date. */
  detail: string;
  value: string;
  /** This session's total minus the figure, signed: "This session +3.6". */
  difference: string;
}

export interface RecapText {
  title: string;
  recent: RecapLine;
  record: RecapLine;
  basis: string;
}

/** A tie says "±0": a bare 0 reads as this session's score (#1009). */
function delta(value: number, digits: number): string {
  const text = signed(value, digits);
  return Number(text) === 0 ? `±${text}` : text;
}

export function recapText(
  t: TFunction,
  recap: SessionRecap,
  formatDate: (iso: string) => string,
): RecapText {
  const mode = recap.decimalScoring ? 'decimal' : 'integer';
  const totalDigits = recap.decimalScoring ? 1 : 0;
  const recentDifference = tenthsToScore(recap.totalTenths - recap.recent.meanTenths);
  const recordDifference = tenthsToScore(recap.totalTenths - recap.record.totalTenths);
  return {
    title: t('recap.title'),
    recent: {
      label: t('recap.recentAverage'),
      detail: t('recap.recentCount', { count: recap.recent.sessionCount }),
      value: tenthsToScore(recap.recent.meanTenths).toFixed(1),
      difference: t('recap.difference', { delta: delta(recentDifference, 1) }),
    },
    record: {
      label: t('recap.record'),
      detail: formatDate(recap.record.startedAt),
      value: formatTotalScore(recap.record.totalTenths, { mode }),
      difference: t('recap.difference', { delta: delta(recordDifference, totalDigits) }),
    },
    basis: t('recap.basis'),
  };
}
