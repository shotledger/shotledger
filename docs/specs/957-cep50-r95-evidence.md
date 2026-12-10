# Evidence report: CEP50 and R95 in the ammunition lot comparison (Tier 2)

Spec: [`957-cep50-r95-spec.md`](957-cep50-r95-spec.md).

- **Spec approval:** given by the maintainer on 2026-12-10 ("spec approved",
  in reply to decisions D1–D4). One revision since, recorded in the spec:
  `c4` rejects a ν that is not a positive integer (C4b).
- **Source state:** commit `db35453a` on `feat/957-cep50-r95`. Every number
  below comes from runs on that commit.
- **Toolchain:** pinned in `package.json` / `pnpm-lock.yaml` (vitest 5.0.5,
  Stryker 10.1.1, fast-check 4.10.2, TypeScript 6.0.2); Node v26.10.0.
- **Entry points:** `pnpm check`;
  `pnpm exec stryker run --mutate "shared/src/scoring/group.ts,shared/src/ammo/lot-comparison.ts:150-178"`.
- **Independent verification:** not performed.

## Failure model

| Way this can hurt                                                  | Layer that catches it                                        |
| ------------------------------------------------------------------ | ------------------------------------------------------------ |
| Wrong formula or constant (CEP50, R95, c₄)                         | S1, S2, S6 (hand-computed values), C4 (published c₄), P5     |
| Drift between sessions counted as spread                           | S2 (one cloud gives 6.57 mm, pooled 1.55 mm), S3, P1         |
| A one-mark series pulls the estimate (a single mark reads as 0 mm) | S4                                                           |
| A non-finite coordinate poisons every figure instead of failing    | S8 (two-mark and one-mark series)                            |
| Result depends on orientation, order or units                      | P2, P3, P4                                                   |
| The lot card shows a number with no photo-scored series behind it  | S10, S11 (emulator, dash)                                    |
| The screen disagrees with the formula                              | S11: the emulator's figures against an independent oracle    |
| The existing group figures, ranking or verdict change (M1)         | the unchanged lot-comparison tests; S9 asserts ES and MR too |

## Scenario → test

| Scenario | Test                                                                                      | Result |
| -------- | ----------------------------------------------------------------------------------------- | ------ |
| S1–S8    | `shared/src/scoring/group.test.ts`, `estimateCircularSpread` › S1 … S8                    | pass   |
| C4, C4b  | `shared/src/scoring/group.test.ts`, `c4` › C4, C4b                                        | pass   |
| P1–P6    | `shared/src/scoring/group.property.test.ts`, `estimateCircularSpread properties`          | pass   |
| S9, S10  | `shared/src/ammo/lot-comparison.test.ts`, `summarizeAmmoLot` › S9, S10                    | pass   |
| S11      | emulator, release build (below)                                                           | pass   |
| M1       | the 26 existing `lot-comparison.test.ts` tests and the 26 existing `group*.test.ts` tests | pass   |
| M2       | the diff: no `package.json`, schema or migration change                                   | pass   |
| M3       | the diff: two value rows, no help text                                                    | pass   |
| M4       | the diff: no threshold or Stryker config change                                           | pass   |

Every new test was seen failing before its code existed: S1–S8 and C4
against a stub that threw, P1–P6 the same, S9 and S10 against the summary
without the fields, and C4b with the guard disabled.

## Gauntlet

| Layer                | Command                                                     | Result                                                                                                                |
| -------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Full suite and types | `pnpm check`                                                | exit 0: typecheck (shared, app, web), i18n 1596 keys, licenses 98, lint, format; vitest 4880 passed; jest 1132 passed |
| Coverage             | `vitest run --coverage` (in `pnpm check`)                   | 100% threshold on `shared/src/scoring/*.ts` met (the run exits non-zero when missed)                                  |
| Mutation             | Stryker on `group.ts` and `lot-comparison.ts` lines 150–178 | 97.22%: 139 killed, 1 timeout, 4 survived, 0 without coverage                                                         |
| Property tests       | P1–P6, fast-check defaults                                  | pass                                                                                                                  |
| Real execution       | release build on the `shotledger` AVD                       | S11 below                                                                                                             |

### Surviving mutants, classified

All four are in lines this change did not touch, and all are equivalent:

1. `group.ts` `i < points.length` → `<=` and 2. `d > extremeSpreadMm` → `>=`
   in `analyzeGroup`: classified in `photo-scoring-phase1-evidence.md`.
2. `group.ts` `ring.value > highestRingValue` → `>=` in `analyzePointsLost`:
   on equality it writes the value already there.
3. `lot-comparison.ts:164` `if (analysis === null) continue` → `if (false)`:
   only groups of two or more marks reach it, and `analyzeGroup` returns
   null only for an empty group.

The first Stryker run had two survivors in the new code, the `c4` error
message and the `assertFinite` pre-check (whose only extra case is a
one-mark series). Both are killed by commit `db35453a`, which pins the
message in C4b and adds a one-mark NaN series to S8.

### Timeouts in the full suite (not this change)

Before the final run, the full vitest run (`pnpm check` or `pnpm coverage`)
failed five times on this branch and once
on `main` (`4d3c1946`) with `Test timed out in 5000ms` in
`shortfall.test.ts` Q1-Q3 or `web-marks.test.ts` S13, while the machine was
busy. Without the new property tests the branch failed the same way. In the
final run, on a quiet machine, they took 2.1 s and 2.6 s. Filed as #970.

## Real execution

Release build (`EXPO_PUBLIC_ENABLE_DEV_TOOLS=1`, `assembleRelease`, x86_64)
on the `shotledger` AVD. Load Demo Data, then 745 synthetic marks inserted
with `sqlite3` (one per shot of every session with an ammo lot, uniform
within ±20 mm; the demo data has none). An oracle script computed each lot's
figures from the database with the spec's formula, without the app's code,
using ln Γ sums for c₄ rather than the app's recurrence.

| Lot                     | Series | Oracle CEP50 / R95 | Screen CEP50 / R95 |
| ----------------------- | ------ | ------------------ | ------------------ |
| Fiocchi 9 mm            | 29     | 12.7 / 26.3 mm     | 12.7 / 26.3 mm     |
| SK Pistol Match         | 20     | 13.7 / 28.4 mm     | 13.7 / 28.4 mm     |
| 9 mm handload           | 22     | 13.8 / 28.7 mm     | 13.8 / 28.7 mm     |
| .38 Spl handload        | 41     | 14.0 / 29.2 mm     | 14.0 / 29.2 mm     |
| SK Pistol Match Special | 15     | 13.6 / 28.3 mm     | 13.6 / 28.3 mm     |

Then the SK Pistol Match Special lot's marks were soft-deleted: its card
showed "No photo-scored series" under Group Size and the dash for CEP50 and
R95. The comparison is to one decimal, as the screen rounds.

## Confidence

High for the estimator: hand-computed scenarios, published c₄ values,
invariance properties, every mutant in the new code killed, and an
independent oracle agreeing with the screen on five lots. The UI change is
two rows reusing an existing string, checked on the emulator in English.
Not covered: Swedish on the emulator (the labels are the same symbols), and
no independent verifier reviewed the work.
