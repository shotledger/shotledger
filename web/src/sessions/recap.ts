// The recap of one session from the pulled rows (#958): the web twin of the
// phone's loadSessionRecap (app/src/features/session/use-session-recap.ts),
// with the rules shared in shared/src/session-entry/recap.ts.
import {
  buildAnalyticsSeries,
  type SeriesRow,
  type ShotRow,
} from '@shotledger/shared/src/analytics-rows';
import {
  sessionRecap,
  type RecapSession,
  type SessionRecap,
} from '@shotledger/shared/src/session-entry/recap';
import type { SessionRow } from '@shotledger/shared/src/analytics-rows';

import type { PulledTables } from '../pull';
import { liveRows } from '../stats-inputs';

type Tables = Pick<PulledTables, 'sessions' | 'series' | 'shots'>;

export function recapFor(tables: Tables, sessionId: string | null): SessionRecap | null {
  if (sessionId === null) return null;
  const sessions = liveRows<SessionRow & RecapSession>(tables.sessions).map((row) => ({
    ...row,
    programId: row.programId ?? null,
    weaponGroup: row.weaponGroup ?? null,
    seriesLength: row.seriesLength ?? null,
    decimalScoring: row.decimalScoring ?? 0,
  }));
  const series = buildAnalyticsSeries({
    sessions,
    series: liveRows<SeriesRow>(tables.series),
    shots: liveRows<ShotRow>(tables.shots),
    sessionTags: [],
  });
  return sessionRecap(sessions, series, sessionId);
}

/** The session row a Save sent: the one change to the sessions table. */
export function savedSessionId(
  changes: readonly { tableName: string; rowId: string }[] | undefined,
): string | null {
  return changes?.find((change) => change.tableName === 'sessions')?.rowId ?? null;
}
