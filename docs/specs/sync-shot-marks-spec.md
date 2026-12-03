# Sync shot marks; the shot heatmap and Group view on the web — executable specification

> Old-coder SPEC. Evidence report, once written:
> `docs/specs/sync-shot-marks-evidence.md`.
>
> **Approval status: approved 2026-12-03 by the maintainer ("Yes", relayed by the
> project coordinator), as of commit b99dab5.**

- **Tier: 3.** Sync protocol and engine. A wrong rule here wedges a pull,
  splits a session's family, or puts marks on the web that no longer belong to
  a live shot.
- **Scope:** `shared/src/sync/` (table enum, table map, family edges),
  `shared/src/sync-client/order.ts`, `app/src/db/` (an appended migration with
  the outbox triggers and a backfill), a pure cross-session group module the
  phone and web share, `web/src/` (pull, Statistics card, session Group view),
  ARCHITECTURE.md, the manual and the privacy policy.
- **Not in scope:** `training_samples` (stays on the device), the session PDF
  report on the web, the ammo-lot comparison on the web (see §8), any change to
  how the phone scores, marks or draws.

## 1. Why

The phone shows where shots land in two places:

- **Statistics → cross-session group** (`app/src/features/stats/stats-results.tsx`,
  `useCrossSessionGroup` in `app/src/features/stats/use-cross-session-group.ts`):
  every photo-scored mark in the filtered period, pooled for the busiest
  discipline and face, drawn as a heat map, with a subtitle (shots, sessions,
  discipline) and the coaching hint.
- **Session detail → Group view** (`app/src/app/session/[id]/index.tsx`,
  `useSessionGroup`): a plot of the session's marks with group figures, and a
  heat map toggle from `MIN_SHOTS_FOR_HEATMAP` marks.

The web has neither, because `shot_marks` does not sync (ARCHITECTURE.md
§ What syncs). AGENTS.md rule 11 (web parity) makes this a gap to close, not
a choice, once marks can reach the web.

## 2. Decision change (ARCHITECTURE.md § What syncs)

`shot_marks` joins the synced tables. `training_samples` stays on the device.
Marks are target-millimeter coordinates of shots whose values (`shots`) and
photos already sync; they carry no image and no location.

Rejected, added to that section's "Rejected" list:

- **Keep marks local.** That leaves the web without a heat map and Group view
  for good, against rule 11.
- **Sync derived figures instead** (group centre, spread per session). That is
  a second, stored copy of what the marks already say, and it goes stale
  (PRODUCT.md principle 1). The web also could not draw a heat map from it.

## 3. Design

### 3.1 Protocol (`shared/src/sync/`)

- `protocol.ts`: `'shot_marks'` is appended to `SYNC_TABLE_NAMES`.
- `tables.ts`: `shot_marks: shotMarks`.
- Payload schema: derived by drizzle-zod as for every table
  (`payload-schemas.ts`), plus one refinement: `caliber_mm > 0`, the same
  rule as the phone's `assertFiniteMark`. Non-finite coordinates are refused
  too. JSON can spell an overflow (`1e400` parses to `Infinity`), and the
  derived Zod 4 `z.number()` rejects it. S2 pins this, so a validator change
  cannot drop the rejection unnoticed.
- `family.ts`: an ownership edge `{ child: 'shot_marks', column: 'shot_id',
parent: 'shots' }`, and `shot_marks: 'session'` in `FAMILY_KIND`. A mark is
  part of its session's family: a refused mark holds the session back, and a
  refused shot holds its mark back.

### 3.2 Apply order (`shared/src/sync-client/order.ts`)

`'shot_marks'` goes right after `'shots'`, its only parent.

The phone has applied pulls with foreign keys on since #944
(`docs/specs/phone-foreign-keys-spec.md`): a pulled row whose parent is
missing is held in `sync_pending_rows` and promoted when the parent arrives.
That path reads the foreign keys from the schema (`pragma_foreign_key_list`),
so `shot_marks.shot_id` is covered with no code change. S6b pins it.

### 3.3 Phone database (`app/src/db/migrations/`)

An appended migration (rule 8: never edit `0000_baseline.sql`):

1. `sync_outbox_shot_marks_insert` and `sync_outbox_shot_marks_update`
   triggers, the same text as the `shots` triggers with the table name
   changed.
2. A backfill: one `sync_outbox` row per existing `shot_marks` row,
   tombstoned rows included, so a phone that already has marks pushes them.
   Each row takes a fresh rev from `sync_control`, as a trigger would.

The phone's readers (`app/src/db/queries/shot-marks.ts`) stay as they are.
They already ignore a mark whose shot, series or session is tombstoned, and
that is what makes the unchanged keypad and web edit paths safe. Those paths
tombstone the old shots and leave their marks behind, live but unreachable.

### 3.4 One cross-session group function for both

The pure part of `useCrossSessionGroup` (scope by period and discipline, pick
the busiest discipline and face, analyse, hint) moves to
`app/src/features/stats/cross-session-group.ts` with no React Native import.
The phone's hook calls it over `listMarksBySession(db)`. The web imports it
directly, as `web/CLAUDE.md` allows for app code without a react-native
import. Both run the same function, so parity holds by construction.

### 3.5 Web

- `web/src/pull.ts`: `'shot_marks'` joins `WEB_TABLES`.
- A pure `web/src/sessions/marks.ts` builds the same `SessionMarks[]` as
  `listMarksBySession` from the pulled rows. It applies the same filters:
  live mark, live shot, live series, live session, no sighter series. It
  orders by session start, series position and shot position.
- **Statistics:** a card under the same title, subtitle and hint strings as
  the phone (`stats.crossSessionTitle`, `stats.crossSessionSubtitle`,
  `stats.hint.*`). It shows for the page's period and discipline filter
  exactly when the phone shows it for the same filter. The heat map is the
  shared `heatDensitySvg` SVG string, shown as an `<img>` with a `data:` URL.
  The CSP allows `img-src data:`, and nothing is injected as markup.
- **Session detail:** a Group view where the phone has one (the session has
  at least one mark), with the same figures (windage, elevation, mean radius,
  max spread). The plot is the target SVG from `shared/src/export/session-report.ts`,
  and the heat map toggle appears from `MIN_SHOTS_FOR_HEATMAP` marks.
- Strings: the app's existing keys. A web-only string goes under `web` in
  both `en.json` and `sv.json`.

## 4. Scenarios

Each becomes a named test.

**Protocol and family**

- S1 `SYNC_TABLE_NAMES` contains `shot_marks`, and `SYNC_TABLES.shot_marks`
  is the `shot_marks` Drizzle table.
- S2 A valid mark payload passes the push schema. One with `caliber_mm: 0`,
  a negative `caliber_mm`, a missing `shot_id`, a string `x_mm` or an
  `x_mm`/`y_mm` of `1e400` (parsed to `Infinity`) is refused
  as `invalid_payload`.
- S3 `familyKind('shot_marks')` is `'session'`, and `ownerOf('shot_marks',
{shot_id: 's1'})` is `{tableName: 'shots', rowId: 's1'}`.
- S4 Server judge: a push of session, series, shot and mark where the mark
  is invalid refuses the whole session family (existing C2 rule, now
  covering marks).
- S5 Server judge: a valid mark whose shot was refused waits as
  `family_refused`, and is applied when the family is released.
- S6 `APPLY_ORDER` is a permutation of `SYNC_TABLE_NAMES` with `shot_marks`
  after `shots`, so a pull carrying a shot and its mark applies cleanly under
  the phone's foreign keys.
- S6b A pulled live mark whose shot this phone does not hold goes to
  `sync_pending_rows`, not `shot_marks`. It is promoted when the shot
  arrives in a later pull. At open, the foreign-key sweep moves an orphan
  mark that has no queued outbox entry.

**Phone**

- S7 After the migration, inserting a mark queues `('shot_marks', id)` in
  the outbox, and so does a soft delete. While `sync_control.applying = 1`
  (pull apply), neither does.
- S8 A database with 3 marks (one tombstoned) from before the migration has
  3 `shot_marks` outbox rows afterwards, each with a distinct rev above the
  old `last_rev`.
- S9 The migration keeps every existing row in every table (the appended
  migration test pattern from #914).
- S10 Round trip on two phones over the in-process backend: marks saved
  with `saveSeriesMarks` on phone A show up on phone B, and
  `listMarksForSession` returns the same marks in the same order.
- S11 A keypad re-entry of a photo-scored series on phone A (old shots
  tombstoned) leaves phone B's `listMarksForSession` with no marks for that
  series.

**Shared function (phone = web)**

- S12 `crossSessionGroup` returns the same result as the current
  `useCrossSessionGroup` on the fixtures in its current tests (move them,
  don't rewrite their assertions).
- S13 Property: for any synthetic set of sessions and marks, the web's
  `marksBySession(pulledRows)` followed by `crossSessionGroup` equals the
  phone's `listMarksBySession(db)` followed by `crossSessionGroup` on the
  same data loaded into a phone schema database (`web-*.test.ts` pattern).
- S14 Marks on a tombstoned shot, series or session, and marks in a sighter
  series, are absent on both sides.

**Web UI** (checked in the running web app, with screenshots)

- S15 With a seeded account holding photo-scored precision sessions,
  Statistics shows the cross-session card. Its subtitle counts the same
  shots and sessions as the phone does for the same filter.
- S16 With a filter whose period has no marks, the card is absent.
- S17 A session with marks shows the Group view with the four figures. From
  `MIN_SHOTS_FOR_HEATMAP` marks it offers the heat map toggle, and below
  that it doesn't. A session without marks has no Group view.
- S18 No CSP violation in the console under `wrangler dev`.

## 5. Must NOT

- N1 Change `training_samples`: it stays out of `SYNC_TABLE_NAMES` (a test
  asserts it).
- N2 Edit `0000_baseline.sql` or any shipped migration.
- N3 Change the phone's scoring, marking screen, heat map or group figures:
  the existing tests for them pass unedited.
- N4 Add a web-only behaviour. The web shows nothing the phone does not, and
  every figure comes from the shared function.
- N5 Weaken or delete a test. The `useCrossSessionGroup` tests move with
  their assertions unchanged.
- N6 Add a dependency.
- N7 Bump the sync protocol version (rule 8: change in place pre-1.0.0).

## 6. Docs that change in this PR

- `ARCHITECTURE.md` § What syncs: `shot_marks` syncs, with the rejected
  options in §2.
- `docs/manual/reference/privacy-policy.md` (+ `.sv.md`): add "shot marks
  from photo scoring" to the logbook list of what syncs.
- `docs/manual/guides/statistics.md` and `scoring-from-a-photo.md` (+ Swedish):
  the heat map and Group view are on the web too.
- `docs/implementation-plan.md` §9: the stale "score-analysis heatmap remains
  deferred" note is corrected (the phone shipped it in #138), and a checked item
  is added for this change.
- `docs/specs/sync-shot-marks-evidence.md`: the evidence report.

## 7. Setup plan (what approving this authorizes)

- Branch `feature/web-shot-heatmap`, Conventional Commits, DCO sign-off,
  `Assisted-by: Claude Code`. This spec is committed first.
- Files added by path: the migration under `app/src/db/migrations/`
  (drizzle-kit generated, then the triggers and backfill appended),
  `app/src/features/stats/cross-session-group.ts` (+ test),
  `web/src/sessions/marks.ts` (+ test), web components for the card and Group
  view, `app/src/db/queries/web-marks.test.ts` (S13).
- Gates: `pnpm check`, `pnpm gauntlet` (Stryker on the touched shared
  modules), the backend tests (`backend/CLAUDE.md`), the docs gates
  (`docs/CLAUDE.md`). Real execution: the web app against `wrangler dev` with a
  synthetic seeded account. Screenshots from demo data only go in
  `/mnt/project-files/screenshots/`.
- **New dependencies:** none.

## 8. Found on the way

- The web has no ammo-lot comparison at all (`app/src/app/ammo/compare.tsx`),
  so its group half (`listGroupSamplesByAmmoLot`) has no web counterpart
  either. That's a separate parity gap. It gets its own issue, not this PR.
- `docs/implementation-plan.md` §9 still listed the score-analysis heat map as
  deferred, though it had shipped on the phone. Corrected in this PR.
- The phone's photo viewer draws the marks over the series photo
  (`series.photo_geometry`). The web's photo view does not yet. Now that marks
  sync, that's a separate parity issue, not this PR.

## Revisions

- 2026-11-28, before approval: rebased on #944 (phone foreign keys on).
  §3.2 says the pending-row path covers marks, and S6b is added. The new
  migration is `0002_…`, after `0001_sync_pending_rows.sql`.
- 2026-11-28, before approval (review): §3.1 had claimed that JSON cannot
  carry Infinity. That was wrong, so non-finite coordinates are now an
  explicit S2 case.
- 2026-12-03, during implementation (visible, after approval):
  - S12: `useCrossSessionGroup` had no tests to move. The function moved
    unchanged, and new example tests pin it
    (`app/src/features/stats/cross-session-group.test.ts`), with
    `session-group.test.ts` for the Group view. No assertion was edited.
  - S13 compares the StoredMark fields only. The phone's `listMarksBySession`
    also spreads its session columns into each mark, and no group reads
    those. The per-session comparison covers live sessions only, because a
    deleted session has no detail screen on either side. (The phone's
    `listMarksForSession` does not check the session's own tombstone.)
  - The web pictures come from the session report's SVG (`targetFaceSvg`,
    `heatDensitySvg`), which frames the view on the marks. The phone's
    zoomable view opens on the whole face. The data and figures are the same;
    only the initial framing differs.
  - Three tests used `shot_marks` as their example of a table that does not
    sync (`foreign-keys.test.ts`, `sync-apply-order.test.ts`,
    `backend/test/sync-validation.spec.ts`). They now use `training_samples`,
    which keeps their intent. S6b adds the sweep case for marks.
