// What a read leaves behind on the phone's driver (#1001). expo-sqlite steps a
// statement once on execute and Drizzle never finalizes it, so one that is not
// stepped to the end stays in progress, and `VACUUM INTO` (backup, and the
// backup restore writes first) then fails. The other tests run Drizzle over
// better-sqlite3, which resets after every read and cannot show this.
import type { ChangeRow } from '@shotledger/shared';
import SQLite from 'better-sqlite3';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite/driver';
import { describe, expect, it } from 'vitest';

import { enableForeignKeys } from './foreign-keys';
import { addSeries } from './queries/series';
import { createSession } from './queries/sessions';
import { createSyncStore, readRowSync, sweepOrphanRows } from './queries/sync-store';
import * as schema from './schema';
import { createTestDb } from './test-db';
import type { Database } from './types';

/** better-sqlite3 behind the statement calls Drizzle's expo-sqlite session makes. */
function expoLike(raw: SQLite.Database) {
  return {
    prepareSync(source: string) {
      const statement = raw.prepare(source);
      let open: IterableIterator<unknown> | null = null;
      const execute = (params: unknown[], asArrays: boolean) => {
        // Executing resets; nothing else does.
        open?.return?.();
        open = null;
        if (!statement.reader) {
          const { changes, lastInsertRowid } = statement.run(...params);
          return { changes, lastInsertRowId: lastInsertRowid, getAllSync: () => [] };
        }
        const rows = statement.raw(asArrays).iterate(...params);
        const first = rows.next();
        if (!first.done) open = rows;
        return {
          getFirstSync: () => (first.done ? null : first.value),
          getAllSync: () => {
            const all: unknown[] = [];
            for (let next = first; !next.done; next = rows.next()) all.push(next.value);
            open = null;
            return all;
          },
        };
      };
      return {
        executeSync: (params: unknown[]) => execute(params, false),
        executeForRawResultSync: (params: unknown[]) => execute(params, true),
      };
    },
  };
}

function over(raw: SQLite.Database) {
  const client = expoLike(raw) as unknown as Parameters<typeof drizzle>[0];
  const db = drizzle(client, { schema }) as unknown as Database;
  const vacuum = () => raw.exec(`VACUUM INTO ':memory:'`);
  return { db, vacuum };
}

const open = () => over(new SQLite(':memory:'));

/** A series of one session, written through better-sqlite3 before the switch. */
function seeded(options: { foreignKeys?: boolean } = {}) {
  const source = createTestDb(options);
  const session = createSession(source, {
    name: 'S',
    type: 'training',
    disciplineId: 'spsf-precision',
    startedAt: '2026-10-01T10:00:00.000Z',
  });
  const series = addSeries(source, { sessionId: session.id, position: 1 });
  return { source, sessionId: session.id, seriesId: series.id, ...over(source.$client) };
}

function pulled(
  source: Database,
  seriesId: string,
  patch: Record<string, unknown> = {},
): ChangeRow {
  const row = readRowSync(source, 'series', seriesId)!;
  return {
    tableName: 'series',
    rowId: seriesId,
    seq: 9,
    arrival: 9,
    deletedAt: null,
    updatedAt: '2026-10-09T10:00:00.000Z',
    payload: { ...(row.payload as object), ...patch },
  } as ChangeRow;
}

describe('statements left on the connection', () => {
  it('a raw .get() blocks VACUUM INTO', () => {
    const { db, vacuum } = open();
    db.get(sql`PRAGMA foreign_keys`);
    expect(vacuum).toThrow(/busy/);
  });

  it('opening the database leaves VACUUM INTO possible', () => {
    const { db, vacuum } = open();
    enableForeignKeys(db);
    expect(vacuum).not.toThrow();
  });

  // The sync store reads raw SQL in three places; each leaves a row behind
  // only when it finds one.
  it('applying a pulled row whose parent is here leaves VACUUM INTO possible', async () => {
    const { source, db, seriesId, vacuum } = seeded();
    await createSyncStore(db).applyChanges([pulled(source, seriesId, { position: 2 })]);
    expect(source.select().from(schema.series).get()!.position).toBe(2);
    expect(vacuum).not.toThrow();
  });

  it('holding a row whose parent is missing leaves VACUUM INTO possible', async () => {
    const { source, db, seriesId, vacuum } = seeded();
    await createSyncStore(db).applyChanges([pulled(source, seriesId, { session_id: 'missing' })]);
    // The row has a queued edit, so the local one stays and the held one goes (AP6).
    expect(source.select().from(schema.syncPendingRows).all()).toEqual([]);
    expect(vacuum).not.toThrow();
  });

  it('sweeping an orphan row leaves VACUUM INTO possible', () => {
    const { source, db, sessionId, seriesId, vacuum } = seeded({ foreignKeys: false });
    source.run(sql`DELETE FROM sync_outbox`);
    source.run(sql`DELETE FROM sessions WHERE id = ${sessionId}`);
    source.run(sql`DELETE FROM sync_outbox`);
    expect(sweepOrphanRows(db)).toBe(1);
    expect(source.select().from(schema.syncPendingRows).all()[0]!.rowId).toBe(seriesId);
    expect(vacuum).not.toThrow();
  });
});
