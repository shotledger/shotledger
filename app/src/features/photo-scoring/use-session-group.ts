// The Group view's data. Spec: docs/specs/photo-scoring-phase1-spec.md §7.
//
// Only sessions that actually HAVE marks get the view, which is why this
// returns null rather than an empty analysis: every session that predates
// photo scoring would otherwise grow an empty tab.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { db } from '@/db/client';
import { getSession } from '@/db/queries/sessions';
import { type StoredMark, listMarksForSession } from '@/db/queries/shot-marks';
import { sessionGroup, type SessionGroup as Group } from './session-group';

export type SessionGroup = Group<StoredMark>;

export function loadSessionGroup(sessionId: string): SessionGroup | null {
  if (!db) return null;
  const all = listMarksForSession(db, sessionId);
  if (all.length === 0) return null;
  const session = getSession(db, sessionId);
  return sessionGroup(all, session?.disciplineId ?? '', session?.programId ?? null);
}

/**
 * Refetches on focus, exactly as `useSessionDetail` does: returning from the
 * scan screen is the moment a session FIRST gets marks, so a hook that only
 * read once on mount would hide the Group view until the screen was
 * recreated.
 */
export function useSessionGroup(sessionId: string): SessionGroup | null {
  const [group, setGroup] = useState<SessionGroup | null>(() => loadSessionGroup(sessionId));

  const refresh = useCallback(() => setGroup(loadSessionGroup(sessionId)), [sessionId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return group;
}
