import { describe, expect, it } from 'vitest';

import type { StatsSeries } from '../scoring/stats';
import { RECAP_RECENT_SIZE, sessionRecap, type RecapSession } from './recap';

const session = (id: string, day: number, extra: Partial<RecapSession> = {}): RecapSession => ({
  id,
  disciplineId: 'spsf-precision',
  programId: null,
  weaponGroup: 'C',
  startedAt: `2026-10-${String(day).padStart(2, '0')}T10:00:00.000Z`,
  decimalScoring: 0,
  seriesLength: null,
  ...extra,
});

let nextId = 0;
/** One series of `sessionId` whose shots add up to `points` (five shots, the remainder on the first). */
const series = (
  sessionId: string,
  points: number,
  extra: Partial<StatsSeries> = {},
): StatsSeries => {
  const each = Math.floor(points / 5);
  const shots = [points - each * 4, each, each, each, each].map((value) => ({
    valueTenths: value * 10,
    isInnerTen: false,
  }));
  return {
    id: `s${nextId++}`,
    sessionId,
    startedAt: '',
    disciplineId: 'spsf-precision',
    isSighter: false,
    isFinal: false,
    shots,
    ...extra,
  };
};

/** `count` scored series of `points` each. */
const seriesOf = (sessionId: string, count: number, points: number) =>
  Array.from({ length: count }, () => series(sessionId, points));

describe('sessionRecap', () => {
  it('compares the total with the earlier comparable sessions', () => {
    const sessions = [session('a', 1), session('b', 2), session('now', 3)];
    const rows = [...seriesOf('a', 2, 45), ...seriesOf('b', 2, 48), ...seriesOf('now', 2, 47)];
    expect(sessionRecap(sessions, rows, 'now')).toEqual({
      totalTenths: 940,
      decimalScoring: false,
      recent: { sessionCount: 2, meanTenths: 930 },
      record: { sessionId: 'b', startedAt: sessions[1]!.startedAt, totalTenths: 960 },
    });
  });

  it('averages only the last RECAP_RECENT_SIZE, while the record looks at all', () => {
    const totals = [50, 40, 41, 42, 43, 44];
    const sessions = [...totals.map((_, i) => session(`e${i}`, i + 1)), session('now', 20)];
    const rows = [...totals.map((points, i) => series(`e${i}`, points)), series('now', 45)];
    const recap = sessionRecap(sessions, rows, 'now')!;
    expect(RECAP_RECENT_SIZE).toBe(5);
    expect(recap.recent).toEqual({ sessionCount: 5, meanTenths: 420 });
    expect(recap.record.sessionId).toBe('e0');
    expect(recap.record.totalTenths).toBe(500);
  });

  it('keeps the earliest of tied records, and orders same-time sessions by id', () => {
    const sessions = [session('b', 1), session('a', 1), session('c', 2), session('now', 3)];
    const rows = [series('a', 48), series('b', 48), series('c', 48), series('now', 40)];
    expect(sessionRecap(sessions, rows, 'now')!.record.sessionId).toBe('a');
  });

  it('looks only backwards: a later session is no part of an older recap', () => {
    const sessions = [session('a', 1), session('now', 2), session('later', 3), session('same', 2)];
    const rows = [series('a', 40), series('now', 45), series('later', 50), series('same', 49)];
    const recap = sessionRecap(sessions, rows, 'now')!;
    expect(recap.recent.sessionCount).toBe(1);
    expect(recap.record.totalTenths).toBe(400);
  });

  it('is null with no comparable earlier session', () => {
    expect(sessionRecap([session('now', 1)], [series('now', 45)], 'now')).toBeNull();
  });

  it('is null for an unknown session or one with nothing scored', () => {
    const sessions = [session('a', 1), session('now', 2)];
    const sighter = series('now', 45, { isSighter: true });
    const blank = series('now', 0, { shots: [] });
    expect(sessionRecap(sessions, [series('a', 40)], 'missing')).toBeNull();
    expect(sessionRecap(sessions, [series('a', 40), sighter, blank], 'now')).toBeNull();
  });

  it('is null for a hits discipline', () => {
    const falt = { disciplineId: 'spsf-falt' };
    const sessions = [session('a', 1, falt), session('now', 2, falt)];
    expect(sessionRecap(sessions, [series('a', 4), series('now', 5)], 'now')).toBeNull();
  });

  it.each([
    ['discipline', { disciplineId: 'spsf-milsnabb' }],
    ['match format', { programId: 'spsf-precision' }],
    ['weapon group', { weaponGroup: 'A' }],
    ['scoring mode', { decimalScoring: 1 }],
    ['series length', { seriesLength: 10 }],
  ])('skips a session of another %s', (_name, extra: Partial<RecapSession>) => {
    const sessions = [session('other', 1, extra), session('match', 2), session('now', 3)];
    const rows = [series('other', 50), series('match', 40), series('now', 45)];
    const recap = sessionRecap(sessions, rows, 'now')!;
    expect(recap.recent.sessionCount).toBe(1);
    expect(recap.record.sessionId).toBe('match');
  });

  it('skips a session with another number of series, main round or final', () => {
    const sessions = [
      session('fewer', 1),
      session('final', 2),
      session('match', 3),
      session('now', 4),
    ];
    const rows = [
      ...seriesOf('fewer', 1, 50),
      series('final', 50),
      series('final', 50, { isFinal: true }),
      ...seriesOf('match', 2, 40),
      ...seriesOf('now', 2, 45),
    ];
    const recap = sessionRecap(sessions, rows, 'now')!;
    expect(recap.recent.sessionCount).toBe(1);
    expect(recap.record.sessionId).toBe('match');
  });

  it('skips a session with a series saved short, and compares it with one short the same way', () => {
    const sessions = [
      session('short', 1),
      session('full', 2),
      session('now', 3),
      session('alsoShort', 4),
    ];
    const four = (id: string) =>
      series(id, 36, {
        shots: Array.from({ length: 4 }, () => ({ valueTenths: 90, isInnerTen: false })),
      });
    const rows = [four('short'), series('full', 40), series('now', 45), four('alsoShort')];
    expect(sessionRecap(sessions, rows, 'now')!.record.sessionId).toBe('full');
    expect(sessionRecap(sessions, rows, 'alsoShort')!.record.sessionId).toBe('short');
  });

  it('counts sighters and empty series out of the series count and the total', () => {
    const sessions = [session('a', 1), session('now', 2)];
    const rows = [
      series('a', 40),
      series('a', 49, { isSighter: true }),
      series('now', 45),
      series('now', 0, { shots: [] }),
    ];
    const recap = sessionRecap(sessions, rows, 'now')!;
    expect(recap.totalTenths).toBe(450);
    expect(recap.record.totalTenths).toBe(400);
  });

  it('counts a stored total (an import) as a series', () => {
    const sessions = [session('import', 1), session('now', 2)];
    const imported = series('import', 0, {
      shots: [],
      totalOverride: { tenths: 470, shotCount: 5 },
    });
    const recap = sessionRecap(sessions, [imported, series('now', 45)], 'now')!;
    expect(recap.record.totalTenths).toBe(470);
  });

  it('resolves shots per series as the session detail does', () => {
    // A match format decides over the stored length; free format falls back to the discipline's 5.
    const format = { programId: 'spsf-precision' };
    const sessions = [
      session('formatTen', 1, { ...format, seriesLength: 10 }),
      session('formatNow', 2, format),
      session('freeFive', 3, { seriesLength: 5 }),
      session('freeNow', 4),
    ];
    const rows = [
      series('formatTen', 40),
      series('formatNow', 45),
      series('freeFive', 41),
      series('freeNow', 46),
    ];
    expect(sessionRecap(sessions, rows, 'formatNow')!.record.sessionId).toBe('formatTen');
    expect(sessionRecap(sessions, rows, 'freeNow')!.record.sessionId).toBe('freeFive');
  });

  it('reports the scoring mode, and an unknown discipline still compares', () => {
    const decimal = { decimalScoring: 1, disciplineId: 'unknown' };
    const sessions = [session('a', 1, decimal), session('now', 2, decimal)];
    const recap = sessionRecap(sessions, [series('a', 40), series('now', 45)], 'now')!;
    expect(recap.decimalScoring).toBe(true);
  });
});
