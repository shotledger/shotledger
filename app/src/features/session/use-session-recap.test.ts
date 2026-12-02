import { addSeries } from '@/db/queries/series';
import { createSession, softDeleteSession } from '@/db/queries/sessions';
import { addShot } from '@/db/queries/shots';
import type { Database } from '@/db/types';
import { resetTestDb } from '@/test-utils/test-db-client';

import { loadSessionRecap } from './use-session-recap';

jest.mock('@/db/client', () => require('@/test-utils/test-db-client').testDbClient);
jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));

let db: Database;

beforeEach(() => {
  db = resetTestDb();
});

/** A free-format precision session of one series of five shots worth `value` tenths each. */
function shotSession(startedAt: string, value: number) {
  const session = createSession(db, {
    name: 'Precision',
    type: 'training',
    disciplineId: 'spsf-precision',
    weaponGroup: 'spsf:C',
    shooterClass: null,
    firearmId: null,
    ammoLotId: null,
    startedAt,
  });
  const series = addSeries(db, { sessionId: session.id, position: 1 });
  for (let shot = 1; shot <= 5; shot++) {
    addShot(db, { seriesId: series.id, position: shot, valueTenths: value });
  }
  return session;
}

describe('loadSessionRecap', () => {
  it('reads the live sessions and series from the database', () => {
    const best = shotSession('2026-11-01T09:00:00.000Z', 100);
    const deleted = shotSession('2026-11-02T09:00:00.000Z', 100);
    shotSession('2026-11-03T09:00:00.000Z', 80);
    const now = shotSession('2026-11-04T09:00:00.000Z', 90);
    softDeleteSession(db, deleted.id);

    expect(loadSessionRecap(now.id)).toEqual({
      totalTenths: 450,
      decimalScoring: false,
      recent: { sessionCount: 2, meanTenths: 450 },
      record: { sessionId: best.id, startedAt: best.startedAt, totalTenths: 500 },
    });
  });

  it('is null with no session id or nothing earlier', () => {
    const only = shotSession('2026-11-01T09:00:00.000Z', 90);
    expect(loadSessionRecap('')).toBeNull();
    expect(loadSessionRecap(only.id)).toBeNull();
  });
});
