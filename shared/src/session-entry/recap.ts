// The recap after a session is saved (#958): its total next to the recent
// average and the personal record of the sessions it can fairly be compared
// with. Plain numbers, no verdict (PRODUCT.md principle 6). Pure, so the
// phone's session detail and the web's session page and Enter Series read it
// from their own rows the same way.
//
// "Comparable" means a total out of the same maximum, shot the same way: the
// same discipline, match format, weapon group, scoring mode and shots per
// series, the same number of scored series in the main round and in the
// final, and the same number of scored shots, so a series saved short is only
// compared with sessions short the same way. A sighter never counts, and
// neither does a series with nothing in it.
//
// "Recent" is the last RECAP_RECENT_SIZE comparable sessions started before
// this one; the record is the best of all of them. Both look only backwards,
// so an old session's recap reads as it did the day it was shot. With no
// earlier comparable session there is nothing to compare, and the recap is
// null: the session's own result is already on screen.

import { getDiscipline, getProgram } from '../disciplines';
import type { StatsSeries } from '../scoring/stats';

/** How many earlier comparable sessions make up the recent average. */
export const RECAP_RECENT_SIZE = 5;

/** The session columns the recap reads; the phone's rows and the web's camelCased wire rows both fit. */
export interface RecapSession {
  id: string;
  disciplineId: string;
  programId: string | null;
  weaponGroup: string | null;
  /** ISO-8601. */
  startedAt: string;
  /** 1 for decimal scoring, as stored. */
  decimalScoring: number;
  seriesLength: number | null;
}

export interface RecapRecord {
  sessionId: string;
  startedAt: string;
  totalTenths: number;
}

export interface SessionRecap {
  totalTenths: number;
  decimalScoring: boolean;
  /** Mean total of the last `sessionCount` (1 to RECAP_RECENT_SIZE) comparable earlier sessions. */
  recent: { sessionCount: number; meanTenths: number };
  /** The best comparable earlier session; a tie keeps the earliest. */
  record: RecapRecord;
}

interface Scored {
  session: RecapSession;
  key: string;
  totalTenths: number;
}

/** Shots in one series: its stored count (an import), else its shot rows. */
function seriesShotCount(series: StatsSeries): number {
  return series.totalOverride ? series.totalOverride.shotCount : series.shots.length;
}

function seriesTotalTenths(series: StatsSeries): number {
  return series.totalOverride
    ? series.totalOverride.tenths
    : series.shots.reduce((sum, shot) => sum + shot.valueTenths, 0);
}

function isScored(series: StatsSeries): boolean {
  return !series.isSighter && (series.totalOverride != null || series.shots.length > 0);
}

/** Shots per series as the session detail resolves it: the format, the session, the discipline. */
function shotsPerSeries(session: RecapSession): number {
  const program = session.programId ? getProgram(session.programId) : undefined;
  return (
    program?.shotsPerSeries ??
    session.seriesLength ??
    getDiscipline(session.disciplineId)?.defaultSeriesLength ??
    5
  );
}

function scoredSession(session: RecapSession, series: readonly StatsSeries[]): Scored | null {
  const scored = series.filter(isScored);
  if (scored.length === 0) return null;
  const finals = scored.filter((s) => s.isFinal).length;
  const key = JSON.stringify([
    session.disciplineId,
    session.programId,
    session.weaponGroup,
    session.decimalScoring === 1,
    shotsPerSeries(session),
    scored.length - finals,
    finals,
    scored.reduce((sum, s) => sum + seriesShotCount(s), 0),
  ]);
  return { session, key, totalTenths: scored.reduce((sum, s) => sum + seriesTotalTenths(s), 0) };
}

/**
 * The recap of session `sessionId`, or null when it has no scored series, is
 * a hits discipline (fält: stations, not a ring total), or has no comparable
 * session before it. `series` may hold every session's series; `sessions`
 * should be the live ones.
 */
export function sessionRecap(
  sessions: readonly RecapSession[],
  series: readonly StatsSeries[],
  sessionId: string,
): SessionRecap | null {
  const session = sessions.find((s) => s.id === sessionId);
  if (!session || getDiscipline(session.disciplineId)?.scoring === 'hits') return null;

  const bySession = new Map<string, StatsSeries[]>();
  for (const row of series) {
    const bucket = bySession.get(row.sessionId) ?? [];
    bucket.push(row);
    bySession.set(row.sessionId, bucket);
  }

  const own = scoredSession(session, bySession.get(session.id) ?? []);
  if (!own) return null;

  const earlier: Scored[] = [];
  for (const other of sessions) {
    if (other.id === session.id || !(other.startedAt < session.startedAt)) continue;
    const scored = scoredSession(other, bySession.get(other.id) ?? []);
    if (scored && scored.key === own.key) earlier.push(scored);
  }
  if (earlier.length === 0) return null;
  earlier.sort(
    (a, b) =>
      a.session.startedAt.localeCompare(b.session.startedAt) ||
      a.session.id.localeCompare(b.session.id),
  );

  const recent = earlier.slice(-RECAP_RECENT_SIZE);
  let best = earlier[0]!;
  for (const candidate of earlier) if (candidate.totalTenths > best.totalTenths) best = candidate;

  return {
    totalTenths: own.totalTenths,
    decimalScoring: session.decimalScoring === 1,
    recent: {
      sessionCount: recent.length,
      meanTenths: recent.reduce((sum, s) => sum + s.totalTenths, 0) / recent.length,
    },
    record: {
      sessionId: best.session.id,
      startedAt: best.session.startedAt,
      totalTenths: best.totalTenths,
    },
  };
}
