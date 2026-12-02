// The recap on the session detail (#958): this session against the earlier
// sessions it can be compared with. The rules are shared with the web
// (shared/src/session-entry/recap.ts); this reads the rows.
import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { sessionRecap, type SessionRecap } from '@shotledger/shared/src/session-entry/recap';

import { db } from '@/db/client';
import { listSessions } from '@/db/queries/sessions';
import { listAllStatsSeries } from '@/db/queries/stats';

export function loadSessionRecap(sessionId: string): SessionRecap | null {
  if (!sessionId) return null;
  return sessionRecap(listSessions(db), listAllStatsSeries(db), sessionId);
}

/**
 * Reloads on focus (saving the last series returns here) and whenever
 * `revision` changes — the detail's total and series count, so deleting or
 * moving a series on this screen updates the recap too.
 */
export function useSessionRecap(
  sessionId: string,
  revision: string,
  /** False skips the reads: no session yet, or a fält round, which has no recap. */
  enabled: boolean,
): SessionRecap | null {
  const [focusCount, setFocusCount] = useState(0);
  useFocusEffect(useCallback(() => setFocusCount((count) => count + 1), []));
  return useMemo(
    () => (enabled ? loadSessionRecap(sessionId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revision and focusCount are the reload triggers
    [enabled, sessionId, revision, focusCount],
  );
}
