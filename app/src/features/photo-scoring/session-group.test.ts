// docs/specs/sync-shot-marks-spec.md §3.5: the pure Group view figures the
// phone and the web both run. Synthetic marks only.
import { analyzeGroup, analyzePointsLost, getTargetFace } from '@shotledger/shared';

import { sessionGroup, type GroupMark } from './session-group';

const mark = (seriesPosition: number, xMm: number, yMm: number): GroupMark => ({
  seriesPosition,
  xMm,
  yMm,
  caliberMm: 9,
  valueTenths: 100,
  isInnerTen: false,
});

describe('sessionGroup', () => {
  it('is null without marks', () => {
    expect(sessionGroup([], 'spsf-precision', null)).toBeNull();
  });

  it('is null when the discipline names no face this build carries', () => {
    expect(sessionGroup([mark(1, 0, 0)], 'no-such-discipline', null)).toBeNull();
  });

  it('analyses the marks on the session face', () => {
    const marks = [mark(1, 1, 2), mark(1, -3, 4), mark(2, 5, -6)];
    const target = getTargetFace('spsf-pistol-25m-precision')!;
    expect(sessionGroup(marks, 'spsf-precision', null)).toEqual({
      marks,
      analysis: analyzeGroup(marks.map((m) => ({ xMm: m.xMm, yMm: m.yMm }))),
      pointsLost: analyzePointsLost(marks, target),
      target,
    });
  });
});
