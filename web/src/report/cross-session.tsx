// Statistics' "Where Your Shots Land" card on the web, as on the phone
// (app/src/features/stats/stats-results.tsx, `crossSessionCard`): every
// photo-scored mark in the filter's period and discipline, pooled by the same
// function, as a heat map with the coaching hint.
// docs/specs/sync-shot-marks-spec.md §3.5, S15, S16.
import { periodRange, type AnalyticsFilterState } from '@shotledger/shared/src/analytics-rows';
import { localDayOf } from '@shotledger/shared/src/dates';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { disciplineLabel } from '../../../app/src/features/session/labels';
import { crossSessionGroup } from '../../../app/src/features/stats/cross-session-group';
import type { PulledTables } from '../pull';
import { marksBySession } from '../sessions/marks';
import { ShotPicture } from '../sessions/shot-pictures';

export function CrossSessionCard({
  tables,
  filter,
}: {
  tables: PulledTables;
  filter: AnalyticsFilterState;
}) {
  const { t } = useTranslation();
  const sessions = useMemo(() => marksBySession(tables), [tables]);
  const group = useMemo(() => {
    // The phone's arguments (stats-results.tsx): the period's local days and the discipline.
    const range = periodRange(filter);
    return crossSessionGroup(
      sessions,
      range.fromIso ? localDayOf(range.fromIso) : null,
      range.toIso ? localDayOf(range.toIso) : null,
      filter.disciplineId,
    );
  }, [sessions, filter]);
  if (!group) return null;

  return (
    <section className="card cross-session" data-testid="cross-session-group">
      <h2>{t('stats.crossSessionTitle')}</h2>
      <p className="muted">
        {t('stats.crossSessionSubtitle', {
          shots: group.analysis.shotCount,
          sessions: group.sessionCount,
          discipline: disciplineLabel(t, group.disciplineId),
        })}
      </p>
      <ShotPicture
        kind="heatmap"
        target={group.target}
        marks={group.marks}
        label={t('stats.crossSessionTitle')}
        testId="cross-session-heatmap"
      />
      {group.hint && (
        <>
          <p data-testid="coaching-hint">
            <strong>{t(`stats.hint.${group.hint.kind}`)}</strong>
          </p>
          {group.hint.kind !== 'sample' && (
            <p className="muted">
              {t('stats.hintNumbers', {
                position: (group.hint.pointsToPosition ?? 0).toFixed(1),
                size: (group.hint.pointsToSize ?? 0).toFixed(1),
              })}
            </p>
          )}
          <p className="muted">{t('stats.hintCaveat')}</p>
        </>
      )}
    </section>
  );
}
