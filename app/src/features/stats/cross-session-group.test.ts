// docs/specs/sync-shot-marks-spec.md S12: the pure cross-session group the
// phone and the web both run. Synthetic marks only.
import { analyzeGroup, requireTargetFace } from '@shotledger/shared';

import { crossSessionGroup, type CrossSessionMarks } from './cross-session-group';

const PRECISION_FACE = 'spsf-pistol-25m-precision';
const MILSNABB_FACE = 'spsf-snabbskjutning-25m';

let n = 0;
function session(
  disciplineId: string,
  startedAt: string,
  marks: [number, number][],
  seriesPosition = 1,
): CrossSessionMarks {
  n += 1;
  return {
    sessionId: `s${n}`,
    startedAt,
    disciplineId,
    programId: null,
    marks: marks.map(([xMm, yMm]) => ({ seriesPosition, xMm, yMm, caliberMm: 9 })),
  };
}

const FIVE: [number, number][] = [
  [1, 2],
  [-3, 4],
  [5, -6],
  [0, 0],
  [2.5, 1.5],
];

describe('crossSessionGroup', () => {
  it('is null without sessions, or with none in scope', () => {
    expect(crossSessionGroup([], null, null, null)).toBeNull();
    const one = session('spsf-precision', '2026-10-01T10:00:00.000Z', FIVE);
    expect(crossSessionGroup([one], '2026-10-02', null, null)).toBeNull();
    expect(crossSessionGroup([one], null, '2026-09-30', null)).toBeNull();
    expect(crossSessionGroup([one], null, null, 'spsf-milsnabb')).toBeNull();
  });

  it('pools every mark in scope on one face, with its analysis and session count', () => {
    const a = session('spsf-precision', '2026-10-01T10:00:00.000Z', FIVE.slice(0, 3));
    const b = session('spsf-precision', '2026-10-02T10:00:00.000Z', FIVE.slice(3));
    const group = crossSessionGroup([a, b], null, null, null)!;
    const marks = FIVE.map(([xMm, yMm]) => ({ xMm, yMm, caliberMm: 9 }));
    expect(group).toEqual({
      target: requireTargetFace(PRECISION_FACE),
      disciplineId: 'spsf-precision',
      sessionCount: 2,
      marks,
      analysis: analyzeGroup(marks),
      hint: { kind: 'sample', shotCount: 5 },
    });
  });

  it('counts the period in local days, both ends inclusive', () => {
    // 23:30 UTC on 30 Sep is 1 Oct in Stockholm.
    const late = session('spsf-precision', '2026-09-30T23:30:00.000Z', FIVE);
    expect(crossSessionGroup([late], '2026-10-01', '2026-10-01', null)?.sessionCount).toBe(1);
    expect(crossSessionGroup([late], '2026-09-30', '2026-09-30', null)).toBeNull();
  });

  it('keeps only the chosen discipline when one is set', () => {
    const p = session('spsf-precision', '2026-10-01T10:00:00.000Z', FIVE);
    const m = session('spsf-milsnabb', '2026-10-01T11:00:00.000Z', FIVE.slice(0, 2));
    const group = crossSessionGroup([p, m], null, null, 'spsf-milsnabb')!;
    expect(group.disciplineId).toBe('spsf-milsnabb');
    expect(group.target.id).toBe(MILSNABB_FACE);
    expect(group.marks).toHaveLength(2);
  });

  it('pools the busiest discipline and face, never a mix', () => {
    const p = session('spsf-precision', '2026-10-01T10:00:00.000Z', FIVE.slice(0, 2));
    const m = session('spsf-milsnabb', '2026-10-01T11:00:00.000Z', FIVE);
    const group = crossSessionGroup([p, m], null, null, null)!;
    expect(group.disciplineId).toBe('spsf-milsnabb');
    expect(group.sessionCount).toBe(1);
    expect(group.marks).toHaveLength(5);
  });

  it('leaves out marks on a face this build cannot resolve', () => {
    const unknown = session('no-such-discipline', '2026-10-01T10:00:00.000Z', FIVE);
    expect(crossSessionGroup([unknown], null, null, null)).toBeNull();
  });

  it('gives a coaching hint from ten marks on', () => {
    const ten = [...FIVE, ...FIVE.map(([x, y]) => [x + 1, y - 1] as [number, number])];
    const group = crossSessionGroup(
      [session('spsf-precision', '2026-10-01T10:00:00.000Z', ten)],
      null,
      null,
      null,
    )!;
    expect(group.hint?.kind).not.toBe('sample');
  });
});
