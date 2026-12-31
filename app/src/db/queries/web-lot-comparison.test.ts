// The web's Compare Lots (#969) feeds the phone's lot-comparison-view from the
// pulled rows. These seed the phone's schema through its own query functions
// and check the web gets the same comparison as the phone's `load`
// (features/ammo/use-lot-comparison.ts). Synthetic data only.
import { APPLY_ORDER } from '@shotledger/shared';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { lotComparison } from '../../../../web/src/lot-comparison-inputs';
import type { PulledTables } from '../../../../web/src/pull';
import { lotComparisonData } from '../../features/ammo/lot-comparison-view';
import { createTestDb } from '../test-db';
import type { Database } from '../types';
import { createAmmoLot, listAmmoLots, softDeleteAmmoLot } from './ammo-lots';
import { addSeries, softDeleteSeries } from './series';
import { createSession, softDeleteSession } from './sessions';
import { listGroupSamplesByAmmoLot, saveSeriesMarks } from './shot-marks';
import { listAllStatsSeries } from './stats';
import { readRowSync, SYNC_TABLES } from './sync-store';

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

function phone(db: Database) {
  return lotComparisonData(listAllStatsSeries(db), listGroupSamplesByAmmoLot(db), listAmmoLots(db));
}

const coordinate = fc.integer({ min: -100, max: 100 });
const seriesSpec = fc.record({
  isSighter: fc.boolean(),
  marks: fc.array(
    fc.record({ x: coordinate, y: coordinate, value: fc.constantFrom(0, 70, 90, 100) }),
    {
      minLength: 1,
      maxLength: 5,
    },
  ),
  dropSeries: fc.boolean(),
});
const sessionSpec = fc.record({
  /** Index into the two lots; 2 is a session with no lot. */
  lot: fc.integer({ min: 0, max: 2 }),
  series: fc.array(seriesSpec, { minLength: 1, maxLength: 3 }),
  dropSession: fc.boolean(),
});

describe('web lot comparison against the phone', () => {
  it('is the same comparison for any sessions, lots and marks', async () => {
    await fc.assert(
      fc.property(
        fc.array(sessionSpec, { minLength: 1, maxLength: 5 }),
        fc.boolean(),
        (sessions, dropLot) => {
          const db = createTestDb();
          const lots = [
            createAmmoLot(db, { label: 'Lot A' }),
            createAmmoLot(db, { label: 'Lot B' }),
          ];
          sessions.forEach((spec, index) => {
            const session = createSession(db, {
              name: `S${index}`,
              type: 'training',
              disciplineId: 'spsf-precision',
              ammoLotId: lots[spec.lot]?.id ?? null,
              startedAt: `2026-10-01T${String(index).padStart(2, '0')}:00:00.000Z`,
            });
            let sighterUsed = false;
            spec.series.forEach((item, position) => {
              // One sighter series per section.
              const isSighter = item.isSighter && !sighterUsed;
              sighterUsed ||= isSighter;
              const row = addSeries(db, {
                sessionId: session.id,
                position: position + 1,
                isSighter,
              });
              saveSeriesMarks(
                db,
                row.id,
                item.marks.map((m) => ({
                  xMm: m.x,
                  yMm: m.y,
                  caliberMm: 9,
                  valueTenths: m.value,
                  isInnerTen: false,
                })),
              );
              if (item.dropSeries) softDeleteSeries(db, row.id);
            });
            if (spec.dropSession) softDeleteSession(db, session.id);
          });
          // A deleted lot still owns its series; both apps then show its id.
          if (dropLot) softDeleteAmmoLot(db, lots[0]!.id);

          expect(lotComparison(pulled(db))).toEqual(phone(db));
        },
      ),
      { numRuns: 25 },
    );
  }, 30_000);

  it('names each lot, ranks the better one first and carries its group', () => {
    const db = createTestDb();
    for (const [label, value] of [
      ['Plinking', 80],
      ['Match', 100],
    ] as const) {
      const lot = createAmmoLot(db, { label });
      const session = createSession(db, {
        name: label,
        type: 'training',
        disciplineId: 'spsf-precision',
        ammoLotId: lot.id,
        startedAt: '2026-10-01T10:00:00.000Z',
      });
      const row = addSeries(db, { sessionId: session.id, position: 1 });
      saveSeriesMarks(
        db,
        row.id,
        [0, 10].map((x) => ({
          xMm: x,
          yMm: 0,
          caliberMm: 9,
          valueTenths: value,
          isInnerTen: false,
        })),
      );
    }

    const web = lotComparison(pulled(db));
    expect(web.rows.map((row) => row.label)).toEqual(['Match', 'Plinking']);
    expect(web.rows.map((row) => row.meanExtremeSpreadMm)).toEqual([10, 10]);
    expect(web.headToHead?.verdict).toBe('insufficient-data');
    expect(web).toEqual(phone(db));
  });
});
