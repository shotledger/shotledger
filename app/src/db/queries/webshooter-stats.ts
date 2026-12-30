// PB / year-to-year read path (integration spec §B) — computed entirely
// locally over sessions/series (§B.4, never a live proxy call). Builds the
// shared/src/integrations/webshooter/stats input shape
// (CompetitionResultForStats) from local competition sessions, imported and
// manually-logged alike.
import { and, eq, isNull } from 'drizzle-orm';
import type { CompetitionResultForStats } from '@shotledger/shared/src/integrations/webshooter/stats/pb';
import {
  seriesStage,
  sessionInnerTenCount,
  sessionResults,
  sumValueTenths,
  tieBreakTenths,
  type SeriesForResults,
} from '@shotledger/shared';

import { series, sessions, shots } from '../schema';
import type { Database } from '../types';

const OFFICIAL_COMPETITION_TYPES = new Set(['spsf-precision', 'spsf-milsnabb']);

/**
 * One row per competition session (§B.1's grouping unit), computed via
 * shared/scoring/totals.ts (WS1-aware — an override series contributes its
 * stored total). `figureHits` is not a column ShotLedger stores for
 * manually-logged sessions (only Webshooter's own payload has it, and this
 * spec never persisted it separately, docs/specs/webshooter-app-spec.md) —
 * left at 0 for every row, which the tiebreak in stats/pb.ts then falls
 * through to `innerTens` for, same as the module's own documented
 * secondary criterion; a real figureHits value is a known gap, not a bug.
 */
export function listCompetitionResultsForStats(db: Database): CompetitionResultForStats[] {
  const sessionRows = db
    .select()
    .from(sessions)
    .where(and(isNull(sessions.deletedAt), eq(sessions.type, 'competition')))
    .all();

  const results: CompetitionResultForStats[] = [];
  for (const session of sessionRows) {
    if (!OFFICIAL_COMPETITION_TYPES.has(session.disciplineId)) continue;

    const seriesRows = db
      .select()
      .from(series)
      .where(and(eq(series.sessionId, session.id), isNull(series.deletedAt)))
      .all();

    const forResults: SeriesForResults[] = seriesRows.map((row) => {
      const isOverride =
        row.isTotalOverride === 1 &&
        row.totalOverrideTenths !== null &&
        row.totalOverrideShotCount !== null;
      const seriesShots = isOverride
        ? []
        : db
            .select()
            .from(shots)
            .where(and(eq(shots.seriesId, row.id), isNull(shots.deletedAt)))
            .all()
            .map((s) => ({ valueTenths: s.valueTenths }));
      return {
        isSighter: row.isSighter === 1,
        isFinal: row.isFinal === 1,
        shots: seriesShots,
        totalOverride: isOverride
          ? { tenths: row.totalOverrideTenths!, shotCount: row.totalOverrideShotCount! }
          : null,
      };
    });

    const scored = sessionResults(forResults);
    // A Full Match lays out every series up front; an unshot one is not a result.
    const shotSeries = forResults.filter(
      (s) => !s.isSighter && (s.totalOverride !== null || s.shots.length > 0),
    );
    if (shotSeries.length === 0) continue;
    const beforeFinalSeriesCount = shotSeries.filter((s) => !s.isFinal).length;
    const totalSeriesCount = shotSeries.length;
    const innerTens = sessionInnerTenCount(
      seriesRows.map((row) => ({
        isSighter: row.isSighter === 1,
        isFinal: row.isFinal === 1,
        shots: [],
      })),
    );

    results.push({
      sessionId: session.id,
      competitionType: session.disciplineId,
      weaponGroup: session.weaponGroup ?? null,
      shooterClass: session.shooterClass ?? null,
      date: session.startedAt,
      beforeFinalTenths: scored.beforeFinalTenths,
      beforeFinalSeriesCount,
      totalTenths: scored.totalTenths,
      totalSeriesCount,
      figureHits: 0,
      innerTens,
    });
  }
  return results;
}

export interface FreeformSessionRow {
  sessionId: string;
  disciplineId: string;
  weaponGroup: string | null;
  shooterClass: string | null;
  date: string;
  seriesTenths: number[];
  /** Helmatch's C then B subtotals; empty for most disciplines. */
  tieBreakTenths: number[];
}

/**
 * Freeform local PB input (§B.5): every shot non-sighter, non-final series total
 * from EVERY session (training or competition, any series count) —
 * deliberately broader than `listCompetitionResultsForStats`, since §B.5
 * exists precisely to not hide training data from PB tracking.
 */
export function listFreeformSessionsForPb(db: Database): FreeformSessionRow[] {
  const sessionRows = db.select().from(sessions).where(isNull(sessions.deletedAt)).all();

  const results: FreeformSessionRow[] = [];
  for (const session of sessionRows) {
    const seriesRows = db
      .select()
      .from(series)
      .where(
        and(
          eq(series.sessionId, session.id),
          isNull(series.deletedAt),
          eq(series.isSighter, 0),
          eq(series.isFinal, 0),
        ),
      )
      .all();

    const shotSeries = seriesRows.flatMap((row) => {
      if (row.isTotalOverride === 1 && row.totalOverrideTenths !== null)
        return [{ row, tenths: row.totalOverrideTenths }];
      const seriesShots = db
        .select()
        .from(shots)
        .where(and(eq(shots.seriesId, row.id), isNull(shots.deletedAt)))
        .all();
      return seriesShots.length > 0 ? [{ row, tenths: sumValueTenths(seriesShots) }] : [];
    });
    if (shotSeries.length === 0) continue;
    const seriesTenths = shotSeries.map((s) => s.tenths);
    results.push({
      sessionId: session.id,
      disciplineId: session.disciplineId,
      weaponGroup: session.weaponGroup ?? null,
      shooterClass: session.shooterClass ?? null,
      date: session.startedAt,
      seriesTenths,
      tieBreakTenths: tieBreakTenths(
        session.disciplineId,
        shotSeries.map(({ row, tenths }) => ({
          stage: seriesStage(session.programId, row.position),
          isSighter: false,
          totalTenths: tenths,
        })),
      ),
    });
  }
  return results;
}

/**
 * Every live session, for the Records coverage line: the denominator a
 * shooter recognizes ("from 41 of 267 sessions"). Counted rather than
 * re-listed — the rows themselves are never needed.
 */
export function countAllSessions(db: Database): number {
  return db.select().from(sessions).where(isNull(sessions.deletedAt)).all().length;
}
