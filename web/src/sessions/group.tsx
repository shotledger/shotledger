// The session detail's Group view on the web, as on the phone
// (app/src/app/session/[id]/index.tsx, the `group` view): a plot of the
// session's marks, a heat map from MIN_SHOTS_FOR_HEATMAP marks on, the group
// figures and the points lost. Only a session with marks has one.
// docs/specs/sync-shot-marks-spec.md §3.5, S17.
import { MIN_SHOTS_FOR_HEATMAP } from '@shotledger/shared/src/heatmap/heat-density';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { sessionGroup } from '../../../app/src/features/photo-scoring/session-group';
import { ChoiceGroup } from '../fields/choice';
import type { PulledTables } from '../pull';
import { marksForSession } from './marks';
import { ShotPicture } from './shot-pictures';

function Tile({ label, value, id }: { label: string; value: string; id: string }) {
  return (
    <div className="tile" data-testid={id}>
      <span className="tile-value">{value}</span>
      <span className="tile-label muted">{label}</span>
    </div>
  );
}

export function SessionGroupCard({
  tables,
  sessionId,
  disciplineId,
  programId,
}: {
  tables: PulledTables;
  sessionId: string;
  disciplineId: string;
  programId: string | null;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const [mode, setMode] = useState<'plot' | 'heatmap'>('plot');
  const group = useMemo(
    () => sessionGroup(marksForSession(tables, sessionId), disciplineId, programId),
    [tables, sessionId, disciplineId, programId],
  );
  if (!group) return null;

  const mm = (value: number) => t('photoScoring.millimeters', { value: value.toFixed(1) });
  // The heat map only earns its toggle once the plot is a smear, as on the phone.
  const canHeat = group.marks.length >= MIN_SHOTS_FOR_HEATMAP;
  const shown = canHeat ? mode : 'plot';

  return (
    <section className="card session-group" data-testid="session-group-view">
      <h2 id={titleId}>{t('photoScoring.groupTitle')}</h2>
      {canHeat && (
        <ChoiceGroup
          labelledBy={titleId}
          options={[
            { value: 'plot', label: t('photoScoring.plotMode') },
            { value: 'heatmap', label: t('photoScoring.heatmapMode') },
          ]}
          value={mode}
          onChange={setMode}
        />
      )}
      <ShotPicture
        kind={shown}
        target={group.target}
        marks={group.marks}
        label={t('photoScoring.groupTitle')}
        testId={`group-${shown}`}
      />
      <div className="tiles">
        <Tile
          id="group-stat-windage"
          label={t('photoScoring.windage')}
          value={mm(group.analysis.windageMm)}
        />
        <Tile
          id="group-stat-elevation"
          label={t('photoScoring.elevation')}
          value={mm(group.analysis.elevationMm)}
        />
        <Tile
          id="group-stat-mean-radius"
          label={t('photoScoring.meanRadius')}
          value={mm(group.analysis.meanRadiusMm)}
        />
        <Tile
          id="group-stat-max-spread"
          label={t('photoScoring.maxSpread')}
          value={mm(group.analysis.extremeSpreadMm)}
        />
      </div>
      <h3>{t('photoScoring.pointsLostTitle')}</h3>
      <div className="tiles">
        <Tile
          id="group-stat-potential-score"
          label={t('photoScoring.potentialScore')}
          value={String(group.pointsLost.recenteredScore)}
        />
        <Tile
          id="group-stat-points-lost-position"
          label={t('photoScoring.pointsLostPosition')}
          // Clamped at 0, as on the phone: a called flier can make it negative.
          value={String(Math.max(0, group.pointsLost.pointsLostToPosition))}
        />
        <Tile
          id="group-stat-points-lost-size"
          label={t('photoScoring.pointsLostSize')}
          value={String(group.pointsLost.pointsLostToSize)}
        />
      </div>
      <p className="caption muted">
        {t('photoScoring.shotsMarked', { count: group.analysis.shotCount })}
      </p>
    </section>
  );
}
