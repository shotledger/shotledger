// What the lot comparison shows, apart from how: the phone's screen
// (app/src/app/ammo/compare.tsx) and the web page (web/src/lot-comparison.tsx)
// render these, so the two cannot drift. No react-native import: the web
// imports this file.
import {
  compareAmmoLots,
  isSampleImbalanced,
  MIN_COMPARABLE_SHOTS,
  tenthsToScore,
  type AmmoLotGroupSample,
  type AmmoLotHeadToHead,
  type AmmoLotSummary,
  type StatsSeries,
} from '@shotledger/shared';
import type { TFunction } from 'i18next';

export interface AmmoLotComparisonRow extends AmmoLotSummary {
  label: string;
}

export interface NamedHeadToHead extends AmmoLotHeadToHead {
  leaderLabel: string;
  runnerUpLabel: string;
}

export interface AmmoLotComparisonData {
  /** At least one lot has a scored shot — anything less has nothing to rank. */
  hasAnyData: boolean;
  rows: AmmoLotComparisonRow[];
  headToHead: NamedHeadToHead | null;
  sampleImbalance: number | null;
  isImbalanced: boolean;
}

export function lotComparisonData(
  series: readonly StatsSeries[],
  groupSamples: readonly AmmoLotGroupSample[],
  lots: readonly { id: string; label: string }[],
): AmmoLotComparisonData {
  const comparison = compareAmmoLots(series, groupSamples);
  const labelById = new Map(lots.map((lot) => [lot.id, lot.label] as const));
  // A lot deleted after its sessions were logged still owns those series;
  // showing its id would be worse than saying it is gone.
  const labelOf = (id: string) => labelById.get(id) ?? id;

  return {
    hasAnyData: comparison.lots.some((lot) => lot.scoredShotCount > 0),
    rows: comparison.lots.map((lot) => ({ ...lot, label: labelOf(lot.ammoLotId) })),
    headToHead:
      comparison.headToHead === null
        ? null
        : {
            ...comparison.headToHead,
            leaderLabel: labelOf(comparison.headToHead.leaderLotId),
            runnerUpLabel: labelOf(comparison.headToHead.runnerUpLotId),
          },
    sampleImbalance: comparison.sampleImbalance,
    isImbalanced: isSampleImbalanced(comparison),
  };
}

const DASH = '–';

function score(tenths: number | null): string {
  return tenths === null ? DASH : tenthsToScore(tenths).toFixed(2);
}

/** A signed figure, so a difference never reads as an absolute score. */
function signedScore(tenths: number): string {
  const points = tenthsToScore(tenths);
  return `${points >= 0 ? '+' : ''}${points.toFixed(2)}`;
}

export function headToHeadText(t: TFunction, head: NamedHeadToHead): string {
  const names = { leader: head.leaderLabel, runnerUp: head.runnerUpLabel };
  if (head.verdict === 'insufficient-data') {
    return t('ammo.compareHeadInsufficient', { ...names, count: MIN_COMPARABLE_SHOTS });
  }
  const bounds = {
    ...names,
    delta: signedScore(head.deltaTenths),
    low: signedScore(head.ci95LowTenths as number),
    high: signedScore(head.ci95HighTenths as number),
  };
  return head.verdict === 'difference'
    ? t('ammo.compareHeadDifference', bounds)
    : t('ammo.compareHeadInconclusive', bounds);
}

/** One lot card's label/value lines, in order. */
export function lotMetrics(
  t: TFunction,
  row: AmmoLotComparisonRow,
): { label: string; value: string }[] {
  const millimeters = (value: number | null): string =>
    value === null ? DASH : t('photoScoring.millimeters', { value: value.toFixed(1) });

  return [
    {
      label: t('ammo.compareAvgShot'),
      value:
        row.meanShotCi95Tenths === null
          ? score(row.meanShotTenths)
          : `${score(row.meanShotTenths)} ±${tenthsToScore(row.meanShotCi95Tenths).toFixed(2)}`,
    },
    { label: t('ammo.compareAvgSeries'), value: score(row.meanSeriesTenths) },
    {
      label: t('ammo.compareInnerTenRate'),
      value:
        row.innerTenRate === null
          ? DASH
          : `${(row.innerTenRate * 100).toFixed(1)} % (${row.innerTenCount})`,
    },
    {
      label: t('ammo.compareGroup'),
      value:
        row.meanExtremeSpreadMm === null
          ? t('ammo.compareGroupNone')
          : t('ammo.compareGroupValue', {
              spread: row.meanExtremeSpreadMm.toFixed(1),
              count: row.groupSampleCount,
            }),
    },
    { label: t('ammo.compareCep50'), value: millimeters(row.cep50Mm) },
    { label: t('ammo.compareR95'), value: millimeters(row.r95Mm) },
    {
      label: t('ammo.compareSample'),
      value: t('ammo.compareSampleValue', {
        shots: row.scoredShotCount,
        series: row.scoredSeriesCount,
        sessions: row.sessionCount,
      }),
    },
  ];
}
