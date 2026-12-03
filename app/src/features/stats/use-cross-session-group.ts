// The phone's cross-session group: the shared pure function over this
// device's marks (cross-session-group.ts, which the web runs too).
import { useMemo } from 'react';

import { db } from '@/db/client';
import { listMarksBySession } from '@/db/queries/shot-marks';
import { crossSessionGroup, type CrossSessionGroup } from '@/features/stats/cross-session-group';

export type { CrossSessionGroup } from '@/features/stats/cross-session-group';

export function useCrossSessionGroup(
  from: string | null,
  to: string | null,
  disciplineId: string | null,
): CrossSessionGroup | null {
  return useMemo(
    () => crossSessionGroup(listMarksBySession(db), from, to, disciplineId),
    [from, to, disciplineId],
  );
}
