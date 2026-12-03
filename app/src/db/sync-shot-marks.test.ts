// Two phones on the real SQLite adapters and the real client engine, against
// the server's merge rules held in memory (test-sync-server.ts).
// docs/specs/sync-shot-marks-spec.md S10, S11.
import { runSyncCycle, type SyncTransport } from '@shotledger/shared';
import { describe, expect, it } from 'vitest';

import { saveSeriesShots } from './queries/round-count';
import { addSeries } from './queries/series';
import { createSession } from './queries/sessions';
import { listMarksForSession, saveSeriesMarks } from './queries/shot-marks';
import { createSyncStore } from './queries/sync-store';
import { createTestDb } from './test-db';
import { memoryServer } from './test-sync-server';
import type { Database } from './types';

let n = 0;
const newId = () => `00000000-0000-4000-8000-${(n += 1).toString(16).padStart(12, '0')}`;

function sync(db: Database, server: SyncTransport) {
  return runSyncCycle({ store: createSyncStore(db), transport: server, newId });
}

/** A precision session with one photo-scored series of three marks, on `db`. */
function photoScoredSession(db: Database) {
  const session = createSession(db, {
    name: 'Photo',
    type: 'training',
    disciplineId: 'spsf-precision',
    startedAt: '2026-10-01T10:00:00.000Z',
  });
  const seriesRow = addSeries(db, { sessionId: session.id, position: 1 });
  saveSeriesMarks(db, seriesRow.id, [
    { xMm: 0.5, yMm: -1.25, caliberMm: 9, valueTenths: 100, isInnerTen: true },
    { xMm: -12, yMm: 4, caliberMm: 9, valueTenths: 90, isInnerTen: false },
    { xMm: 30.75, yMm: 22, caliberMm: 9, valueTenths: 80, isInnerTen: false },
  ]);
  return { sessionId: session.id, seriesId: seriesRow.id };
}

describe('shot marks between two phones', () => {
  it('S10 marks saved on phone A read the same on phone B', async () => {
    const server = memoryServer();
    const a = createTestDb();
    const b = createTestDb();
    const { sessionId } = photoScoredSession(a);

    await expect(sync(a, server)).resolves.toMatchObject({ status: 'ok', rejected: 0 });
    await sync(b, server);

    const onA = listMarksForSession(a, sessionId);
    expect(onA).toHaveLength(3);
    expect(listMarksForSession(b, sessionId)).toEqual(onA);
  });

  it('S11 a keypad re-entry on phone A leaves phone B no marks for that series', async () => {
    const server = memoryServer();
    const a = createTestDb();
    const b = createTestDb();
    const { sessionId, seriesId } = photoScoredSession(a);
    await sync(a, server);
    await sync(b, server);
    expect(listMarksForSession(b, sessionId)).toHaveLength(3);

    saveSeriesShots(a, seriesId, [
      { valueTenths: 100, isInnerTen: false },
      { valueTenths: 100, isInnerTen: false },
      { valueTenths: 100, isInnerTen: false },
    ]);
    await sync(a, server);
    await sync(b, server);

    expect(listMarksForSession(a, sessionId)).toEqual([]);
    expect(listMarksForSession(b, sessionId)).toEqual([]);
  });
});
