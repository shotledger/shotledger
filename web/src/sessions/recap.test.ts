import { describe, expect, it } from 'vitest';

import { recapFor, savedSessionId } from './recap';

type Row = Record<string, unknown>;
const rows = (...list: Row[]) => new Map(list.map((row) => [String(row.id), row]));

const session = (id: string, startedAt: string, extra: Row = {}): Row => ({
  id,
  discipline_id: 'spsf-precision',
  program_id: null,
  weapon_group: 'C',
  started_at: startedAt,
  decimal_scoring: 0,
  series_length: null,
  deleted_at: null,
  ...extra,
});
const series = (id: string, sessionId: string, extra: Row = {}): Row => ({
  id,
  session_id: sessionId,
  position: 1,
  is_sighter: 0,
  is_final: 0,
  is_total_override: 0,
  total_override_tenths: null,
  total_override_shot_count: null,
  deleted_at: null,
  ...extra,
});
let shotId = 0;
const shotsOf = (seriesId: string, values: number[]): Row[] =>
  values.map((value, index) => ({
    id: `shot-${(shotId += 1)}`,
    series_id: seriesId,
    position: index + 1,
    value_tenths: value,
    is_inner_ten: 0,
    deleted_at: null,
  }));

describe('recapFor', () => {
  const tables = {
    sessions: rows(
      session('a', '2026-10-01T10:00:00Z'),
      session('b', '2026-10-02T10:00:00Z'),
      session('gone', '2026-10-03T10:00:00Z', { deleted_at: '2026-10-04T10:00:00Z' }),
      session('now', '2026-10-05T10:00:00Z'),
    ),
    series: rows(
      series('a1', 'a'),
      series('b1', 'b', {
        is_total_override: 1,
        total_override_tenths: 480,
        total_override_shot_count: 5,
      }),
      series('g1', 'gone'),
      series('n1', 'now'),
      series('x1', 'now', { deleted_at: '2026-10-05T11:00:00Z' }),
    ),
    shots: rows(
      ...shotsOf('a1', [90, 90, 90, 90, 90]),
      ...shotsOf('g1', [100, 100, 100, 100, 100]),
      ...shotsOf('n1', [100, 90, 90, 90, 90]),
      ...shotsOf('x1', [100, 100, 100, 100, 100]),
    ),
  };

  it('reads the live rows as the phone reads its tables', () => {
    expect(recapFor(tables, 'now')).toEqual({
      totalTenths: 460,
      decimalScoring: false,
      recent: { sessionCount: 2, meanTenths: 465 },
      record: { sessionId: 'b', startedAt: '2026-10-02T10:00:00Z', totalTenths: 480 },
    });
  });

  it('is null with no session to read', () => {
    expect(recapFor(tables, null)).toBeNull();
  });

  it('takes a wire row without the optional columns as unset', () => {
    const sparse = (id: string, startedAt: string): Row => ({
      id,
      discipline_id: 'spsf-precision',
      started_at: startedAt,
      deleted_at: null,
    });
    const recap = recapFor(
      {
        sessions: rows(
          sparse('a', '2026-10-01T10:00:00Z'),
          session('now', '2026-10-05T10:00:00Z', { weapon_group: null }),
        ),
        series: rows(series('a1', 'a'), series('n1', 'now')),
        shots: rows(...shotsOf('a1', [80]), ...shotsOf('n1', [90])),
      },
      'now',
    );
    expect(recap?.record.sessionId).toBe('a');
  });
});

describe('savedSessionId', () => {
  it('is the sessions change, else null', () => {
    expect(
      savedSessionId([
        { tableName: 'series', rowId: 's1' },
        { tableName: 'sessions', rowId: 'x' },
      ]),
    ).toBe('x');
    expect(savedSessionId([{ tableName: 'series', rowId: 's1' }])).toBeNull();
    expect(savedSessionId(undefined)).toBeNull();
  });
});
