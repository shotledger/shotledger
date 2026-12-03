# Evidence report — sync shot marks and the web heatmap

- **Spec:** `docs/specs/sync-shot-marks-spec.md`. **Approval:** obtained
  2026-12-03 from the maintainer, relayed by the orchestrator session, on the
  spec as of `b99dab5`. The changes made during implementation are listed in
  the spec's Revisions section.
- **Source state:** the commits after `d441536` on
  `feature/web-shot-heatmap`. Every number below comes from runs against the
  tree at `0f09520` (code) plus this report.
- **Toolchain:** Node 26, pnpm and the versions in `pnpm-lock.yaml`.
- **Entry points:** `pnpm check`; `cd backend && pnpm test`;
  `pnpm exec stryker run --mutate "shared/src/sync/payload-schemas.ts,shared/src/sync/family.ts,shared/src/sync/protocol.ts,shared/src/sync/tables.ts,shared/src/sync-client/order.ts"`;
  the docs gates (`mkdocs build --strict`, `node scripts/docs-translation-check.mjs`,
  `pnpm docs:anchors`).
- **Independent verification:** not performed.

## Spec → test mapping

| Scenario | Test                                                                                                                                                                   | Status |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| S1       | `shared/src/sync/protocol.test.ts` › S1                                                                                                                                | pass   |
| S2       | `shared/src/sync/payload-schemas.test.ts` › S2, plus the caliber property and the refuse list                                                                          | pass   |
| S3       | `shared/src/sync/family.test.ts` › S3 shot marks                                                                                                                       | pass   |
| S4, S5   | `shared/src/sync/judge.test.ts` › S4 S5 shot marks in the session family                                                                                               | pass   |
| S6       | `shared/src/sync-client/order.test.ts` (permutation), `app/src/db/sync-apply-order.test.ts` (FK edges), `app/src/db/queries/sync-pending.test.ts` › S6                 | pass   |
| S6b      | `app/src/db/queries/sync-pending.test.ts` › S6b, `app/src/db/foreign-keys.test.ts` › S6b                                                                               | pass   |
| S7       | `app/src/db/migrations.test.ts` › S7                                                                                                                                   | pass   |
| S8       | `app/src/db/migrations.test.ts` › S8 (both)                                                                                                                            | pass   |
| S9       | `app/src/db/migrations.test.ts` › "upgrades a database from every earlier migration … keeping its rows" (covers 0002 by construction)                                  | pass   |
| S10, S11 | `app/src/db/sync-shot-marks.test.ts` (real engine, real SQLite, in-memory server)                                                                                      | pass   |
| S12      | `app/src/features/stats/cross-session-group.test.ts`, `app/src/features/photo-scoring/session-group.test.ts` (revision: there were no tests to move; new tests pin it) | pass   |
| S13      | `app/src/db/queries/web-marks.test.ts` › S13 (two properties)                                                                                                          | pass   |
| S14      | `app/src/db/queries/web-marks.test.ts` › S14                                                                                                                           | pass   |
| S15–S17  | Checked in the running web app against `wrangler dev` with a seeded synthetic account (2093 rows, 515 marks); screenshots in the PR thread                             | pass   |
| S18      | Browser console under `wrangler dev`: no CSP violation; no horizontal overflow at 390 px                                                                               | pass   |
| N1       | `shared/src/sync/protocol.test.ts` › N1                                                                                                                                | pass   |
| N2       | `app/src/db/migrations.test.ts` › "never edits a shipped migration"; `git diff d441536 -- app/src/db/migrations` only adds 0002 and its journal/bundle entries         | pass   |
| N3       | Phone scoring, marking, heat map and group tests pass unedited                                                                                                         | pass   |
| N4       | The web cards call `crossSessionGroup` and `sessionGroup`, the phone's functions; S13 pins equal inputs                                                                | pass   |
| N5       | Tests edited: listed below; none lost an assertion                                                                                                                     | pass   |
| N6       | No `package.json` or lockfile change                                                                                                                                   | pass   |
| N7       | `shared/src/sync/protocol.test.ts` › N7; `PROTOCOL_VERSION` is 1                                                                                                       | pass   |

### Tests changed rather than added (spec changes, not weakening)

- `backend/test/sync-validation.spec.ts` V1e, V2f, V2k and
  `app/src/db/foreign-keys.test.ts` used `shot_marks` as their example of a
  local-only table. They now use `training_samples`, which stays local, so
  each test keeps its intent.
- `app/src/db/sync-apply-order.test.ts`: `shot_marks` left the list of
  local-only children.
- `app/src/db/queries/text-limits.test.ts`: `shot_id` was added to the
  app-written id columns.
- `shared/src/sync/payload-schemas.test.ts`: the pinned per-table lists gained
  `shot_marks`; `payload-fixtures.ts` uses caliber 9 (0 is now refused).
- `app/src/db/sync-tags-settings.test.ts`: its in-memory server moved to
  `app/src/db/test-sync-server.ts`, unchanged, so S10/S11 can share it.
- Five web tests (`edit/model`, `edit/request`, `firearms`, `sessions/browse`,
  `stats-inputs`) gained an empty `shot_marks` map in their `PulledTables`
  fixtures.

### RED checks

Each of these temporary mutants made the named tests fail, then was reverted:
the caliber refinement removed (S2), the family edge removed (S3–S5), the
insert trigger removed (S7), the web sighter filter removed (S14), the web
ordering removed (S13).

## Gauntlet (final runs)

| Layer                     | Command                   | Result                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Full suite + types + lint | `pnpm check`              | exit 0. Vitest: 268 files, 4862 tests passed (1 skipped). Jest: 123 suites, 1132 tests passed. Includes typecheck (root, app, web), schema/i18n/licenses, eslint, prettier                                                                                                                                                                                                                             |
| Coverage                  | inside `pnpm check`       | thresholds hold (exit 0)                                                                                                                                                                                                                                                                                                                                                                               |
| Backend (Workers pool)    | `cd backend && pnpm test` | 34 files, 421 tests passed                                                                                                                                                                                                                                                                                                                                                                             |
| Docs                      | the three docs gates      | all pass                                                                                                                                                                                                                                                                                                                                                                                               |
| Mutation (Stryker)        | the stryker command above | 198 mutants, 195 killed, 3 survived (98.48%; break 95). `family.ts`, `protocol.ts`, `order.ts` 100%. The new survivor, `getTableName(table) === 'shot_marks'` → `true` in `payload-schemas.ts`, is equivalent: `shot_marks` is the only synced table with a `caliber_mm` column. The other two (`isJsonText`'s empty `catch`, the issue path separator) predate this branch, unchanged since `97e8fb6` |
