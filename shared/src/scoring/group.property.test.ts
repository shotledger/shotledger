import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { CALIBER_MM } from '../target-scoring/score';
import { SPSF_PISTOL_25M_PRECISION } from '../target-scoring/targets';
import type { GroupPoint } from './group';
import { analyzeGroup, analyzePointsLost, estimateCircularSpread } from './group';

/** Coordinates a real target can hold, kept well inside float precision. */
const coord = fc.double({ min: -600, max: 600, noNaN: true, noDefaultInfinity: true });
const points = fc.array(fc.record({ xMm: coord, yMm: coord }), { minLength: 1, maxLength: 40 });

const CALIBER_22 = CALIBER_MM['.22'] as number;
const FACE = SPSF_PISTOL_25M_PRECISION;
const marks = fc
  .array(fc.record({ xMm: coord, yMm: coord }), { minLength: 1, maxLength: 40 })
  .map((ps) => ps.map((p) => ({ ...p, caliberMm: CALIBER_22 })));

function require_(points: readonly GroupPoint[]) {
  const result = analyzeGroup(points);
  if (!result) throw new Error('expected a non-null analysis for a non-empty group');
  return result;
}

describe('analyzeGroup properties', () => {
  it('GP1: translating the group shifts the MPI and leaves the spread alone', async () => {
    await fc.assert(
      fc.property(points, coord, coord, (ps, dx, dy) => {
        const base = require_(ps);
        const moved = require_(ps.map((p) => ({ xMm: p.xMm + dx, yMm: p.yMm + dy })));
        expect(moved.mpiMm.xMm).toBeCloseTo(base.mpiMm.xMm + dx, 6);
        expect(moved.mpiMm.yMm).toBeCloseTo(base.mpiMm.yMm + dy, 6);
        expect(moved.meanRadiusMm).toBeCloseTo(base.meanRadiusMm, 6);
        expect(moved.extremeSpreadMm).toBeCloseTo(base.extremeSpreadMm, 6);
      }),
    );
  });

  it('GP2: rotating the group about the origin leaves the spread alone', async () => {
    await fc.assert(
      fc.property(points, fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }), (ps, th) => {
        const cos = Math.cos(th);
        const sin = Math.sin(th);
        const base = require_(ps);
        const spun = require_(
          ps.map((p) => ({ xMm: p.xMm * cos - p.yMm * sin, yMm: p.xMm * sin + p.yMm * cos })),
        );
        expect(spun.meanRadiusMm).toBeCloseTo(base.meanRadiusMm, 6);
        expect(spun.extremeSpreadMm).toBeCloseTo(base.extremeSpreadMm, 6);
      }),
    );
  });

  it('GP3: scaling the group scales both spread measures by the same factor', async () => {
    await fc.assert(
      fc.property(points, fc.double({ min: 0.01, max: 100, noNaN: true }), (ps, k) => {
        const base = require_(ps);
        const scaled = require_(ps.map((p) => ({ xMm: p.xMm * k, yMm: p.yMm * k })));
        expect(scaled.meanRadiusMm).toBeCloseTo(base.meanRadiusMm * k, 6);
        expect(scaled.extremeSpreadMm).toBeCloseTo(base.extremeSpreadMm * k, 6);
      }),
    );
  });

  it('GP4: the analysis does not depend on the order of the shots', async () => {
    const pointsAndPermutation = points.chain((ps) =>
      fc.tuple(
        fc.constant(ps),
        fc.shuffledSubarray([...ps.keys()], { minLength: ps.length, maxLength: ps.length }),
      ),
    );
    await fc.assert(
      fc.property(pointsAndPermutation, ([ps, order]) => {
        const base = require_(ps);
        const shuffled = require_(order.map((i) => ps[i]!));
        expect(shuffled.mpiMm.xMm).toBeCloseTo(base.mpiMm.xMm, 9);
        expect(shuffled.mpiMm.yMm).toBeCloseTo(base.mpiMm.yMm, 9);
        expect(shuffled.meanRadiusMm).toBeCloseTo(base.meanRadiusMm, 9);
        expect(shuffled.extremeSpreadMm).toBeCloseTo(base.extremeSpreadMm, 9);
      }),
    );
  });

  it('GP5: mean radius never exceeds extreme spread', async () => {
    await fc.assert(
      fc.property(points, (ps) => {
        const result = require_(ps);
        expect(result.meanRadiusMm).toBeLessThanOrEqual(result.extremeSpreadMm + 1e-9);
      }),
    );
  });
});

describe('analyzePointsLost properties', () => {
  it('PP1: points lost to size is never negative (spec §9.1)', async () => {
    await fc.assert(
      fc.property(marks, (ms) => {
        const result = analyzePointsLost(ms, FACE);
        if (!result) throw new Error('expected a non-null analysis for a non-empty group');
        expect(result.pointsLostToSize).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it('PP2: translating the group leaves recenteredScore unchanged (spec §9.3 PL8)', async () => {
    await fc.assert(
      fc.property(marks, coord, coord, (ms, dx, dy) => {
        const base = analyzePointsLost(ms, FACE);
        const moved = analyzePointsLost(
          ms.map((m) => ({ ...m, xMm: m.xMm + dx, yMm: m.yMm + dy })),
          FACE,
        );
        expect(moved?.recenteredScore).toBe(base?.recenteredScore);
      }),
    );
  });
});

// docs/specs/957-cep50-r95-spec.md, P1–P6.
const series = fc.array(fc.record({ xMm: coord, yMm: coord }), { minLength: 2, maxLength: 12 });
const lotSeries = fc.array(series, { minLength: 1, maxLength: 6 });

function spread(groups: readonly (readonly GroupPoint[])[]) {
  const result = estimateCircularSpread(groups);
  if (!result) throw new Error('expected an estimate for groups of two or more marks');
  return result;
}

function expectSameSpread(
  a: ReturnType<typeof spread>,
  b: ReturnType<typeof spread>,
  tolerance: number,
) {
  for (const key of ['sigmaMm', 'cep50Mm', 'r95Mm'] as const) {
    expect(Math.abs(a[key] - b[key])).toBeLessThanOrEqual(tolerance * Math.max(1, a[key]));
  }
  expect(a.shotCount).toBe(b.shotCount);
  expect(a.groupCount).toBe(b.groupCount);
}

describe('estimateCircularSpread properties', () => {
  it('P1: translating any series leaves the result unchanged', async () => {
    await fc.assert(
      fc.property(lotSeries, fc.nat(), coord, coord, (groups, pick, dx, dy) => {
        const i = pick % groups.length;
        const moved = groups.map((g, j) =>
          j === i ? g.map((p) => ({ xMm: p.xMm + dx, yMm: p.yMm + dy })) : g,
        );
        expectSameSpread(spread(groups), spread(moved), 1e-9);
      }),
    );
  });

  it('P2: rotating any series about any point leaves the result unchanged', async () => {
    await fc.assert(
      fc.property(
        lotSeries,
        fc.nat(),
        fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
        coord,
        coord,
        (groups, pick, angle, cx, cy) => {
          const i = pick % groups.length;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const rotated = groups.map((g, j) =>
            j === i
              ? g.map((p) => ({
                  xMm: cx + (p.xMm - cx) * cos - (p.yMm - cy) * sin,
                  yMm: cy + (p.xMm - cx) * sin + (p.yMm - cy) * cos,
                }))
              : g,
          );
          expectSameSpread(spread(groups), spread(rotated), 1e-9);
        },
      ),
    );
  });

  it('P3: scaling every coordinate by λ scales sigma, CEP50 and R95 by λ', async () => {
    await fc.assert(
      fc.property(lotSeries, fc.double({ min: 0.01, max: 100, noNaN: true }), (groups, lambda) => {
        const base = spread(groups);
        const scaled = spread(
          groups.map((g) => g.map((p) => ({ xMm: p.xMm * lambda, yMm: p.yMm * lambda }))),
        );
        for (const key of ['sigmaMm', 'cep50Mm', 'r95Mm'] as const) {
          expect(Math.abs(scaled[key] - base[key] * lambda)).toBeLessThanOrEqual(
            1e-9 * Math.max(1, base[key] * lambda),
          );
        }
      }),
    );
  });

  it('P4: reordering the series, or the marks within one, leaves the result unchanged', async () => {
    await fc.assert(
      fc.property(lotSeries, (groups) => {
        const reordered = [...groups].reverse().map((g) => [...g].reverse());
        expectSameSpread(spread(groups), spread(reordered), 1e-9);
      }),
    );
  });

  it('P5: R95/CEP50 and CEP50/sigma are the Rayleigh constants', async () => {
    await fc.assert(
      fc.property(lotSeries, (groups) => {
        const result = spread(groups);
        fc.pre(result.sigmaMm > 1e-6);
        expect(result.r95Mm / result.cep50Mm).toBeCloseTo(Math.sqrt(Math.log(20) / Math.log(2)), 9);
        expect(result.cep50Mm / result.sigmaMm).toBeCloseTo(Math.sqrt(2 * Math.log(2)), 9);
      }),
    );
  });

  it('P6: every figure is finite and not negative', async () => {
    await fc.assert(
      fc.property(lotSeries, (groups) => {
        const result = spread(groups);
        for (const value of [result.sigmaMm, result.cep50Mm, result.r95Mm]) {
          expect(Number.isFinite(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
        }
      }),
    );
  });
});
