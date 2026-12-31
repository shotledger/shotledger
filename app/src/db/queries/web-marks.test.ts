// The web reads marks from the pulled rows (web/src/sessions/marks.ts) the
// way the phone reads them from SQLite (shot-marks.ts), and both feed the
// same group functions. docs/specs/sync-shot-marks-spec.md S13, S14.
// Synthetic data only.
import { APPLY_ORDER } from '@shotledger/shared';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { marksBySession, marksForSession } from '../../../../web/src/sessions/marks';
import type { PulledTables } from '../../../../web/src/pull';
import { sessionGroup } from '../../features/photo-scoring/session-group';
import { crossSessionGroup } from '../../features/stats/cross-session-group';
import { shotMarks } from '../schema';
import { createTestDb } from '../test-db';
import type { Database } from '../types';
import { addSeries, softDeleteSeries } from './series';
import { createSession, softDeleteSession } from './sessions';
import { listMarksBySession, listMarksForSession, saveSeriesMarks } from './shot-marks';
import { listShotsForSeries, softDeleteShot } from './shots';
import { readRowSync, SYNC_TABLES } from './sync-store';
import { eq } from 'drizzle-orm';

type Row = Record<string, unknown>;

const asBound = (payload: unknown): Row =>
  Object.fromEntries(
    Object.entries(payload as Row).map(([key, value]) => [
      key,
      typeof value === 'boolean' ? Number(value) : value,
    ]),
  );

/** What the web pulls: the live synced rows, as the phone pushes them. */
function pulled(db: Database): PulledTables {
  const tables = {} as Record<string, Map<string, Row>>;
  for (const tableName of APPLY_ORDER) {
    const table = new Map<string, Row>();
    for (const { id } of db.select().from(SYNC_TABLES[tableName]).all() as { id: string }[]) {
      const payload = asBound(readRowSync(db, tableName, id)!.payload);
      if (payload.deleted_at == null) table.set(id, payload);
    }
    tables[tableName] = table;
  }
  return tables as unknown as PulledTables;
}

/**
 * The phone's `listMarksBySession` spreads its session columns into each mark
 * too; the StoredMark fields are the contract, and the only ones a group reads.
 */
function phoneMarksBySession(db: Database) {
  return listMarksBySession(db).map((session) => ({
    ...session,
    marks: session.marks.map(
      ({
        shotId,
        seriesId,
        seriesPosition,
        position,
        xMm,
        yMm,
        caliberMm,
        valueTenths,
        isInnerTen,
      }) => ({
        shotId,
        seriesId,
        seriesPosition,
        position,
        xMm,
        yMm,
        caliberMm,
        valueTenths,
        isInnerTen,
      }),
    ),
  }));
}

interface SeriesSpec {
  isSighter: boolean;
  marks: { x: number; y: number }[];
  dropShot: boolean;
  dropSeries: boolean;
  dropMark: boolean;
}
interface SessionSpec {
  milsnabb: boolean;
  day: number;
  series: SeriesSpec[];
  dropSession: boolean;
}

const coordinate = fc.double({ noNaN: true, min: -150, max: 150 });
const seriesSpec = fc.record({
  isSighter: fc.boolean(),
  marks: fc.array(fc.record({ x: coordinate, y: coordinate }), { minLength: 1, maxLength: 4 }),
  dropShot: fc.boolean(),
  dropSeries: fc.boolean(),
  dropMark: fc.boolean(),
});
const sessionSpec = fc.record({
  milsnabb: fc.boolean(),
  day: fc.integer({ min: 1, max: 28 }),
  series: fc.array(seriesSpec, { minLength: 1, maxLength: 3 }),
  dropSession: fc.boolean(),
});

/** Seeds the phone through its own query functions; returns the session ids. */
function seed(db: Database, sessions: SessionSpec[]): string[] {
  return sessions.map((spec, index) => {
    const session = createSession(db, {
      name: `S${index}`,
      type: 'training',
      disciplineId: spec.milsnabb ? 'spsf-milsnabb' : 'spsf-precision',
      // Distinct starts: the phone orders by start with no tie-break.
      startedAt: `2026-10-${String(spec.day).padStart(2, '0')}T${String(index).padStart(2, '0')}:00:00.000Z`,
    });
    let sighterUsed = false;
    spec.series.forEach((seriesSpecItem, position) => {
      const isSighter = seriesSpecItem.isSighter && !sighterUsed;
      sighterUsed ||= isSighter;
      const row = addSeries(db, { sessionId: session.id, position: position + 1, isSighter });
      const saved = saveSeriesMarks(
        db,
        row.id,
        seriesSpecItem.marks.map((m) => ({
          xMm: m.x,
          yMm: m.y,
          caliberMm: 9,
          valueTenths: 90,
          isInnerTen: false,
        })),
      );
      if (seriesSpecItem.dropShot) softDeleteShot(db, listShotsForSeries(db, row.id)[0]!.id);
      if (seriesSpecItem.dropMark) {
        db.update(shotMarks)
          .set({ deletedAt: '2026-11-01T00:00:00.000Z' })
          .where(eq(shotMarks.id, saved.at(-1)!.markId))
          .run();
      }
      if (seriesSpecItem.dropSeries) softDeleteSeries(db, row.id);
    });
    if (spec.dropSession) softDeleteSession(db, session.id);
    return session.id;
  });
}

describe('web marks against the phone', () => {
  // The timeout: about 3.6 s under coverage, too close to the 5 s default (#970).
  it('S13 the same marks by session, so the same cross-session group, for any data', async () => {
    await fc.assert(
      fc.property(fc.array(sessionSpec, { minLength: 1, maxLength: 4 }), (sessions) => {
        const db = createTestDb();
        seed(db, sessions);
        const tables = pulled(db);
        const phone = phoneMarksBySession(db);
        expect(marksBySession(tables)).toEqual(phone);
        for (const discipline of [null, 'spsf-precision', 'spsf-milsnabb']) {
          expect(crossSessionGroup(marksBySession(tables), null, null, discipline)).toEqual(
            crossSessionGroup(phone, null, null, discipline),
          );
        }
      }),
      { numRuns: 60 },
    );
  }, 30_000);

  it('S13 the same marks per session, so the same Group view', async () => {
    await fc.assert(
      fc.property(fc.array(sessionSpec, { minLength: 1, maxLength: 3 }), (sessions) => {
        const db = createTestDb();
        const ids = seed(db, sessions);
        const tables = pulled(db);
        ids.forEach((id, index) => {
          // A deleted session has no detail screen on either side.
          if (sessions[index]!.dropSession) return;
          const phone = listMarksForSession(db, id);
          expect(marksForSession(tables, id)).toEqual(phone);
          const discipline = sessions[index]!.milsnabb ? 'spsf-milsnabb' : 'spsf-precision';
          expect(sessionGroup(marksForSession(tables, id), discipline, null)).toEqual(
            sessionGroup(phone, discipline, null),
          );
        });
      }),
      { numRuns: 60 },
    );
  });

  it('S14 leaves out marks of a tombstoned shot, series or session, a deleted mark and a sighter series', () => {
    const db = createTestDb();
    const keep = { isSighter: false, dropShot: false, dropSeries: false, dropMark: false };
    const marks = [{ x: 1, y: 2 }];
    const [s1, s2] = seed(db, [
      {
        milsnabb: false,
        day: 1,
        dropSession: false,
        series: [
          { ...keep, marks },
          { ...keep, marks, isSighter: true },
          { ...keep, marks, dropShot: true },
          { ...keep, marks, dropSeries: true },
          { ...keep, marks: [...marks, { x: 3, y: 4 }], dropMark: true },
        ],
      },
      { milsnabb: false, day: 2, dropSession: true, series: [{ ...keep, marks }] },
    ]);
    const tables = pulled(db);
    expect(marksForSession(tables, s1!).map((m) => [m.seriesPosition, m.xMm])).toEqual([
      [1, 1],
      [5, 1],
    ]);
    expect(marksForSession(tables, s2!)).toEqual([]);
    expect(marksBySession(tables).map((s) => s.sessionId)).toEqual([s1]);
    expect(marksBySession(tables)).toEqual(phoneMarksBySession(db));
  });
});
