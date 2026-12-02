// The web's Ammunition list (#959) restates the phone's `listAmmoLots` and
// `getAmmoLotUsage` over the pulled rows (web/src/firearms/ammo.ts). These seed
// the phone's real schema through its own query functions, hand the rows to
// the web as the phone pushes them, and check the web lists the same lots in
// the same order with the same usage.
import { APPLY_ORDER } from '@shotledger/shared';
import { beforeEach, describe, expect, it } from 'vitest';

import { ammoLotsList, type AmmoTables } from '../../../../web/src/firearms/ammo';
import { createTestDb } from '../test-db';
import type { Database } from '../types';
import { createAmmoLot, listAmmoLots, softDeleteAmmoLot } from './ammo-lots';
import { getAmmoLotUsage } from './ammo-usage';
import { addStation } from './falt';
import { setSessionExtraRounds } from './round-count';
import { addSeries } from './series';
import { createSession, softDeleteSession } from './sessions';
import { addShot, softDeleteShot } from './shots';
import { readRowSync, SYNC_TABLES } from './sync-store';

type Row = Record<string, unknown>;

/** expo-sqlite binds a boolean as 1/0; the wire carries what the phone pushes. */
const asBound = (payload: unknown): Row =>
  Object.fromEntries(
    Object.entries(payload as Row).map(([key, value]) => [
      key,
      typeof value === 'boolean' ? Number(value) : value,
    ]),
  );

/** What the web pulls: every synced row as the phone pushes it, soft-deleted ones included. */
function pulled(db: Database): AmmoTables {
  const tables = {} as Record<string, Map<string, Row>>;
  for (const tableName of APPLY_ORDER) {
    const table = new Map<string, Row>();
    for (const { id } of db.select().from(SYNC_TABLES[tableName]).all() as { id: string }[]) {
      table.set(id, asBound(readRowSync(db, tableName, id)!.payload));
    }
    tables[tableName] = table;
  }
  return tables as unknown as AmmoTables;
}

let db: Database;

function session(ammoLotId: string, disciplineId = 'spsf-precision') {
  return createSession(db, {
    name: 'S',
    type: 'training',
    disciplineId,
    ammoLotId,
    startedAt: '2026-05-16T10:00:00.000Z',
  }).id;
}

function shots(sessionId: string, count: number) {
  const series = addSeries(db, { sessionId, position: 1 });
  return Array.from({ length: count }, (_, i) =>
    addShot(db, { seriesId: series.id, position: i + 1, valueTenths: 100 }),
  );
}

beforeEach(() => {
  db = createTestDb();
});

describe('ammoLotsList (web) against the phone', () => {
  it('lists the same live lots, in the same order, with the same usage', () => {
    // Out of label order, and a lowercase label, which BINARY sorts last.
    const b = createAmmoLot(db, { label: 'SK Match', quantity: 500 });
    const a = createAmmoLot(db, {
      label: '9 mm handload',
      quantity: 100,
      isHandload: true,
      bulletMake: 'H&N',
      bulletWeightGr: 124,
      powder: 'N320',
      powderChargeGr: 4.1,
    });
    const c = createAmmoLot(db, { label: 'fiocchi', quantity: null });
    const gone = createAmmoLot(db, { label: 'Gone', quantity: 50 });
    softDeleteAmmoLot(db, gone.id);

    const s1 = session(a.id);
    const s1Shots = shots(s1, 10);
    softDeleteShot(db, s1Shots[0]!.id);
    const s2 = session(a.id);
    setSessionExtraRounds(db, s2, 25);
    shots(session(a.id), 7);
    const deleted = session(a.id);
    shots(deleted, 4);
    softDeleteSession(db, deleted);
    const falt = session(b.id, 'spsf-falt');
    addStation(db, { sessionId: falt, position: 1, hits: 5, figuresHit: 3 });
    addStation(db, { sessionId: falt, position: 2, hits: 6, figuresHit: 2 });

    const phone = listAmmoLots(db).map((lot) => ({
      id: lot.id,
      label: lot.label,
      quantity: lot.quantity,
      isHandload: lot.isHandload === 1,
      bulletMake: lot.bulletMake,
      bulletModel: lot.bulletModel,
      bulletWeightGr: lot.bulletWeightGr,
      powder: lot.powder,
      powderChargeGr: lot.powderChargeGr,
      ...getAmmoLotUsage(db, lot.id),
    }));

    expect(ammoLotsList(pulled(db))).toEqual(phone);
    expect(phone.map((row) => row.label)).toEqual(['9 mm handload', 'SK Match', 'fiocchi']);
    expect(phone[0]).toMatchObject({ sessionCount: 3, shotCount: 9 + 25 + 7 });
    expect(phone[2]).toMatchObject({ id: c.id, sessionCount: 0, shotCount: 0 });
  });
});
