# CEP50 and R95 in the ammunition lot comparison — executable specification

> Old-coder SPEC for #957. Evidence report: `docs/specs/957-cep50-r95-evidence.md`
> (after code).
>
> **Approval status: approved by the maintainer on 2026-12-10** ("spec
> approved", in reply to the four decisions D1–D4), S1–S11, P1–P6 and M1–M4
> as written.

- **Tier: 2.** A new pure estimator in `shared/src/scoring/group.ts` and two
  new figures on one phone screen. No schema, sync or stored-data change.
- **Scope:**
  - shared: `estimateCircularSpread` in `shared/src/scoring/group.ts` (new);
    `cep50Mm` and `r95Mm` on `AmmoLotSummary` in
    `shared/src/ammo/lot-comparison.ts`;
  - phone: two rows, **CEP50** and **R95**, under **Group Size** in each lot
    card on Compare Lots (`app/src/app/ammo/compare.tsx`);
  - strings `ammo.compareCep50`, `ammo.compareR95` in
    `app/src/i18n/{en,sv}.json`;
  - `docs/manual/guides/statistics{,.sv}.md`: what the two figures mean;
  - tests: `shared/src/scoring/group.test.ts`,
    `shared/src/scoring/group.property.test.ts`,
    `shared/src/ammo/lot-comparison.test.ts`.
- **Setup plan:**
  - Tools to install: none.
  - Git: branch `feat/957-cep50-r95`; the spec is committed at approval, then
    one commit per RED→GREEN step; `git commit -s` with `Assisted-by:`.
  - Gauntlet: reused. `shared/src/scoring/*.ts` is already in
    `stryker.config.json`'s `mutate` list, so the 100% coverage threshold and
    Stryker apply to the estimator as they stand. Entry point `pnpm gauntlet`.
  - New dependencies: none. The Gamma ratio in D2 is a two-term recurrence,
    not a library.

## Decisions

**D1. Rayleigh estimate, not empirical percentiles.** The lot's photo-scored
series are 5–10 shots each. An empirical R95 of one 10-shot series is its
worst shot's distance, which is the same tail-sensitivity that makes extreme
spread misleading. The Rayleigh model estimates σ from every shot and gives
CEP50 = σ·√(2 ln 2) ≈ 1.17741 σ and R95 = σ·√(2 ln 20) ≈ 2.44775 σ.
_Rejected:_ empirical percentiles (unstable below ~100 shots, and R95 of
small groups is just the maximum); Rayleigh with an empirical fallback (two
methods behind one label, so two lots' numbers would not be comparable).

**D2. σ is pooled over the lot's series, each centred on its own MPI, with an
unbiasing correction.** For the series that have at least two marks
(`groupFigures`' existing rule): N marks in k series, residual
r = distance of a mark from its own series' MPI, ν = 2(N − k) degrees of
freedom (each series' MPI uses one per axis),
s = √(Σr² / ν), σ̂ = s / c₄(ν), c₄(ν) = √(2/ν) · Γ((ν+1)/2) / Γ(ν/2).
Centring each series on its own MPI is what the lot comparison already does
("pooling two sessions' marks into one cloud would measure zeroing drift,
not the load"). c₄ removes the downward bias of s: 0.959 for one 4-shot
series, 0.996 at ν = 58. _Rejected:_ the mean of per-series CEPs (each
series' estimate is noisy and the mean of noisy radii is biased); one cloud
of all marks (measures drift between sessions).

**D3. Shown wherever Group Size is shown, with no new threshold.** The same
gate as the existing group figures: at least one series with two or more
marks. Below that both rows show the dash. The lot card already prints the
sample size and the thin-data hint (`MIN_COMPARABLE_SHOTS`), and those cover
these rows too. _Rejected:_ a separate minimum shot count for CEP/R95 (a
third sample rule on one card).

**D4. Lot comparison only, not per series.** The group view of one series
keeps extreme spread and mean radius. A CEP from one 5-shot series is mostly
noise, and the issue's case for CEP/R95 is pooling across groups.
_Rejected:_ per-series CEP50/R95 in the session's group view.

No elliptical estimate: when horizontal and vertical spread differ clearly
(wind), the circular model is off. The manual says so.

## Scenarios

```gherkin
Feature: Circular spread of a lot's photo-scored series

  Scenario: S1 one series, a symmetric four-shot group
    Given one series with marks (1,0) (-1,0) (0,1) (0,-1) mm
    When  estimateCircularSpread runs
    Then  shotCount is 4, groupCount is 1
    And   sigmaMm is 0.8511, cep50Mm is 1.0021, r95Mm is 2.0832 (±0.0001)

  Scenario: S2 pooling two series centres each on its own MPI
    Given the series of S1
    And   a second series (12,10) (8,10) (10,12) (10,8) mm
    When  estimateCircularSpread runs on both
    Then  shotCount is 8, groupCount is 2
    And   sigmaMm is 1.3181, cep50Mm is 1.5520, r95Mm is 3.2265 (±0.0001)
    # As one cloud the same eight marks would give cep50Mm 6.5650:
    # the 14 mm between the two MPIs is not part of the load's spread.

  Scenario: S3 where a group sits on the target does not matter
    Given the series of S1 moved by (+50, -30) mm
    When  estimateCircularSpread runs
    Then  the result equals S1's

  Scenario: S4 a series with fewer than two marks is skipped
    Given a series with one mark (5,5) and the series of S1
    When  estimateCircularSpread runs
    Then  the result equals S1's (shotCount 4, groupCount 1)

  Scenario: S5 nothing to estimate
    Given no series, or only series with fewer than two marks
    When  estimateCircularSpread runs
    Then  it returns null

  Scenario: S6 the smallest group, two marks
    Given one series with marks (0,0) (2,0) mm
    When  estimateCircularSpread runs
    Then  sigmaMm is 1.1284, cep50Mm is 1.3286, r95Mm is 2.7620 (±0.0001)

  Scenario: S7 marks on top of each other
    Given one series with marks (3,3) (3,3) (3,3) mm
    When  estimateCircularSpread runs
    Then  sigmaMm, cep50Mm and r95Mm are 0

  Scenario: S8 a coordinate that is not finite
    Given a series containing (NaN, 0)
    When  estimateCircularSpread runs
    Then  it throws RangeError "group coordinates must be finite", as analyzeGroup does

  Scenario: S9 the lot summary carries the figures
    Given a lot with the two series of S2 as group samples
    When  summarizeAmmoLot runs
    Then  cep50Mm is 1.5520 and r95Mm is 3.2265 (±0.0001)
    And   groupSampleCount, meanExtremeSpreadMm and meanRadiusMm are unchanged

  Scenario: S10 a lot without photo-scored series
    Given a lot with series but no group samples
    When  summarizeAmmoLot runs
    Then  cep50Mm and r95Mm are null

  Scenario: S11 the phone shows the rows
    Given demo data with a photo-scored lot on Compare Lots
    When  the lot card renders
    Then  it shows "CEP50  x.x mm" and "R95  x.x mm" under Group Size
    And   a lot without photo-scored series shows the dash in both rows
```

**Properties** (`group.property.test.ts`, fast-check, synthetic points):

- P1 translating any series leaves the result unchanged;
- P2 rotating any series about any point leaves it unchanged (±1e-9);
- P3 scaling every coordinate by λ > 0 scales sigma, CEP50 and R95 by λ;
- P4 reordering the series, or the marks within one, leaves it unchanged;
- P5 r95Mm / cep50Mm = √(ln 20 / ln 2) ≈ 2.07892 whenever cep50Mm > 0, and
  cep50Mm / sigmaMm = √(2 ln 2);
- P6 every figure is finite and ≥ 0.

**c₄ check:** `c4(ν)` pinned against published values at ν = 1, 2, 3, 4, 6,
8, 58 (0.79788, 0.88623, 0.92132, 0.93999, 0.95937, 0.96931, 0.99570).

## Must NOT

- M1 change `analyzeGroup`, `meanExtremeSpreadMm`, `meanRadiusMm`,
  `groupSampleCount`, the ranking, the head-to-head or its verdict;
- M2 add a dependency, a schema change or a stored field. The figures are
  computed when the screen loads;
- M3 add help text on the phone explaining the figures (the manual does);
- M4 lower a coverage or mutation threshold.

## Out of scope, noted

The web app has no lot comparison at all. That gap predates this change and
is not widened by it; it belongs in its own issue.

## Revisions

- 2026-12-10, during GREEN: `c4(ν)` throws a `RangeError` for a ν that is not
  a positive integer (0, negative, fractional, NaN), tested as **C4b**. The
  recurrence gives a silently wrong value for those, and `c4` is exported for
  its pinned check. Inside `estimateCircularSpread` ν = 2(N − k) is always an
  even integer ≥ 2, so no scenario's outcome changes.
